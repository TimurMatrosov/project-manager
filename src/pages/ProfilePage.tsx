import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import { useGetMeQuery, useUpdateProfileMutation, useChangePasswordMutation, logout } from '../store/store'

interface EditProfileFormData {
  name: string
  avatar: string
}

export const ProfilePage = () => {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const { data: user, isLoading } = useGetMeQuery()
  const [updateProfile, { isLoading: isUpdating }] = useUpdateProfileMutation()
  const [changePassword, { isLoading: isChangingPassword }] = useChangePasswordMutation()
  const [isEditing, setIsEditing] = useState(false)

  const handleLogout = () => {
    dispatch(logout())
    navigate('/login')
  }

  const handleSaveProfile = async (data: EditProfileFormData) => {
    try {
      await updateProfile(data).unwrap()
      setIsEditing(false)
    } catch (err) {
      // Error handled
    }
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-elevated border-t-blue-500" />
      </div>
    )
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
                defaultValue={user.name}
                onBlur={(e) => handleSaveProfile({ name: e.target.value, avatar: user.avatar || '' })}
                className="input max-w-xs text-right"
                placeholder="Your name"
              />
            ) : (
              <dd className="mt-1 text-sm text-slate-600 flex items-center gap-2">
                {user.name}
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
                defaultValue={user.avatar || ''}
                onBlur={(e) => handleSaveProfile({ name: user.name, avatar: e.target.value })}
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