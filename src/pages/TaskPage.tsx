import { useState, useRef } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useGetTaskQuery, useUpdateTaskMutation, useDeleteTaskMutation, useUploadTaskFilesMutation, useDeleteTaskFileMutation, useGetUsersQuery, getCurrentTaskSize, MAX_TASK_SIZE_BYTES } from '../store/store'
import { StatusBadge } from '../components/StatusBadge'
import { EmptyState } from '../components/EmptyState'
import type { TaskStatus } from '../types'

const MAX_MB = MAX_TASK_SIZE_BYTES / 1024 / 1024
const MAX_ASSIGNEES = 5

export const TaskPage = () => {
  const { taskId } = useParams<{ taskId: string }>()
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)

  const { data: task, isLoading } = useGetTaskQuery(taskId!, { skip: !taskId })
  const { data: users = [] } = useGetUsersQuery()
  const [updateTask] = useUpdateTaskMutation()
  const [deleteTask, { isLoading: deleting }] = useDeleteTaskMutation()
  const [uploadTaskFiles, { isLoading: isUploading }] = useUploadTaskFilesMutation()
  const [deleteTaskFile, { isLoading: isDeletingFile }] = useDeleteTaskFileMutation()

  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  // File upload state
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [showFileDeleteDialog, setShowFileDeleteDialog] = useState<{ fileId: string; fileName: string } | null>(null)
  const [fileDeleteError, setFileDeleteError] = useState<string | null>(null)

  // Inline editing state
  const [editingDescription, setEditingDescription] = useState(false)
  const [descriptionDraft, setDescriptionDraft] = useState('')
  const [showAssigneesModal, setShowAssigneesModal] = useState(false)
  const [assigneeDraft, setAssigneeDraft] = useState<string[]>([])
  const [assigneeError, setAssigneeError] = useState<string | null>(null)

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files || files.length === 0 || !task) return

    setUploadError(null)
    const fileArray = Array.from(files)

    // Frontend size check
    const currentSize = getCurrentTaskSize(task)
    const newSize = fileArray.reduce((sum, f) => sum + f.size, 0)

    if (currentSize + newSize > MAX_TASK_SIZE_BYTES) {
      const currentMB = Math.round((currentSize / 1024 / 1024) * 10) / 10
      setUploadError(`Upload would exceed ${MAX_MB}MB total per task. Current usage: ${currentMB}MB. Please remove some files first.`)
      if (fileInputRef.current) fileInputRef.current.value = ''
      return
    }

    try {
      await uploadTaskFiles({ taskId: task.id, files: fileArray }).unwrap()
    } catch (err: any) {
      const msg = err?.data?.error || err?.data?.message || 'Upload failed'
      setUploadError(msg)
    }

    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleDeleteFile = async () => {
    if (!showFileDeleteDialog || !taskId) return
    setFileDeleteError(null)
    try {
      await deleteTaskFile({ taskId, fileId: showFileDeleteDialog.fileId }).unwrap()
      setShowFileDeleteDialog(null)
    } catch (err) {
      setFileDeleteError('Failed to delete file')
    }
  }

  // Description editing
  const startEditingDescription = () => {
    if (!task) return
    setDescriptionDraft(task.description || '')
    setEditingDescription(true)
  }

  const saveDescription = async () => {
    if (!task) return
    setEditingDescription(false)
    if (descriptionDraft === (task.description || '')) return
    try {
      await updateTask({ id: task.id, data: { description: descriptionDraft || undefined }, projectId: task.projectId }).unwrap()
    } catch (err) {
      // Error handled by RTK Query
    }
  }

  const cancelEditingDescription = () => {
    setEditingDescription(false)
    setDescriptionDraft('')
  }

  const handleDescriptionKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') cancelEditingDescription()
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) saveDescription()
  }

  // Deadline editing
  const handleDeadlineChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!task) return
    const value = e.target.value || undefined
    try {
      await updateTask({ id: task.id, data: { deadline: value }, projectId: task.projectId }).unwrap()
    } catch (err) {
      // Error handled by RTK Query
    }
  }

  // Assignee editing
  const openAssigneesModal = () => {
    if (!task) return
    setAssigneeDraft(task.assignees?.map(a => a.id) || [])
    setAssigneeError(null)
    setShowAssigneesModal(true)
  }

  const toggleAssigneeDraft = (userId: string) => {
    setAssigneeError(null)
    if (assigneeDraft.includes(userId)) {
      setAssigneeDraft(prev => prev.filter(id => id !== userId))
    } else {
      if (assigneeDraft.length >= MAX_ASSIGNEES) {
        setAssigneeError(`Maximum ${MAX_ASSIGNEES} assignees per task`)
        return
      }
      setAssigneeDraft(prev => [...prev, userId])
    }
  }

  const saveAssignees = async () => {
    if (!task) return
    try {
      await updateTask({ id: task.id, data: { assignee_ids: assigneeDraft }, projectId: task.projectId }).unwrap()
      setShowAssigneesModal(false)
    } catch (err: any) {
      setAssigneeError(err?.data?.error || 'Failed to update assignees')
    }
  }

  // Format deadline for date input
  const formatDeadlineForInput = (deadline: string) => {
    if (!deadline) return ''
    try {
      return new Date(deadline).toISOString().slice(0, 16)
    } catch {
      return ''
    }
  }

  if (!taskId) {
    return (
      <div className="flex h-64 items-center justify-center">
        <p className="text-slate-500">Task not found.</p>
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-elevated border-t-blue-500" />
      </div>
    )
  }

  if (!task) {
    return (
      <EmptyState
        icon={
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-12 w-12">
            <path d="M9 11l3 3L22 4" />
            <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
          </svg>
        }
        title="Task not found"
        description="This task may have been deleted."
        actionLabel="Back to Projects"
        onAction={() => navigate('/')}
      />
    )
  }

  const handleStatusChange = async (newStatus: TaskStatus) => {
    try {
      await updateTask({ id: task.id, data: { status: newStatus }, projectId: task.projectId }).unwrap()
    } catch (err) {
      // Error handled by RTK Query
    }
  }

  const handleDeleteTask = async () => {
    try {
      await deleteTask(task.id).unwrap()
      navigate(-1)
    } catch (err) {
      setDeleteError('Failed to delete task')
    }
  }

  const currentSize = getCurrentTaskSize(task)
  const sizePercent = Math.round((currentSize / MAX_TASK_SIZE_BYTES) * 100)

  return (
    <div className="space-y-6 animate-fadeIn max-w-3xl">
      {/* Header */}
      <div className="border-b border-elevated pb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <button
              onClick={() => navigate(-1)}
              className="mb-2 flex items-center gap-1 text-sm text-slate-500 hover:text-blue-500 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
                <path d="M19 12H5M12 19l-7-7 7-7" />
              </svg>
              Back
            </button>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-700">
              {task.title}
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge status={task.status} />
            <button
              onClick={() => setShowDeleteDialog(true)}
              className="text-slate-400 hover:text-red-500 transition-colors"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5">
                <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Task Details */}
      <div className="rounded-md border border-elevated bg-surface p-6 space-y-4">
        {/* Description */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <p className="font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Description</p>
            {!editingDescription && (
              <button
                onClick={startEditingDescription}
                className="text-slate-400 hover:text-blue-500 transition-colors"
                title="Edit description"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
              </button>
            )}
          </div>
          {editingDescription ? (
            <div className="space-y-2">
              <textarea
                value={descriptionDraft}
                onChange={(e) => setDescriptionDraft(e.target.value)}
                onKeyDown={handleDescriptionKeyDown}
                className="input resize-none w-full"
                rows={3}
                placeholder="Add a description..."
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <button onClick={cancelEditingDescription} className="btn-secondary text-xs py-1 px-3">Cancel</button>
                <button onClick={saveDescription} className="btn-primary text-xs py-1 px-3 shadow-elevation">Save</button>
              </div>
            </div>
          ) : (
            <p
              className={`text-sm leading-relaxed cursor-pointer hover:text-blue-500 transition-colors ${task.description ? 'text-slate-600' : 'text-slate-400 italic'}`}
              onClick={startEditingDescription}
            >
              {task.description || 'Click to add a description...'}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-elevated">
          {/* Status selector */}
          <div>
            <label htmlFor="status" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Status</label>
            <select
              id="status"
              value={task.status}
              onChange={(e) => handleStatusChange(e.target.value as TaskStatus)}
              className="input"
            >
              <option value="To Do">To Do</option>
              <option value="In Progress">In Progress</option>
              <option value="Done">Done</option>
            </select>
          </div>

          {/* Deadline */}
          <div>
            <label htmlFor="deadline" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Deadline</label>
            <input
              id="deadline"
              type="datetime-local"
              value={formatDeadlineForInput(task.deadline || '')}
              onChange={handleDeadlineChange}
              className="input"
            />
          </div>
        </div>

        {/* Assignees */}
        <div className="pt-4 border-t border-elevated">
          <div className="flex items-center justify-between mb-1.5">
            <p className="font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
              Assignees {task.assignees && task.assignees.length > 0 ? `(${task.assignees.length})` : ''}
            </p>
            <button
              onClick={openAssigneesModal}
              className="text-slate-400 hover:text-blue-500 transition-colors"
              title="Edit assignees"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
                <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                <circle cx="8.5" cy="7" r="4" />
                <line x1="20" y1="8" x2="20" y2="14" />
                <line x1="23" y1="11" x2="17" y2="11" />
              </svg>
            </button>
          </div>
          {task.assignees && task.assignees.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {task.assignees.map(assignee => (
                <div key={assignee.id} className="flex items-center gap-2 rounded-md border border-elevated px-2.5 py-1.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-medium text-blue-700">
                    {assignee.name?.charAt(0)?.toUpperCase()}
                  </span>
                  <span className="text-sm text-slate-600">{assignee.name}</span>
                </div>
              ))}
            </div>
          ) : (
            <p
              className="text-sm text-slate-400 italic cursor-pointer hover:text-blue-500 transition-colors"
              onClick={openAssigneesModal}
            >
              Click to add assignees...
            </p>
          )}
        </div>
      </div>

      {/* Comments */}
      {task.comments.length > 0 && (
        <div className="rounded-md border border-elevated bg-surface p-6">
          <p className="mb-4 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
            {String(task.comments.length).padStart(2, '0')} Comments
          </p>
          <div className="space-y-4">
            {task.comments.map(comment => (
              <div key={comment.id} className="border-l-2 border-elevated pl-4">
                <p className="text-sm text-slate-600">{comment.text}</p>
                <p className="mt-1 font-mono text-xs text-slate-400">
                  {new Date(comment.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Files */}
      <div className="rounded-md border border-elevated bg-surface p-6">
        <div className="flex items-center justify-between mb-4">
          <p className="font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
            {String(task.files.length).padStart(2, '0')} Files
            {task.files.length > 0 && (
              <span className="ml-2 font-normal text-slate-400">
                · {formatFileSize(currentSize)} / {MAX_MB}MB
              </span>
            )}
          </p>
          {/* Size bar */}
          {task.files.length > 0 && (
            <div className="w-24 h-1.5 bg-card rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${sizePercent > 90 ? 'bg-red-500' : sizePercent > 70 ? 'bg-amber-500' : 'bg-blue-500'}`}
                style={{ width: `${Math.min(sizePercent, 100)}%` }}
              />
            </div>
          )}
        </div>

        {/* Upload area */}
        <div
          className="relative rounded-md border-2 border-dashed border-elevated p-4 text-center hover:border-slate-400 transition-colors cursor-pointer mb-4"
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            multiple
            className="hidden"
            onChange={handleFileSelect}
          />
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5 text-slate-400 mx-auto mb-2">
            <path d="M7 16a4 4 0 0 1-.88 2.12l-1.42.71A4 4 0 0 1 2 18V6a4 4 0 0 1 4-4h12a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4H7z" />
          </svg>
          <p className="text-xs text-slate-500">
            {isUploading ? 'Uploading...' : 'Click to upload files (max 10MB each, 100MB total per task)'}
          </p>
        </div>

        {uploadError && (
          <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {uploadError}
          </div>
        )}

        {/* File list */}
        {task.files.length > 0 && (
          <div className="space-y-2">
            {task.files.map(file => (
              <div
                key={file.id}
                className="flex items-center gap-3 rounded-md border border-elevated px-3 py-2 hover:border-slate-400 transition-colors group"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-slate-400 shrink-0">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                <a
                  href={file.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-slate-600 flex-1 hover:text-blue-500 truncate"
                >
                  {file.name}
                </a>
                {file.fileSize !== undefined && (
                  <span className="font-mono text-xs text-slate-400 shrink-0">
                    {formatFileSize(file.fileSize)}
                  </span>
                )}
                <span className="font-mono text-xs text-slate-400 shrink-0">
                  {new Date(file.uploadedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
                <button
                  onClick={() => setShowFileDeleteDialog({ fileId: file.id, fileName: file.name })}
                  className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 transition-all shrink-0"
                  title="Delete file"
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
      </div>

      {/* Assignees Modal */}
      {showAssigneesModal && task && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fadeIn">
          <div className="w-full max-w-md rounded-md border border-elevated bg-surface shadow-modal p-8 animate-slideUp">
            <h2 className="mb-2 text-xl font-medium text-slate-700">Edit Assignees</h2>
            <p className="mb-1 text-xs text-slate-400">{assigneeDraft.length}/{MAX_ASSIGNEES} selected</p>
            {assigneeError && (
              <p className="mb-3 text-xs font-medium text-red-600">{assigneeError}</p>
            )}
            <div className="space-y-1 max-h-60 overflow-y-auto my-4">
              {users.map(user => {
                const selected = assigneeDraft.includes(user.id)
                return (
                  <label key={user.id} className="flex items-center gap-2 cursor-pointer rounded px-2 py-1.5 hover:bg-card text-sm text-slate-600">
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => toggleAssigneeDraft(user.id)}
                      className="rounded border-elevated text-blue-500 focus:ring-blue-500"
                    />
                    {user.name}
                  </label>
                )
              })}
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setShowAssigneesModal(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={saveAssignees}
                className="btn-primary shadow-elevation"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete File Dialog */}
      {showFileDeleteDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fadeIn">
          <div className="w-full max-w-md rounded-md border border-elevated bg-surface shadow-modal p-6 animate-slideUp">
            <h3 className="mb-2 text-lg font-medium text-slate-700">Delete this file?</h3>
            <p className="mb-1 text-sm text-slate-500">
              Are you sure you want to delete <span className="font-medium text-slate-700">{showFileDeleteDialog.fileName}</span>?
            </p>
            <p className="mb-4 text-sm text-slate-500">This action cannot be undone.</p>
            {fileDeleteError && (
              <p className="mb-3 text-xs font-medium text-red-600">{fileDeleteError}</p>
            )}
            <div className="flex justify-end gap-3">
              <button
                onClick={() => { setShowFileDeleteDialog(null); setFileDeleteError(null) }}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteFile}
                disabled={isDeletingFile}
                className="rounded-md bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600 transition-colors disabled:opacity-50"
              >
                {isDeletingFile ? 'Deleting…' : 'Delete'}
              </button>
            </div>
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
    </div>
  )
}