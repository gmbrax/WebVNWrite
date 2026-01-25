'use client'

import { createContext, useContext } from 'react'
import type { Character, Variable } from '@/types/flowchart'
import type { NodeLock } from '@/lib/collaboration/realtime'

export type NodeLockInfo = NodeLock & { color: string }

type EditorContextValue = {
  characters: Character[]
  onAddCharacter: (name: string, color: string) => string // returns new character id
  variables: Variable[]
  onAddVariable: (name: string, type: 'numeric' | 'string' | 'boolean', initialValue: number | string | boolean) => string // returns new variable id
  nodeLocks: Map<string, NodeLockInfo> // nodeId -> lock info
  onNodeFocus: (nodeId: string) => void
  onNodeBlur: () => void
}

const EditorContext = createContext<EditorContextValue>({
  characters: [],
  onAddCharacter: () => '',
  variables: [],
  onAddVariable: () => '',
  nodeLocks: new Map(),
  onNodeFocus: () => {},
  onNodeBlur: () => {},
})

export const EditorProvider = EditorContext.Provider

export function useEditorContext() {
  return useContext(EditorContext)
}
