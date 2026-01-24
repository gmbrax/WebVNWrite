import { createClient } from '@/lib/supabase/client'
import type { RealtimeChannel } from '@supabase/supabase-js'

export type ConnectionState = 'connecting' | 'connected' | 'disconnected' | 'reconnecting'

export type PresenceUser = {
  userId: string
  displayName: string
}

export type CursorPosition = {
  x: number
  y: number
}

export type RemoteCursor = {
  userId: string
  displayName: string
  position: CursorPosition
  lastUpdated: number
}

export type NodeLock = {
  nodeId: string
  userId: string
  displayName: string
  lockedAt: number
}

type RealtimeCallbacks = {
  onConnectionStateChange: (state: ConnectionState) => void
  onPresenceSync?: (users: PresenceUser[]) => void
  onPresenceJoin?: (user: PresenceUser) => void
  onPresenceLeave?: (user: PresenceUser) => void
  onChannelSubscribed?: (channel: RealtimeChannel) => void
  onCursorUpdate?: (cursor: RemoteCursor) => void
  onNodeLockUpdate?: (lock: NodeLock | null, userId: string) => void
  onCRDTUpdate?: (update: number[]) => void
  onStateRefresh?: () => void
}

const HEARTBEAT_INTERVAL_MS = 30_000
const RECONNECT_BASE_DELAY_MS = 1000
const RECONNECT_MAX_DELAY_MS = 30_000
const INACTIVITY_TIMEOUT_MS = 5 * 60_000 // 5 minutes of inactivity before pausing
const CONNECTION_TIMEOUT_MS = 15_000 // 15s timeout for initial connection
const STALE_THRESHOLD_MS = 3 * 60_000 // 3 minutes hidden before forcing fresh reconnect

export class RealtimeConnection {
  private channel: RealtimeChannel | null = null
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null
  private inactivityTimer: ReturnType<typeof setTimeout> | null = null
  private connectionTimer: ReturnType<typeof setTimeout> | null = null
  private reconnectAttempts = 0
  private projectId: string
  private userId: string
  private displayName: string
  private callbacks: RealtimeCallbacks
  private isDestroyed = false
  private isPaused = false
  private lastActivityTime = Date.now()
  private supabase = createClient()

  constructor(projectId: string, userId: string, displayName: string, callbacks: RealtimeCallbacks) {
    this.projectId = projectId
    this.userId = userId
    this.displayName = displayName
    this.callbacks = callbacks
  }

