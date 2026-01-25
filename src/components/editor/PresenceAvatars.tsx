'use client'

import type { PresenceUser } from '@/lib/collaboration/realtime'

type PresenceAvatarsProps = {
  users: PresenceUser[]
}

const MAX_VISIBLE = 5

// Generate a consistent color from a user ID hash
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

// Get initials from a display name (first letter of first two words)
function getInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/)
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase()
  }
  return displayName.slice(0, 2).toUpperCase()
}

export default function PresenceAvatars({ users }: PresenceAvatarsProps) {
  if (users.length === 0) return null

  const visibleUsers = users.slice(0, MAX_VISIBLE)
  const overflow = users.length - MAX_VISIBLE

  return (
    <div className="flex items-center -space-x-2">
      {visibleUsers.map((user) => {
        const color = getUserColor(user.userId)
        return (
          <div
            key={user.userId}
            title={user.displayName}
            className="relative flex h-7 w-7 items-center justify-center rounded-full border-2 border-white text-[10px] font-semibold text-white dark:border-zinc-800"
            style={{ backgroundColor: color }}
          >
            {getInitials(user.displayName)}
          </div>
        )
      })}
      {overflow > 0 && (
        <div
          className="relative flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-zinc-400 text-[10px] font-semibold text-white dark:border-zinc-800 dark:bg-zinc-500"
          title={`${overflow} more collaborator${overflow > 1 ? 's' : ''}`}
        >
          +{overflow}
        </div>
      )}
    </div>
  )
}
