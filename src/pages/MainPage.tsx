import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { useGetProjectsQuery, useCreateProjectMutation, useDeleteProjectMutation } from '../store/store'
import { EmptyState } from '../components/EmptyState'

interface CreateProjectFormData {
  name: string
  description: string
  deadline: string
}

export const MainPage = () => {
  const navigate = useNavigate()
  const [showModal, setShowModal] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [sortOrder, setSortOrder] = useState<'name' | 'createdAt'>('name')
  const [searchTerm, setSearchTerm] = useState('')

  const { data: projects = [], isLoading } = useGetProjectsQuery()
  const [createProject, { isLoading: isCreating, error: createError }] = useCreateProjectMutation()
  const [deleteProject, { isLoading: isDeleting }] = useDeleteProjectMutation()
  const { register, handleSubmit, reset, formState: { errors } } = useForm<CreateProjectFormData>()

  const [showDeleteDialog, setShowDeleteDialog] = useState(false)
  const [projectToDelete, setProjectToDelete] = useState<{ id: string; name: string } | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const displayError = formError || (createError as any)?.data?.error || null

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' }).toUpperCase()
    } catch {
      return ''
    }
  }

  const filterProjects = (projects: any[]) => {
    if (!searchTerm?.trim()) return projects
    const term = searchTerm.toLowerCase().trim()
    return projects.filter(p =>
      p.name.toLowerCase().includes(term) ||
      (p.description && p.description.toLowerCase().includes(term))
    )
  }

  const onAddProject = async (data: CreateProjectFormData) => {
    setFormError(null)
    try {
      await createProject({ name: data.name, description: data.description, deadline: data.deadline || undefined }).unwrap()
      reset()
      setShowModal(false)
    } catch (err: any) {
      const message = (err as any)?.data?.error || (err as any)?.data?.message || err?.message
      setFormError(`Failed to create project: ${message}`)
    }
  }

  const sortedProjects = [...projects].sort((a, b) => {
    if (sortOrder === 'name') return a.name.localeCompare(b.name)
    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  })

  const filteredProjects = filterProjects(sortedProjects)

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* ── Header ─────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between border-b border-elevated pb-4 gap-4">
        <div>
          <p className="mb-1 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Dashboard</p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-700">Projects</h1>
        </div>
        <button
          onClick={() => { setShowModal(true); setFormError(null) }}
          className="btn-primary flex items-center gap-2 shadow-elevation self-start sm:self-auto"
        >
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
            <path d="M12 5v14M5 12h14" />
          </svg>
          New Project
        </button>
      </div>

      {/* ── Search Bar ─────────────────────────── */}
      <div className="flex items-center gap-3 rounded-md border border-elevated bg-surface px-4 py-2.5">
        <span className="font-mono text-xs font-medium tracking-wider text-slate-400">Search</span>
        <span className="h-3 w-px bg-elevated" />
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Search projects..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-md border border-elevated bg-surface px-3 py-1.5 text-sm placeholder:text-slate-400 focus:ring-blue-500 focus:outline-none"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
              title="Clear search"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>
        <span className="font-mono text-xs text-slate-400">
          {filteredProjects.length} project{filteredProjects.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* ── Sort Bar ───────────────────────────── */}
      <div className="flex items-center gap-3 rounded-md border border-elevated bg-surface px-4 py-2.5">
        <span className="font-mono text-xs font-medium tracking-wider text-slate-400">SORT</span>
        <span className="h-3 w-px bg-elevated" />
        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value as 'name' | 'createdAt')}
          className="rounded-md border-none bg-transparent px-2 py-1 text-sm font-medium text-slate-700 ring-1 ring-elevated focus:ring-blue-500 focus:outline-none"
        >
          <option value="name">Name</option>
          <option value="createdAt">Created Date</option>
        </select>
        <span className="ml-auto font-mono text-xs text-slate-400">{sortedProjects.length} total</span>
      </div>

      {/* ── Project Grid ───────────────────────── */}
      {isLoading ? (
        <div className="flex items-center justify-center py-24">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-elevated border-t-blue-500" />
        </div>
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-12 w-12">
              <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            </svg>
          }
          title="No projects match your search"
          description="Try a different search term or clear the search."
          actionLabel="Clear Search"
          onAction={() => setSearchTerm('')}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProjects.map(project => (
            <div
              key={project.id}
              onClick={() => navigate(`/project/${project.id}`)}
              className="group bg-surface rounded-md border border-elevated p-5 cursor-pointer transition-all hover:border-slate-400 hover:shadow-elevation animate-fadeIn"
            >
              {/* Top accent line with date */}
              <div className="mb-4 flex items-center justify-between">
                <div className="h-px w-10 bg-blue-500 transition-all duration-200 group-hover:w-16" />
                <span className="font-mono text-[10px] font-medium tracking-wider text-slate-400 uppercase">
                  {formatDate(project.createdAt)}
                </span>
              </div>

              <h3 className="text-lg font-medium tracking-tight text-slate-700 group-hover:text-blue-500 transition-colors">
                {project.name}
              </h3>
              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-500">
                {project.description || '—'}
              </p>

              {/* Deadline row */}
              <div className="mt-3 flex items-center gap-1.5">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 text-slate-400">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
                <span className={`font-mono text-[10px] font-medium tracking-wider uppercase ${
                  project.deadline
                    ? 'text-slate-400'
                    : 'text-slate-300 italic'
                }`}>
                  {project.deadline
                    ? `Due ${new Date(project.deadline).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
                    : 'No deadline'}
                </span>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-elevated pt-4">
                <span className="font-mono text-xs font-medium tracking-wide text-slate-400">
                  {String(project.task_count ?? 0).padStart(2, '0')} tasks
                </span>
                <div className="flex items-center gap-2">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 text-slate-400 transition-all duration-200 group-hover:translate-x-1 group-hover:text-blue-500">
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setProjectToDelete({ id: project.id, name: project.name })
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
            </div>
          ))}
        </div>
      )}

      {/* Delete Project Dialog */}
      {showDeleteDialog && projectToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fadeIn">
          <div className="w-full max-w-md rounded-md border border-elevated bg-surface shadow-modal p-6 animate-slideUp">
            <h3 className="mb-2 text-lg font-medium text-slate-700">Delete this project?</h3>
            <p className="mb-4 text-sm text-slate-500">All its tasks will be permanently deleted.</p>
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
                onClick={async () => {
                  try {
                    await deleteProject(projectToDelete.id).unwrap()
                    setShowDeleteDialog(false)
                    setProjectToDelete(null)
                  } catch (err) {
                    setDeleteError('Failed to delete project')
                  }
                }}
                disabled={isDeleting}
                className="rounded-md bg-red-500 px-4 py-2 text-sm font-medium text-white hover:bg-red-600 transition-colors disabled:opacity-50"
              >
                {isDeleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Create Project Modal ───────────────── */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 animate-fadeIn">
          <div className="w-full max-w-md rounded-md border border-elevated bg-surface shadow-modal p-8 animate-slideUp">
            <h2 className="text-xl font-medium text-slate-700 mb-6">New Project</h2>

            {displayError && (
              <div className="mb-5 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {displayError}
              </div>
            )}

            <form onSubmit={handleSubmit(onAddProject)} className="space-y-5">
              <div>
                <label htmlFor="projectName" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Name</label>
                <input
                  id="projectName"
                  {...register('name', { required: 'Name is required' })}
                  className="input"
                  placeholder="Project name"
                />
                {errors.name && <p className="mt-1.5 text-xs font-medium text-red-600">{errors.name.message}</p>}
              </div>
              <div>
                <label htmlFor="projectDesc" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Description</label>
                <textarea
                  id="projectDesc"
                  rows={3}
                  {...register('description')}
                  className="input resize-none"
                  placeholder="Brief description (optional)"
                />
              </div>
              <div>
                <label htmlFor="projectDeadline" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Deadline</label>
                <input
                  id="projectDeadline"
                  type="date"
                  {...register('deadline')}
                  className="input"
                />
                <p className="mt-1 text-xs text-slate-400">Optional — set a due date for this project</p>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => { setShowModal(false); setFormError(null) }}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreating}
                  className="btn-primary shadow-elevation"
                >
                  {isCreating ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}