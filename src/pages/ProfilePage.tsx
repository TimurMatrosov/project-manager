import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { supabase } from '../lib/supabaseClient'
import { useUpdateProfileMutation, useChangePasswordMutation, useGetUsersQuery, useGetUserTasksQuery, RootState } from '../store/store'
import { StatusBadge } from '../components/StatusBadge'

export const ProfilePage = () => {
  const navigate = useNavigate()
  const session = useSelector((state: RootState) => state.auth.session)
  const user = session?.user

  const [updateProfile, { isLoading: isUpdating }] = useUpdateProfileMutation()
  const [changePassword, { isLoading: isChangingPassword }] = useChangePasswordMutation()
  const [isEditing, setIsEditing] = useState(false)

  const { data: users = [] } = useGetUsersQuery()
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null)
  const { data: userTasksData, isLoading: loadingTasks } = useGetUserTasksQuery(selectedUserId!, { skip: !selectedUserId })

  // Filter to only users who are assigned to at least one task
  // We fetch tasks for each user on demand when they click
  // For the list, we show all users (they may or may not have tasks)
  const assignees = users

  const handleLogout = async () => {
    await supabase.auth.signOut()
    navigate('/login')
  }

  const handleSaveProfile = async (data: { name: string; avatar: string }) => {
    try {
      await updateProfile(data).unwrap()
      setIsEditing(false)
    } catch (err) {
      // Error handled
    }
  }

  if (!user) {
    return <p className="text-slate-500">Failed to load profile.</p>
  }

  return (
    <div className="space-y-6 animate-fadeIn max-w-2xl">
      {/* Header */}
      <div className="border-b border-elevated pb-4">
        <p className="mb-1 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Account</p>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-700">Profile</h1>
      </div>

      {/* Account Details */}
      <div className="rounded-md border border-elevated bg-surface p-6">
        <h2 className="mb-4 text-sm font-semibold text-slate-700">Account Details</h2>
        <dl className="space-y-3">
          <div className="flex items-start justify-between">
            <dt className="font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Name</dt>
            {isEditing ? (
              <input
                type="text"
                defaultValue={user.user_metadata?.name || ''}
                onBlur={(e) => handleSaveProfile({ name: e.target.value, avatar: user.user_metadata?.avatar || '' })}
                className="input max-w-xs text-right"
                placeholder="Your name"
              />
            ) : (
              <dd className="mt-1 text-sm text-slate-600 flex items-center gap-2">
                {user.user_metadata?.name || user.email}
                <button
                  onClick={() => setIsEditing(true)}
                  className="text-xs text-blue-600 hover:text-blue-500"
                >
                  Edit
                </button>
              </dd>
            )}
          </div>
          <div>
            <dt className="font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Email</dt>
            <dd className="mt-1 text-sm text-slate-600">{user.email}</dd>
          </div>
          {isEditing && (
            <div>
              <dt className="font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Avatar URL</dt>
              <input
                type="text"
                defaultValue={user.user_metadata?.avatar || ''}
                onBlur={(e) => handleSaveProfile({ name: user.user_metadata?.name || '', avatar: e.target.value })}
                className="input mt-1 w-full text-sm"
                placeholder="https://example.com/avatar.png"
              />
            </div>
          )}
        </dl>
        {isEditing && (
          <div className="mt-4 flex gap-2 justify-end">
            <button
              onClick={() => setIsEditing(false)}
              className="btn-secondary text-xs"
            >
              Cancel
            </button>
            <button
              onClick={() => setIsEditing(false)}
              disabled={isUpdating}
              className="btn-primary text-xs shadow-elevation"
            >
              Save
            </button>
          </div>
        )}
      </div>

      {/* Change Password */}
      <div className="rounded-md border border-elevated bg-surface p-6">
        <h2 className="mb-4 text-sm font-semibold text-slate-700">Change Password</h2>
        <form
          onSubmit={async (e) => {
            e.preventDefault()
            const formData = new FormData(e.currentTarget)
            const oldPassword = formData.get('oldPassword') as string
            const newPassword = formData.get('newPassword') as string
            await changePassword({ oldPassword, newPassword })
          }}
          className="space-y-4"
        >
          <div>
            <label htmlFor="oldPassword" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Current password</label>
            <input
              id="oldPassword"
              name="oldPassword"
              type="password"
              required
              className="input"
              placeholder="••••••••"
            />
          </div>
          <div>
            <label htmlFor="newPassword" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">New password</label>
            <input
              id="newPassword"
              name="newPassword"
              type="password"
              required
              minLength={6}
              className="input"
              placeholder="••••••••"
            />
          </div>
          <button
            type="submit"
            disabled={isChangingPassword}
            className="btn-primary shadow-elevation"
          >
            {isChangingPassword ? 'Changing…' : 'Change Password'}
          </button>
        </form>
      </div>

      {/* ── Assignees Section ───────────────────── */}
      <div className="rounded-md border border-elevated bg-surface p-6">
        <h2 className="mb-4 text-sm font-semibold text-slate-700">Team Assignees</h2>
        <p className="mb-4 text-xs text-slate-500">Click a user to see all tasks assigned to them.</p>
        <div className="space-y-1">
          {assignees.map(u => (
            <div key={u.id}>
              <button
                onClick={() => setSelectedUserId(selectedUserId === u.id ? null : u.id)}
                className={`w-full flex items-center gap-3 rounded-md px-3 py-2 text-left text-sm transition-colors ${
                  selectedUserId === u.id
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-card hover:text-slate-700'
                }`}
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-100 text-xs font-medium text-blue-700 shrink-0">
                  {u.name?.charAt(0)?.toUpperCase()}
                </span>
                <span className="font-medium">{u.name}</span>
                <span className="text-xs text-slate-400 ml-auto">{u.email}</span>
              </button>

              {/* Tasks for this user */}
              {selectedUserId === u.id && (
                <div className="ml-10 mt-2 mb-2 space-y-1">
                  {loadingTasks ? (
                    <div className="flex items-center gap-2 py-2 text-xs text-slate-400">
                      <div className="h-3 w-3 animate-spin rounded-full border-2 border-elevated border-t-blue-500" />
                      Loading tasks...
                    </div>
                  ) : userTasksData?.tasks && userTasksData.tasks.length > 0 ? (
                    userTasksData.tasks.map(task => (
                      <div
                        key={task.id}
                        onClick={() => navigate(`/project/${task.project_id}/task/${task.id}`)}
                        className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-card cursor-pointer transition-colors"
                      >
                        <span className="font-medium text-slate-700 flex-1 truncate">{task.title}</span>
                        <span className="text-xs text-slate-400 truncate max-w-[120px]">{task.project_name}</span>
                        <StatusBadge status={task.status} />
                      </div>
                    ))
                  ) : (
                    <p className="py-2 text-xs text-slate-400 italic">No tasks assigned to this user.</p>
                  )}
                </div>
              )}
            </div>
          ))}
          {assignees.length === 0 && (
            <p className="py-4 text-sm text-slate-500 text-center">No users found.</p>
          )}
        </div>
      </div>

      {/* Logout */}
      <div className="pt-4">
        <button
          onClick={handleLogout}
          className="btn-danger"
        >
          Logout
        </button>
      </div>
    </div>
  )
}