'use client'

import { useEffect } from 'react'

export type CollaborationNotification = {
  id: string
  displayName: string
  type: 'join' | 'leave'
  color: string
}

type CollaborationToastProps = {
  notification: CollaborationNotification
  onDismiss: (id: string) => void
}

export default function CollaborationToast({ notification, onDismiss }: CollaborationToastProps) {
  useEffect(() => {
    const timer = setTimeout(() => {
      onDismiss(notification.id)
    }, 3000)

    return () => clearTimeout(timer)
  }, [notification.id, onDismiss])

  const message = notification.type === 'join'
    ? `${notification.displayName} joined`
    : `${notification.displayName} left`

  return (
    <div className="animate-in fade-in slide-in-from-bottom-2">
      <div
        className="flex items-center gap-2 rounded-lg bg-zinc-800 px-4 py-2.5 text-sm font-medium text-white shadow-lg dark:bg-zinc-700"
      >
        <div
          className="h-2.5 w-2.5 rounded-full"
          style={{ backgroundColor: notification.color }}
        />
        <span>{message}</span>
      </div>
    </div>
  )
}
