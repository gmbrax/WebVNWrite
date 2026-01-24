'use client'

import type { NodeLock } from '@/lib/collaboration/realtime'

type NodeLockIndicatorProps = {
  lock: NodeLock
  color: string
}

export default function NodeLockIndicator({ lock, color }: NodeLockIndicatorProps) {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 rounded-lg border-2"
      style={{ borderColor: color }}
    >
      <div
        className="absolute -top-5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded px-1.5 py-0.5 text-[10px] font-medium text-white"
        style={{ backgroundColor: color }}
      >
        {lock.displayName}
      </div>
    </div>
  )
}
