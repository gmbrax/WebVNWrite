'use client'

import { useState, useCallback } from 'react'
import ProjectCard from './ProjectCard'
import Toast from './Toast'

interface Project {
  id: string
  name: string
  updated_at: string
}

interface ProjectListProps {
  initialProjects: Project[]
}

export default function ProjectList({ initialProjects }: ProjectListProps) {
  const [projects, setProjects] = useState<Project[]>(initialProjects)
  const [toast, setToast] = useState<{
    message: string
    type: 'success' | 'error'
  } | null>(null)

  const handleDelete = useCallback((deletedId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== deletedId))
    setToast({ message: 'Project deleted successfully', type: 'success' })
  }, [])

  const handleRename = useCallback((id: string, newName: string) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, name: newName } : p))
    )
    setToast({ message: 'Project renamed successfully', type: 'success' })
  }, [])

  const handleCloseToast = useCallback(() => {
    setToast(null)
  }, [])

  if (projects.length === 0) {
    return (
      <div className="rounded-lg border-2 border-dashed border-zinc-300 bg-zinc-50 p-12 text-center dark:border-zinc-700 dark:bg-zinc-800/50">
        <svg
          className="mx-auto h-12 w-12 text-zinc-400 dark:text-zinc-500"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1.5}
            d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
          />
        </svg>
        <h3 className="mt-4 text-lg font-medium text-zinc-900 dark:text-zinc-50">
          No projects yet
        </h3>
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          Get started by creating your first visual novel project.
        </p>
      </div>
    )
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {projects.map((project) => (
          <ProjectCard
            key={project.id}
            id={project.id}
            name={project.name}
            updatedAt={project.updated_at}
            onDelete={handleDelete}
            onRename={handleRename}
          />
        ))}
      </div>
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={handleCloseToast}
        />
      )}
    </>
  )
}
