import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd'
import { useGetProjectQuery, useUpdateTaskMutation, useCreateTaskMutation, useGetUsersQuery, useDeleteTaskMutation, useDeleteProjectMutation, useUploadTaskFileMutation, useUpdateProjectMutation } from '../store/store'
import type { TaskStatus } from '../types'
import { EmptyState } from '../components/EmptyState'

const COLUMNS: { key: TaskStatus; label: string }[] = [
  { key: 'To Do', label: 'To Do' },
  { key: 'In Progress', label: 'In Progress' },
  { key: 'Done', label: 'Done' },
]

const MAX_ASSIGNEES = 5

interface CreateTaskFormData {
  title: string
  description: string
  deadline: string
}

export const ProjectPage = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [showEditProjectModal, setShowEditProjectModal] = useState(false)
  const [showEditTaskModal, setShowEditTaskModal] = useState(false)
  const [editingTask, setEditingTask] = useState<string | null>(null)
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null)
  const [dragError, setDragError] = useState<string | null>(null)

  if (!id) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-slate-500">Project not found.</p>
      </div>
    )
  }

  const { data: project, isLoading: loadingProject } = useGetProjectQuery(id)
  const tasks = project?.tasks ?? []
  const { data: users = [] } = useGetUsersQuery()

  const [updateTask] = useUpdateTaskMutation()
  const [updateProject] = useUpdateProjectMutation()
  const [createTask, { isLoading: creating }] = useCreateTaskMutation()
  const [deleteTask, { isLoading: deleting }] = useDeleteTaskMutation()
  const [deleteProject, { isLoading: deletingProject }] = useDeleteProjectMutation()

  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [showProjectDeleteDialog, setShowProjectDeleteDialog] = useState(false)

  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateTaskFormData>()
  const [assigneeIds, setAssigneeIds] = useState<string[]>([])
  const [deadlineError, setDeadlineError] = useState<string | null>(null)
  const [uploadTaskFile] = useUploadTaskFileMutation()
  const [assigneeError, setAssigneeError] = useState<string | null>(null)

  // Edit task form state
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editDeadline, setEditDeadline] = useState('')
  const [editAssigneeIds, setEditAssigneeIds] = useState<string[]>([])
  const [editAssigneeError, setEditAssigneeError] = useState<string | null>(null)

  // Edit project form state
  const [editProjectName, setEditProjectName] = useState('')
  const [editProjectDescription, setEditProjectDescription] = useState('')
  const [editProjectDeadline, setEditProjectDeadline] = useState('')
  const [editProjectError, setEditProjectError] = useState<string | null>(null)

  // File upload state
  const [selectedFiles, setSelectedFiles] = useState<File[]>([])
  const [fileUploadErrors, setFileUploadErrors] = useState<Record<string, string>>({})
  const [isUploading, setIsUploading] = useState(false)

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const handleFileSelect = (files: FileList | null) => {
    if (!files) return
    const validFiles: File[] = []
    const errors: Record<string, string> = {}
    
    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      if (file.size > 10 * 1024 * 1024) {
        errors[file.name] = 'File too large (max 10MB)'
      } else {
        validFiles.push(file)
      }
    }
    
    setSelectedFiles(prev => [...prev, ...validFiles])
    setFileUploadErrors(prev => ({ ...prev, ...errors }))
  }

  const removeFile = (index: number) => {
    setSelectedFiles(prev => prev.filter((_, i) => i !== index))
  }

  const getTasksByStatus = (status: TaskStatus) => tasks.filter(t => t.status === status)

  useEffect(() => {
    if (dragError) {
      const timer = setTimeout(() => setDragError(null), 5000)
      return () => clearTimeout(timer)
    }
  }, [dragError])

  const onDragEnd = async (result: DropResult) => {
    const { source, destination, draggableId } = result

    if (!destination) return
    if (source.droppableId === destination.droppableId && source.index === destination.index) return

    const taskId = draggableId
    const newStatus = destination.droppableId as TaskStatus

    setUpdatingTaskId(taskId)
    setDragError(null)
    try {
      await updateTask({ id: taskId, data: { status: newStatus }, projectId: id }).unwrap()
    } catch (err) {
      setDragError(`Failed to move "${tasks.find(t => t.id === taskId)?.title || 'task'}" — please try again.`)
    } finally {
      setUpdatingTaskId(null)
    }
  }

  const toggleAssignee = (userId: string, currentIds: string[], setter: (ids: string[]) => void, errorSetter: (msg: string | null) => void) => {
    errorSetter(null)
    if (currentIds.includes(userId)) {
      setter(currentIds.filter(id => id !== userId))
    } else {
      if (currentIds.length >= MAX_ASSIGNEES) {
        errorSetter(`Maximum ${MAX_ASSIGNEES} assignees per task`)
        return
      }
      setter([...currentIds, userId])
    }
  }

  const openEditTask = (taskId: string) => {
    const task = tasks.find(t => t.id === taskId)
    if (!task) return
    setEditingTask(taskId)
    setEditTitle(task.title)
    setEditDescription(task.description || '')
    setEditDeadline(task.deadline || '')
    setEditAssigneeIds(task.assignees?.map(a => a.id) || [])
    setEditAssigneeError(null)
    setShowEditTaskModal(true)
  }

  const handleEditTaskSave = async () => {
    if (!editingTask) return
    setEditAssigneeError(null)
    try {
      await updateTask({
        id: editingTask,
        data: {
          title: editTitle,
          description: editDescription,
          deadline: editDeadline || undefined,
          assignee_ids: editAssigneeIds,
        },
        projectId: id,
      }).unwrap()
      setShowEditTaskModal(false)
      setEditingTask(null)
    } catch (err: any) {
      setEditAssigneeError(err?.data?.error || 'Failed to update task')
    }
  }

  const openEditProject = () => {
    if (!project) return
    setEditProjectName(project.name)
    setEditProjectDescription(project.description || '')
    setEditProjectDeadline(project.deadline || '')
    setEditProjectError(null)
    setShowEditProjectModal(true)
  }

  const handleEditProjectSave = async () => {
    if (!id) return
    setEditProjectError(null)
    try {
      await updateProject({
        id,
        name: editProjectName,
        description: editProjectDescription,
        deadline: editProjectDeadline || undefined,
      }).unwrap()
      setShowEditProjectModal(false)
    } catch (err: any) {
      setEditProjectError(err?.data?.error || 'Failed to update project')
    }
  }

  const onAddTask = async (data: CreateTaskFormData) => {
    if (data.deadline) {
      const deadlineDate = new Date(data.deadline)
      if (deadlineDate < new Date()) {
        setDeadlineError('Deadline cannot be in the past')
        return
      }
    }
    setDeadlineError(null)
    setAssigneeError(null)

    const result = await createTask({
      projectId: id,
      title: data.title,
      description: data.description,
      status: 'To Do' as TaskStatus,
      assignee_ids: assigneeIds,
      deadline: data.deadline || undefined,
    }).unwrap()

    if (selectedFiles.length > 0) {
      setIsUploading(true)
      const uploadErrors: Record<string, string> = {}
      
      for (const file of selectedFiles) {
        try {
          await uploadTaskFile({ taskId: result.id, file }).unwrap()
        } catch (err) {
          uploadErrors[file.name] = 'Upload failed'
        }
      }
      
      setFileUploadErrors(uploadErrors)
      setIsUploading(false)
    }

    reset()
    setAssigneeIds([])
    setSelectedFiles([])
    setShowCreateModal(false)
  }

  const handleDeleteTask = async () => {
    if (!taskToDelete) return
    try {
      await deleteTask(taskToDelete).unwrap()
      setShowDeleteDialog(false)
      setTaskToDelete(null)
    } catch (err) {
      setDeleteError('Failed to delete task')
    }
  }

  const doneCount = getTasksByStatus('Done').length
  const progressPercent = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Drag Error Banner */}
      {dragError && (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700 animate-fadeIn">
          <div className="flex items-center justify-between">
            <span>{dragError}</span>
            <button onClick={() => setDragError(null)} className="ml-4 text-red-500 hover:text-red-700">✕</button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-elevated pb-4 gap-4">
        <div>
          <button
            onClick={() => navigate('/')}
            className="mb-2 flex items-center gap-1 text-sm text-slate-500 hover:text-blue-500 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
            Back to Projects
          </button>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-700">
              {loadingProject ? 'Loading…' : project?.name || 'Project'}
            </h1>
            <button
              onClick={openEditProject}
              className="text-slate-400 hover:text-blue-500 transition-colors"
              title="Edit project"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
              </svg>
            </button>
          </div>
          {project?.description && (
            <p className="mt-1 text-sm text-slate-500">{project.description}</p>
          )}
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => setShowProjectDeleteDialog(true)}
            className="text-slate-400 hover:text-red-500 transition-colors"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
              <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
            </svg>
          </button>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary flex items-center gap-2 shadow-elevation"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
              <path d="M12 5v14M5 12h14" />
            </svg>
            Add Task
          </button>
        </div>
      </div>

      {/* Progress Rail */}
      {tasks.length > 0 && (
        <div className="flex items-center gap-4 rounded-md border border-elevated bg-surface px-4 py-3">
          <span className="font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Progress</span>
          <div className="flex-1 h-2 bg-card rounded-full overflow-hidden">
            <div
              className="h-full bg-blue-500 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="font-mono text-xs text-slate-400 min-w-[3rem] text-right">
            {doneCount}/{tasks.length} done
          </span>
          <span className="font-mono text-sm font-medium text-slate-600 min-w-[3rem] text-right">
            {progressPercent}%
          </span>
        </div>
      )}

      {/* Kanban Board */}
      <DragDropContext onDragEnd={onDragEnd}>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {COLUMNS.map(column => {
            const columnTasks = getTasksByStatus(column.key)
            return (
              <div key={column.key} className="rounded-md bg-card border border-elevated p-4">
                <div className="mb-4 flex items-center gap-2">
                  <h2 className="font-semibold text-sm text-slate-700">{column.label}</h2>
                  <span className="ml-auto font-mono text-xs text-slate-400">
                    {String(columnTasks.length).padStart(2, '0')}
                  </span>
                </div>

                <Droppable droppableId={column.key}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={`min-h-[200px] space-y-3 rounded-md p-1 transition-colors ${
                        snapshot.isDraggingOver ? 'bg-blue-50/50' : ''
                      }`}
                    >
                      {!tasks.length && !loadingProject ? (
                        <EmptyState
                          icon={
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-8 w-8">
                              <path d="M9 11l3 3L22 4" />
                              <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                            </svg>
                          }
                          title={`No tasks in ${column.label.toLowerCase()}`}
                          description="Drag a task here or create one."
                        />
                      ) : (
                        columnTasks.map((task, index) => (
                          <Draggable
                            key={task.id}
                            draggableId={task.id}
                            index={index}
                          >
                            {(provided, snapshot) => (
                              <div
                                ref={provided.innerRef}
                                {...provided.draggableProps}
                                {...provided.dragHandleProps}
                                className={`cursor-pointer rounded-md border bg-surface p-4 transition-all hover:border-slate-400 hover:shadow-elevation group ${
                                  snapshot.isDragging
                                    ? 'border-blue-400 ring-2 ring-blue-200'
                                    : 'border-elevated'
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <p
                                    className="flex-1 text-sm font-medium text-slate-700 hover:text-blue-500"
                                    onClick={() => navigate(`/project/${id}/task/${task.id}`)}
                                  >
                                    {task.title}
                                  </p>
                                  <div className="flex items-center gap-1">
                                    {updatingTaskId === task.id && (
                                      <span className="ml-2 animate-pulse text-xs text-blue-500">⏳</span>
                                    )}
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        openEditTask(task.id)
                                      }}
                                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-blue-500 transition-opacity"
                                      title="Edit task"
                                    >
                                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                                      </svg>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        setTaskToDelete(task.id)
                                        setShowDeleteDialog(true)
                                      }}
                                      className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition-opacity"
                                    >
                                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                                        <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                      </svg>
                                    </button>
                                  </div>
                                </div>
                                {task.description && (
                                  <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                                    {task.description}
                                  </p>
                                )}
                                {task.deadline && (
                                  <p className="mt-2 font-mono text-xs text-slate-400">
                                    {new Date(task.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                                  </p>
                                )}
                                {task.assignees && task.assignees.length > 0 && (
                                  <div className="mt-2 flex items-center gap-1 flex-wrap">
                                    {task.assignees.map(a => (
                                      <span key={a.id} className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[10px] font-medium text-blue-700" title={a.name}>
                                        {a.name?.charAt(0)?.toUpperCase()}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </Draggable>
                        ))
                      )}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            )
          })}
        </div>
      </DragDropContext>

      {/* ── Edit Project Modal ────────────────── */}
      {showEditProjectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fadeIn">
          <div className="w-full max-w-md rounded-md border border-elevated bg-surface shadow-modal p-8 animate-slideUp">
            <h2 className="mb-6 text-xl font-medium text-slate-700">Edit Project</h2>
            {editProjectError && (
              <div className="mb-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {editProjectError}
              </div>
            )}
            <div className="space-y-5">
              <div>
                <label className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Name</label>
                <input
                  type="text"
                  value={editProjectName}
                  onChange={(e) => setEditProjectName(e.target.value)}
                  className="input"
                  placeholder="Project name"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Description</label>
                <textarea
                  rows={3}
                  value={editProjectDescription}
                  onChange={(e) => setEditProjectDescription(e.target.value)}
                  className="input resize-none"
                  placeholder="Brief description (optional)"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Deadline</label>
                <input
                  type="date"
                  value={editProjectDeadline}
                  onChange={(e) => setEditProjectDeadline(e.target.value)}
                  className="input"
                />
                <p className="mt-1 text-xs text-slate-400">Optional — set a due date for this project</p>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => setShowEditProjectModal(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  onClick={handleEditProjectSave}
                  className="btn-primary shadow-elevation"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Edit Task Modal ───────────────────── */}
      {showEditTaskModal && editingTask && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fadeIn">
          <div className="w-full max-w-md rounded-md border border-elevated bg-surface shadow-modal p-8 animate-slideUp">
            <h2 className="mb-6 text-xl font-medium text-slate-700">Edit Task</h2>
            {editAssigneeError && (
              <div className="mb-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {editAssigneeError}
              </div>
            )}
            <div className="space-y-5">
              <div>
                <label className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Title</label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="input"
                  placeholder="Task title"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Description</label>
                <textarea
                  rows={3}
                  value={editDescription}
                  onChange={(e) => setEditDescription(e.target.value)}
                  className="input resize-none"
                  placeholder="Brief description (optional)"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Assignees ({editAssigneeIds.length}/{MAX_ASSIGNEES})</label>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {users.map(user => {
                    const selected = editAssigneeIds.includes(user.id)
                    return (
                      <label key={user.id} className="flex items-center gap-2 cursor-pointer rounded px-2 py-1.5 hover:bg-card text-sm text-slate-600">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleAssignee(user.id, editAssigneeIds, setEditAssigneeIds, setEditAssigneeError)}
                          className="rounded border-elevated text-blue-500 focus:ring-blue-500"
                        />
                        {user.name}
                      </label>
                    )
                  })}
                </div>
              </div>
              <div>
                <label className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Deadline</label>
                <input
                  type="datetime-local"
                  value={editDeadline}
                  onChange={(e) => setEditDeadline(e.target.value)}
                  className="input"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => setShowEditTaskModal(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  onClick={handleEditTaskSave}
                  className="btn-primary shadow-elevation"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Add Task Modal ────────────────────── */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fadeIn">
          <div className="w-full max-w-md rounded-md border border-elevated bg-surface shadow-modal p-8 animate-slideUp">
            <h2 className="mb-6 text-xl font-medium text-slate-700">Add Task</h2>
            <form onSubmit={handleSubmit(onAddTask)} className="space-y-5">
              <div>
                <label htmlFor="taskTitle" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                  Title
                </label>
                <input
                  id="taskTitle"
                  {...register('title', { required: 'Title is required' })}
                  className="input"
                  placeholder="Task title"
                />
                {errors.title && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{errors.title.message}</p>
                )}
              </div>
              <div>
                <label htmlFor="taskDesc" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                  Description
                </label>
                <textarea
                  id="taskDesc"
                  rows={3}
                  {...register('description')}
                  className="input resize-none"
                  placeholder="Brief description (optional)"
                />
              </div>
              <div>
                <label className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                  Assignees ({assigneeIds.length}/{MAX_ASSIGNEES})
                </label>
                {assigneeError && (
                  <p className="mb-2 text-xs font-medium text-red-600">{assigneeError}</p>
                )}
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {users.map(user => {
                    const selected = assigneeIds.includes(user.id)
                    return (
                      <label key={user.id} className="flex items-center gap-2 cursor-pointer rounded px-2 py-1.5 hover:bg-card text-sm text-slate-600">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleAssignee(user.id, assigneeIds, setAssigneeIds, setAssigneeError)}
                          className="rounded border-elevated text-blue-500 focus:ring-blue-500"
                        />
                        {user.name}
                      </label>
                    )
                  })}
                </div>
              </div>
              <div>
                <label htmlFor="taskDeadline" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                  Deadline
                </label>
                <input
                  id="taskDeadline"
                  type="datetime-local"
                  {...register('deadline')}
                  className="input"
                />
                {deadlineError && (
                  <p className="mt-1.5 text-xs font-medium text-red-600">{deadlineError}</p>
                )}
              </div>

              {/* Files Section */}
              <div>
                <label className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                  Files
                </label>
                <div
                  className="relative rounded-md border-2 border-dashed border-elevated p-4 text-center hover:border-slate-400 transition-colors cursor-pointer"
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault()
                    handleFileSelect(e.dataTransfer.files)
                  }}
                  onClick={() => {
                    const input = document.getElementById('taskFiles') as HTMLInputElement
                    input?.click()
                  }}
                >
                  <input
                    id="taskFiles"
                    type="file"
                    multiple
                    className="hidden"
                    onChange={(e) => handleFileSelect(e.target.files)}
                  />
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 text-slate-400 mx-auto mb-2">
                    <path d="M7 16a4 4 0 0 1-.88 2.12l-1.42.71A4 4 0 0 1 2 18V6a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H7z" />
                  </svg>
                  <p className="text-xs text-slate-500">Click to upload or drag and drop</p>
                </div>

                {selectedFiles.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {selectedFiles.map((file, index) => (
                      <div key={index} className="flex items-center justify-between rounded-md border border-elevated px-3 py-2">
                        <div className="flex items-center gap-2">
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-slate-400">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                          </svg>
                          <span className="text-sm text-slate-600">{file.name} · {formatFileSize(file.size)}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFile(index)}
                          className="text-slate-400 hover:text-red-500"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
                            <line x1="18" y1="6" x2="6" y2="18" />
                            <line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {Object.entries(fileUploadErrors).map(([fileName, error]) => (
                  <p key={fileName} className="mt-1.5 text-xs font-medium text-red-600">{fileName}: {error}</p>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={isUploading}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating || isUploading}
                  className="btn-primary shadow-elevation"
                >
                  {creating || isUploading ? 'Creating…' : 'Create Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Task Dialog */}
      {showDeleteDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fadeIn">
          <div className="w-full max-w-md rounded-md border border-elevated bg-surface shadow-modal p-6 animate-slideUp">
            <h3 className="mb-2 text-lg font-medium text-slate-700">Delete this task?</h3>
            <p className="mb-4 text-sm text-slate-500">This action cannot be undone.</p>
            {deleteError && (
              <p className="mb-3 text-xs font-medium text-red-600">{deleteError}</p>
            )}
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowDeleteDialog(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteTask}
                disabled={deleting}
                className="rounded-md bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600 transition-colors"
              >
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Project Dialog */}
      {showProjectDeleteDialog && project && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fadeIn">
          <div className="w-full max-w-md rounded-md border border-elevated bg-surface shadow-modal p-6 animate-slideUp">
            <h3 className="mb-2 text-lg font-medium text-slate-700">Delete this project?</h3>
            <p className="mb-4 text-sm text-slate-500">All its tasks will be permanently deleted.</p>
            {deleteError && (
              <p className="mb-3 text-xs font-medium text-red-600">{deleteError}</p>
            )}
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowProjectDeleteDialog(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  try {
                    await deleteProject(id).unwrap()
                    navigate('/')
                  } catch (err) {
                    setDeleteError('Failed to delete project')
                  }
                }}
                disabled={deletingProject}
                className="rounded-md bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600 transition-colors disabled:opacity-50"
              >
                {deletingProject ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}