  async connect(): Promise<void> {
    if (this.isDestroyed) return
    this.isPaused = false
    this.lastActivityTime = Date.now()
    this.callbacks.onConnectionStateChange('connecting')
    this.resetInactivityTimer()
    this.clearConnectionTimer()

    // Ensure the Supabase client has a valid auth session before connecting.
    // On initial page load, the session may still be loading from cookies.
    try {
      const { data: { session } } = await this.supabase.auth.getSession()
      if (!session && !this.isDestroyed) {
        // No session yet - wait briefly and retry
        this.scheduleReconnect()
        return
      }
    } catch {
      // Session check failed - proceed anyway, channel will handle auth errors
    }

    if (this.isDestroyed || this.isPaused) return

    // Set a timeout: if we don't connect within CONNECTION_TIMEOUT_MS, retry
    this.connectionTimer = setTimeout(() => {
      if (this.isDestroyed || this.isPaused) return
      if (this.channel) {
        this.supabase.removeChannel(this.channel)
        this.channel = null
      }
      this.scheduleReconnect()
    }, CONNECTION_TIMEOUT_MS)

    this.channel = this.supabase.channel(`project:${this.projectId}`, {
      config: { presence: { key: this.userId } },
    })

    this.channel
      .on('presence', { event: 'sync' }, () => {
        if (this.channel) {
          const state = this.channel.presenceState()
          const users: PresenceUser[] = []
          for (const [key, presences] of Object.entries(state)) {
            if (key === this.userId) continue // Exclude own presence
            const presence = presences[0] as { userId?: string; displayName?: string } | undefined
            if (presence?.userId) {
              users.push({
                userId: presence.userId,
                displayName: presence.displayName || 'Anonymous',
              })
            }
          }
          this.callbacks.onPresenceSync?.(users)
        }
      })
      .on('presence', { event: 'join' }, ({ newPresences }) => {
        for (const presence of newPresences) {
          const p = presence as { userId?: string; displayName?: string }
          if (p.userId && p.userId !== this.userId) {
            this.callbacks.onPresenceJoin?.({
              userId: p.userId,
              displayName: p.displayName || 'Anonymous',
            })
          }
        }
      })
      .on('presence', { event: 'leave' }, ({ leftPresences }) => {
        for (const presence of leftPresences) {
          const p = presence as { userId?: string; displayName?: string }
          if (p.userId && p.userId !== this.userId) {
            this.callbacks.onPresenceLeave?.({
              userId: p.userId,
              displayName: p.displayName || 'Anonymous',
            })
          }
        }
      })
      .on('broadcast', { event: 'cursor' }, ({ payload }) => {
        if (payload.userId === this.userId) return
        this.callbacks.onCursorUpdate?.({
          userId: payload.userId,
          displayName: payload.displayName,
          position: { x: payload.x, y: payload.y },
          lastUpdated: Date.now(),
        })
      })
      .on('broadcast', { event: 'node-lock' }, ({ payload }) => {
        if (payload.userId === this.userId) return
        if (payload.nodeId) {
          this.callbacks.onNodeLockUpdate?.({
            nodeId: payload.nodeId,
            userId: payload.userId,
            displayName: payload.displayName,
            lockedAt: payload.lockedAt,
          }, payload.userId)
        } else {
          // null nodeId means unlock
          this.callbacks.onNodeLockUpdate?.(null, payload.userId)
        }
      })
      .on('broadcast', { event: 'yjs-update' }, ({ payload }) => {
        if (payload?.update) {
          this.callbacks.onCRDTUpdate?.(payload.update)
        }
      })
      .on('broadcast', { event: 'state-refresh' }, () => {
        this.callbacks.onStateRefresh?.()
      })
      .subscribe(async (status) => {
        if (this.isDestroyed) return
        this.clearConnectionTimer()

        if (status === 'SUBSCRIBED') {
          this.reconnectAttempts = 0
          this.callbacks.onConnectionStateChange('connected')
          this.startHeartbeat()
          await this.createSession()
          // Track presence with user info
          await this.channel?.track({
            userId: this.userId,
            displayName: this.displayName,
          })
          // Notify that the channel is ready for CRDT sync
          if (this.channel) {
            this.callbacks.onChannelSubscribed?.(this.channel)
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          this.callbacks.onConnectionStateChange('reconnecting')
          this.scheduleReconnect()
        } else if (status === 'CLOSED') {
          if (!this.isPaused) {
            // Unexpected close - attempt to reconnect
            this.callbacks.onConnectionStateChange('reconnecting')
            this.scheduleReconnect()
          } else {
            this.callbacks.onConnectionStateChange('disconnected')
          }
        }
      })
  }

  async disconnect(): Promise<void> {
    this.isDestroyed = true
    this.isPaused = false
    this.stopHeartbeat()
    this.clearReconnectTimer()
    this.clearInactivityTimer()
    this.clearConnectionTimer()

    if (this.channel) {
      await this.deleteSession()
      this.supabase.removeChannel(this.channel)
      this.channel = null
    }

    this.callbacks.onConnectionStateChange('disconnected')
  }

  /**
   * Pause the connection (e.g. on inactivity or tab hidden).
   * Unlike disconnect(), this allows resuming later.
   */
  async pause(): Promise<void> {
    if (this.isDestroyed || this.isPaused) return
    this.isPaused = true
    this.stopHeartbeat()
    this.clearReconnectTimer()
    this.clearInactivityTimer()
    this.clearConnectionTimer()

    if (this.channel) {
      await this.deleteSession()
      this.supabase.removeChannel(this.channel)
      this.channel = null
    }

    this.callbacks.onConnectionStateChange('disconnected')
  }

  /**
   * Resume the connection after it was paused.
   * Re-establishes the channel and presence.
   */
  async resume(): Promise<void> {
    if (this.isDestroyed || !this.isPaused) return
    this.isPaused = false
    this.reconnectAttempts = 0
    await this.connect()
  }

  /**
   * Notify that user activity has occurred, resetting the inactivity timer.
   * If the connection was paused due to inactivity, it will resume.
   */
  notifyActivity(): void {
    if (this.isDestroyed) return
    this.lastActivityTime = Date.now()
    this.resetInactivityTimer()

    if (this.isPaused) {
      this.resume()
    }
  }

  /**
   * Called when the tab becomes visible again. If the tab was hidden for a
   * significant period, force a fresh reconnect to handle stale WebSockets.
   */
  notifyVisibilityResumed(): void {
    if (this.isDestroyed) return
    const now = Date.now()
    const hiddenDuration = now - this.lastActivityTime
    this.lastActivityTime = now
    this.resetInactivityTimer()

    if (this.isPaused) {
      this.resume()
    } else if (hiddenDuration > STALE_THRESHOLD_MS && this.channel) {
      this.forceReconnect()
    }
  }

  /**
   * Force a fresh reconnect by tearing down the current channel and reconnecting.
   */
  private async forceReconnect(): Promise<void> {
    if (this.isDestroyed || this.isPaused) return
    this.stopHeartbeat()
    this.clearReconnectTimer()
    this.clearConnectionTimer()

    if (this.channel) {
      this.supabase.removeChannel(this.channel)
      this.channel = null
    }

    this.reconnectAttempts = 0
    await this.connect()
  }

  getIsPaused(): boolean {
    return this.isPaused
  }

  getChannel(): RealtimeChannel | null {
    return this.channel
  }

  broadcastCursor(position: CursorPosition): void {
    if (!this.channel) return
    this.channel.send({
      type: 'broadcast',
      event: 'cursor',
      payload: {
        userId: this.userId,
        displayName: this.displayName,
        x: position.x,
        y: position.y,
      },
    })
  }

  broadcastStateRefresh(): void {
    if (!this.channel) return
    this.channel.send({
      type: 'broadcast',
      event: 'state-refresh',
      payload: {},
    })
  }

  broadcastNodeLock(nodeId: string | null): void {
    if (!this.channel) return
    this.channel.send({
      type: 'broadcast',
      event: 'node-lock',
      payload: {
        userId: this.userId,
        displayName: this.displayName,
        nodeId,
        lockedAt: Date.now(),
      },
    })
  }

  private async createSession(): Promise<void> {
    try {
      await this.supabase.from('collaboration_sessions').upsert(
        {
          project_id: this.projectId,
          user_id: this.userId,
          cursor_position: null,
          selected_node_id: null,
          connected_at: new Date().toISOString(),
          last_heartbeat: new Date().toISOString(),
        },
        { onConflict: 'project_id,user_id' }
      )
    } catch {
      // Fire-and-forget: session creation failure shouldn't block editing
    }
  }

  private async deleteSession(): Promise<void> {
    try {
      await this.supabase
        .from('collaboration_sessions')
        .delete()
        .eq('project_id', this.projectId)
        .eq('user_id', this.userId)
    } catch {
      // Fire-and-forget: cleanup failure is non-critical
    }
  }

  private startHeartbeat(): void {
    this.stopHeartbeat()
    let consecutiveFailures = 0
    this.heartbeatTimer = setInterval(async () => {
      if (this.isDestroyed || this.isPaused) {
        this.stopHeartbeat()
        return
      }

      // Check if the channel is still in a healthy state
      if (this.channel) {
        const state = (this.channel as unknown as { state?: string }).state
        if (state && state !== 'joined' && state !== 'joining') {
          // Channel is in an unhealthy state - trigger reconnect
          this.callbacks.onConnectionStateChange('reconnecting')
          this.supabase.removeChannel(this.channel)
          this.channel = null
          this.stopHeartbeat()
          this.scheduleReconnect()
          return
        }
      }

      try {
        await this.supabase
          .from('collaboration_sessions')
          .update({ last_heartbeat: new Date().toISOString() })
          .eq('project_id', this.projectId)
          .eq('user_id', this.userId)
        consecutiveFailures = 0
      } catch {
        consecutiveFailures++
        // If heartbeat fails 3 times in a row, the connection is likely dead
        if (consecutiveFailures >= 3 && this.channel) {
          this.callbacks.onConnectionStateChange('reconnecting')
          this.supabase.removeChannel(this.channel)
          this.channel = null
          this.stopHeartbeat()
          this.scheduleReconnect()
        }
      }
    }, HEARTBEAT_INTERVAL_MS)
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer)
      this.heartbeatTimer = null
    }
  }

  private scheduleReconnect(): void {
    if (this.isDestroyed) return
    this.clearReconnectTimer()

    const delay = Math.min(
      RECONNECT_BASE_DELAY_MS * Math.pow(2, this.reconnectAttempts),
      RECONNECT_MAX_DELAY_MS
    )
    this.reconnectAttempts++

    this.reconnectTimer = setTimeout(async () => {
      if (this.isDestroyed) return
      this.callbacks.onConnectionStateChange('reconnecting')

      if (this.channel) {
        this.supabase.removeChannel(this.channel)
        this.channel = null
      }

      await this.connect()
    }, delay)
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer)
      this.reconnectTimer = null
    }
  }

  private resetInactivityTimer(): void {
    this.clearInactivityTimer()
    if (this.isDestroyed) return
    this.inactivityTimer = setTimeout(() => {
      if (!this.isDestroyed && !this.isPaused) {
        this.pause()
      }
    }, INACTIVITY_TIMEOUT_MS)
  }

  private clearInactivityTimer(): void {
    if (this.inactivityTimer) {
      clearTimeout(this.inactivityTimer)
      this.inactivityTimer = null
    }
  }

  private clearConnectionTimer(): void {
    if (this.connectionTimer) {
      clearTimeout(this.connectionTimer)
      this.connectionTimer = null
    }
  }
}
