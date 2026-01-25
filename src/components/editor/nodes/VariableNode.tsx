'use client'

import { useCallback, useMemo, useState, ChangeEvent } from 'react'
import { Handle, Position, NodeProps, useReactFlow } from 'reactflow'
import Combobox from '@/components/editor/Combobox'
import type { ComboboxItem } from '@/components/editor/Combobox'
import { useEditorContext } from '@/components/editor/EditorContext'
import NodeLockIndicator from '@/components/editor/NodeLockIndicator'

type VariableNodeData = {
  variableName: string
  variableId?: string
  operation: 'set' | 'add' | 'subtract'
  value: number
}

export default function VariableNode({ id, data }: NodeProps<VariableNodeData>) {
  const { setNodes } = useReactFlow()
  const { variables, onAddVariable, nodeLocks, onNodeFocus, onNodeBlur } = useEditorContext()

  const lockInfo = nodeLocks.get(id)
  const isLockedByOther = !!lockInfo

  const [showAddForm, setShowAddForm] = useState(false)
  const [newName, setNewName] = useState('')
  const [newType, setNewType] = useState<'numeric' | 'string' | 'boolean'>('numeric')

  const variableItems: ComboboxItem[] = useMemo(
    () =>
      variables.map((v) => ({
        id: v.id,
        label: v.name,
        badge: v.type,
      })),
    [variables]
  )

  const selectedVariable = useMemo(() => {
    if (!data.variableId) return undefined
    return variables.find((v) => v.id === data.variableId)
  }, [data.variableId, variables])

  const hasInvalidReference = useMemo(() => {
    if (!data.variableId) return false
    return !variables.some((v) => v.id === data.variableId)
  }, [data.variableId, variables])

  const updateNodeData = useCallback(
    (updates: Partial<VariableNodeData>) => {
      setNodes((nodes) =>
        nodes.map((node) =>
          node.id === id
            ? { ...node, data: { ...node.data, ...updates } }
            : node
        )
      )
    },
    [id, setNodes]
  )

  const handleVariableSelect = useCallback(
    (variableId: string) => {
      const variable = variables.find((v) => v.id === variableId)
      const updates: Partial<VariableNodeData> = {
        variableId,
        variableName: variable?.name || '',
      }
      // Reset operation to 'set' if current operation is not valid for the variable's type
      if (variable && variable.type !== 'numeric' && (data.operation === 'add' || data.operation === 'subtract')) {
        updates.operation = 'set'
      }
      updateNodeData(updates)
    },
    [variables, data.operation, updateNodeData]
  )

  const handleAddNew = useCallback(() => {
    setShowAddForm(true)
    setNewName('')
    setNewType('numeric')
  }, [])

  const handleSubmitNew = useCallback(() => {
    if (!newName.trim()) return
    const defaultValue = newType === 'numeric' ? 0 : newType === 'boolean' ? false : ''
    const newId = onAddVariable(newName.trim(), newType, defaultValue)
    updateNodeData({
      variableId: newId,
      variableName: newName.trim(),
    })
    setShowAddForm(false)
  }, [newName, newType, onAddVariable, updateNodeData])

  const handleCancelNew = useCallback(() => {
    setShowAddForm(false)
  }, [])

  const updateOperation = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      updateNodeData({ operation: e.target.value as 'set' | 'add' | 'subtract' })
    },
    [updateNodeData]
  )

  const updateValue = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const value = parseFloat(e.target.value) || 0
      updateNodeData({ value })
    },
    [updateNodeData]
  )

  // Filter operations based on selected variable type
  const isNumeric = !selectedVariable || selectedVariable.type === 'numeric'

  const handleFocus = useCallback(() => {
    onNodeFocus(id)
  }, [id, onNodeFocus])

  return (
    <div
      className={`relative min-w-[200px] rounded-lg border-2 ${
        hasInvalidReference
          ? 'border-orange-500 dark:border-orange-400'
          : 'border-orange-500 dark:border-orange-400'
      } bg-orange-50 p-3 shadow-md dark:bg-orange-950`}
      onFocus={handleFocus}
      onBlur={onNodeBlur}
    >
      {isLockedByOther && (
        <NodeLockIndicator lock={lockInfo} color={lockInfo.color} />
      )}
      {isLockedByOther && (
        <div className="absolute inset-0 z-20 flex items-center justify-center rounded-lg bg-black/10">
          <span className="rounded bg-black/70 px-2 py-1 text-xs text-white">
            Being edited by {lockInfo.displayName}
          </span>
        </div>
      )}
      <Handle
        type="target"
        position={Position.Top}
        id="input"
        className="!h-3 !w-3 !border-2 !border-orange-500 !bg-white dark:!bg-zinc-800"
      />

      <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-orange-700 dark:text-orange-300">
        Variable
      </div>

      <div className={`mb-2 ${hasInvalidReference ? 'rounded ring-2 ring-orange-500' : ''}`}>
        <Combobox
          items={variableItems}
          value={data.variableId}
          onChange={handleVariableSelect}
          placeholder="Select variable..."
          onAddNew={handleAddNew}
        />
        {hasInvalidReference && (
          <div className="mt-1 text-xs text-orange-600 dark:text-orange-400">
            Variable not found
          </div>
        )}
      </div>

      {showAddForm && (
        <div className="mb-2 rounded border border-orange-300 bg-white p-2 dark:border-orange-600 dark:bg-zinc-800">
          <div className="mb-1 text-xs font-medium text-zinc-600 dark:text-zinc-300">
            New variable
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Name"
              className="w-full rounded border border-zinc-300 bg-white px-2 py-0.5 text-sm focus:border-orange-500 focus:outline-none dark:border-zinc-600 dark:bg-zinc-700 dark:text-white dark:placeholder-zinc-400"
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleSubmitNew()
                if (e.key === 'Escape') handleCancelNew()
              }}
              autoFocus
            />
          </div>
          <div className="mt-1.5 flex items-center gap-1.5">
            <select
              value={newType}
              onChange={(e) => setNewType(e.target.value as 'numeric' | 'string' | 'boolean')}
              className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-sm focus:border-orange-500 focus:outline-none dark:border-zinc-600 dark:bg-zinc-700 dark:text-white"
            >
              <option value="numeric">numeric</option>
              <option value="string">string</option>
              <option value="boolean">boolean</option>
            </select>
          </div>
          <div className="mt-1.5 flex justify-end gap-1">
            <button
              onClick={handleCancelNew}
              className="rounded px-2 py-0.5 text-xs text-zinc-500 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-700"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmitNew}
              disabled={!newName.trim()}
              className="rounded bg-orange-600 px-2 py-0.5 text-xs text-white hover:bg-orange-700 disabled:opacity-50"
            >
              Add
            </button>
          </div>
        </div>
      )}

      <div className="mb-2 flex gap-2">
        <select
          value={data.operation || 'set'}
          onChange={updateOperation}
          className="flex-1 rounded border border-orange-300 bg-white px-2 py-1 text-sm focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 dark:border-orange-600 dark:bg-zinc-800 dark:text-white"
        >
          <option value="set">set</option>
          {isNumeric && <option value="add">add</option>}
          {isNumeric && <option value="subtract">subtract</option>}
        </select>

        <input
          type="number"
          value={data.value ?? 0}
          onChange={updateValue}
          className="w-20 rounded border border-orange-300 bg-white px-2 py-1 text-sm focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500 dark:border-orange-600 dark:bg-zinc-800 dark:text-white"
        />
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        id="output"
        className="!h-3 !w-3 !border-2 !border-orange-500 !bg-white dark:!bg-zinc-800"
      />
    </div>
  )
}
