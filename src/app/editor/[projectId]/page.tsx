import { createClient } from '@/lib/supabase/server'
import { notFound } from 'next/navigation'
import FlowchartEditor from './FlowchartEditor'
import type { FlowchartData } from '@/types/flowchart'

type PageProps = {
  params: Promise<{ projectId: string }>
}

export default async function EditorPage({ params }: PageProps) {
  const { projectId } = await params
  const supabase = await createClient()

  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return null
  }

  const { data: project, error } = await supabase
    .from('projects')
    .select('id, name, flowchart_data')
    .eq('id', projectId)
    .eq('user_id', user.id)
    .single()

  if (error || !project) {
    notFound()
  }

  const flowchartData = (project.flowchart_data || {
    nodes: [],
    edges: [],
  }) as FlowchartData

  return (
    <FlowchartEditor
      projectId={project.id}
      projectName={project.name}
      initialData={flowchartData}
    />
  )
}
