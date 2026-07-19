import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useGetTaskQuery, useUpdateTaskMutation, useDeleteTaskMutation } from '../store/store'
import { StatusBadge } from '../components/StatusBadge'
import { EmptyState } from '../components/EmptyState'
import type { TaskStatus } from '../types'

export const TaskPage = () => {
  const { taskId } = useParams<{ taskId: string }>()
  const navigate = useNavigate()

  const { data: task, isLoading } = useGetTaskQuery(taskId!, { skip: !taskId })
  const [updateTask] = useUpdateTaskMutation()
  const [deleteTask, { isLoading: deleting }] = useDeleteTaskMutation()

  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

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
        {task.description && (
          <div>
            <p className="mb-1.5 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Description</p>
            <p className="text-sm text-slate-600 leading-relaxed">{task.description}</p>
          </div>
        )}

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
          {task.deadline && (
            <div>
              <p className="mb-1.5 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Deadline</p>
              <p className="font-mono text-sm text-slate-600">
                {new Date(task.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
              </p>
            </div>
          )}

          {/* Assignees */}
          {task.assignees && task.assignees.length > 0 && (
            <div>
              <p className="mb-1.5 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                Assignees ({task.assignees.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {task.assignees.map(assignee => (
                  <div key={assignee.id} className="flex items-center gap-2">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-100 text-xs font-medium text-blue-700">
                      {assignee.name?.charAt(0)?.toUpperCase()}
                    </span>
                    <span className="text-sm text-slate-600">{assignee.name}</span>
                  </div>
                ))}
              </div>
            </div>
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
      {task.files.length > 0 && (
        <div className="rounded-md border border-elevated bg-surface p-6">
          <p className="mb-4 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
            {String(task.files.length).padStart(2, '0')} Files
          </p>
          <div className="space-y-2">
            {task.files.map(file => (
              <a
                key={file.id}
                href={file.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-md border border-elevated px-3 py-2 hover:border-slate-400 transition-colors"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-slate-400">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                </svg>
                <span className="text-sm text-slate-600 flex-1">{file.name}</span>
                <span className="font-mono text-xs text-slate-400">
                  {new Date(file.uploadedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </span>
              </a>
            ))}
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
