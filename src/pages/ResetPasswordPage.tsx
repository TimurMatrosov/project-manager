import { useForm } from 'react-hook-form'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { useResetPasswordMutation } from '../store/store'
import { useEffect } from 'react'

interface ResetPasswordFormData {
  newPassword: string
  confirmPassword: string
}

export const ResetPasswordPage = () => {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const navigate = useNavigate()
  const [resetPassword, { isLoading, error, isSuccess }] = useResetPasswordMutation()
  const { register, handleSubmit, watch, formState: { errors } } = useForm<ResetPasswordFormData>()

  useEffect(() => {
    if (!token) {
      navigate('/forgot-password')
    }
  }, [token, navigate])

  const onSubmit = async (data: ResetPasswordFormData) => {
    if (token) {
      await resetPassword({ token, newPassword: data.newPassword })
    }
  }

  if (isSuccess) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-background">
        <div className="w-full max-w-md px-8 py-12 sm:px-12 text-center">
          <div className="mb-8">
            <p className="mb-1 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Success</p>
            <h2 className="text-2xl font-light text-slate-700">Password reset</h2>
          </div>
          <p className="text-slate-600">Your password has been reset successfully.</p>
          <Link
            to="/login"
            className="btn-primary mt-6 inline-block shadow-elevation"
          >
            Continue to Sign In
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background">
      <div className="w-full max-w-md px-8 py-12 sm:px-12">
        <div className="mb-8">
          <p className="mb-1 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Reset Password</p>
          <h2 className="text-2xl font-light text-slate-700">Create new password</h2>
        </div>

        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            {(error as any)?.data?.error || 'Invalid or expired link'}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div>
            <label htmlFor="newPassword" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
              New password
            </label>
            <input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              {...register('newPassword', { required: 'Password is required', minLength: { value: 6, message: 'Password must be at least 6 characters' } })}
              className="input"
              placeholder="••••••••"
            />
            {errors.newPassword && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{errors.newPassword.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="confirmPassword" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
              Confirm password
            </label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              {...register('confirmPassword', {
                validate: value => value === watch('newPassword') || 'Passwords do not match'
              })}
              className="input"
              placeholder="••••••••"
            />
            {errors.confirmPassword && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{errors.confirmPassword.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary mt-2 w-full justify-center shadow-elevation"
          >
            {isLoading ? 'Resetting...' : 'Reset Password'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-slate-500">
            <Link to="/forgot-password" className="font-medium text-blue-600 hover:text-blue-500">
              Request a new link
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}