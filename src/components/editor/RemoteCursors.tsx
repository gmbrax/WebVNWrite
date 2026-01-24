'use client'

import { useEffect, useState } from 'react'
import { useViewport } from 'reactflow'
import type { RemoteCursor } from '@/lib/collaboration/realtime'

type RemoteCursorsProps = {
  cursors: RemoteCursor[]
}

const FADE_TIMEOUT_MS = 5000

// Generate a consistent color from a user ID hash (same algorithm as PresenceAvatars)
function getUserColor(userId: string): string {
  let hash = 0
  for (let i = 0; i < userId.length; i++) {
    hash = ((hash << 5) - hash + userId.charCodeAt(i)) | 0
  }
  const colors = [
    '#EF4444', '#F97316', '#F59E0B', '#10B981',
    '#3B82F6', '#8B5CF6', '#EC4899', '#14B8A6',
    '#6366F1', '#F43F5E', '#84CC16', '#06B6D4',
  ]
  return colors[Math.abs(hash) % colors.length]
}

export default function RemoteCursors({ cursors }: RemoteCursorsProps) {
  const viewport = useViewport()
  const [now, setNow] = useState(() => Date.now())

  // Tick every second to update fade states
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
      {cursors.map((cursor) => {
        const timeSinceUpdate = now - cursor.lastUpdated
        const isFaded = timeSinceUpdate > FADE_TIMEOUT_MS
        if (isFaded) return null

        const opacity = timeSinceUpdate > FADE_TIMEOUT_MS - 1000
          ? Math.max(0, 1 - (timeSinceUpdate - (FADE_TIMEOUT_MS - 1000)) / 1000)
          : 1

        // Convert flow coordinates to screen coordinates
        const screenX = cursor.position.x * viewport.zoom + viewport.x
        const screenY = cursor.position.y * viewport.zoom + viewport.y

        const color = getUserColor(cursor.userId)

        return (
          <div
            key={cursor.userId}
            className="absolute left-0 top-0"
            style={{
              transform: `translate(${screenX}px, ${screenY}px)`,
              opacity,
              transition: 'transform 80ms linear, opacity 300ms ease',
            }}
          >
            {/* Cursor arrow SVG */}
            <svg
              width="16"
              height="20"
              viewBox="0 0 16 20"
              fill="none"
              style={{ filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.3))' }}
            >
              <path
                d="M0 0L16 12L8 12L6 20L0 0Z"
                fill={color}
              />
              <path
                d="M0 0L16 12L8 12L6 20L0 0Z"
                stroke="white"
                strokeWidth="1"
                strokeLinejoin="round"
              />
            </svg>
            {/* User name label */}
            <div
              className="absolute left-4 top-4 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium text-white shadow-sm"
              style={{ backgroundColor: color }}
            >
              {cursor.displayName}
            </div>
          </div>
        )
      })}
    </div>
  )
}
