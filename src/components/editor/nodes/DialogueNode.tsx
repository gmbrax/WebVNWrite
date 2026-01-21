'use client'

import { useCallback, ChangeEvent } from 'react'
import { Handle, Position, NodeProps, useReactFlow } from 'reactflow'

type DialogueNodeData = {
  speaker?: string
  text: string
}

export default function DialogueNode({ id, data }: NodeProps<DialogueNodeData>) {
  const { setNodes } = useReactFlow()

  const updateNodeData = useCallback(
    (field: keyof DialogueNodeData, value: string) => {
      setNodes((nodes) =>
        nodes.map((node) =>
          node.id === id
            ? { ...node, data: { ...node.data, [field]: value } }
            : node
        )
      )
    },
    [id, setNodes]
  )

  const handleSpeakerChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      updateNodeData('speaker', e.target.value)
    },
    [updateNodeData]
  )

  const handleTextChange = useCallback(
    (e: ChangeEvent<HTMLTextAreaElement>) => {
      updateNodeData('text', e.target.value)
    },
    [updateNodeData]
  )

  return (
    <div className="min-w-[200px] rounded-lg border-2 border-blue-500 bg-blue-50 p-3 shadow-md dark:border-blue-400 dark:bg-blue-950">
      <Handle
        type="target"
        position={Position.Top}
        id="input"
        className="!h-3 !w-3 !border-2 !border-blue-500 !bg-white dark:!bg-zinc-800"
      />

      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-300">
        Dialogue
      </div>

      <input
        type="text"
        value={data.speaker || ''}
        onChange={handleSpeakerChange}
        placeholder="Speaker"
        className="mb-2 w-full rounded border border-blue-300 bg-white px-2 py-1 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-blue-600 dark:bg-zinc-800 dark:text-white dark:placeholder-zinc-400"
      />

      <textarea
        value={data.text || ''}
        onChange={handleTextChange}
        placeholder="Dialogue text..."
        rows={3}
        className="w-full resize-none rounded border border-blue-300 bg-white px-2 py-1 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-blue-600 dark:bg-zinc-800 dark:text-white dark:placeholder-zinc-400"
      />

      <Handle
        type="source"
        position={Position.Bottom}
        id="output"
        className="!h-3 !w-3 !border-2 !border-blue-500 !bg-white dark:!bg-zinc-800"
      />
    </div>
  )
}
