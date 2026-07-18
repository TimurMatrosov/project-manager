import { useForm } from 'react-hook-form'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useState } from 'react'

interface SignupFormData {
  name: string
  email: string
  password: string
  confirmPassword: string
}

export const SignupPage = () => {
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const { register, handleSubmit, watch, formState: { errors } } = useForm<SignupFormData>()
  const [success, setSuccess] = useState(false)

  const onSubmit = async (data: SignupFormData) => {
    setIsLoading(true)
    setError(null)
    try {
      const { error: signUpError } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            name: data.name,
          },
        },
      })
      if (signUpError) {
        setError(signUpError.message)
      } else {
        setSuccess(true)
      }
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  if (success) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-background">
        <div className="w-full max-w-md px-8 py-12 sm:px-12 text-center">
          <div className="mb-8">
            <p className="mb-1 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Success</p>
            <h2 className="text-2xl font-light text-slate-700">Check your email</h2>
          </div>
          <p className="text-slate-600">We sent a confirmation link to your email.</p>
          <Link
            to="/"
            className="btn-primary mt-6 inline-block shadow-elevation"
          >
            Continue to Dashboard
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background">
      <div className="w-full max-w-md px-8 py-12 sm:px-12">
        <div className="mb-8">
          <p className="mb-1 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Sign Up</p>
          <h2 className="text-2xl font-light text-slate-700">Create your account</h2>
        </div>

        {error && (
          <div className="mb-6 flex items-center gap-3 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4 shrink-0">
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div>
            <label htmlFor="name" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
              Name
            </label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              {...register('name', { required: 'Name is required' })}
              className="input"
              placeholder="Your name"
            />
            {errors.name && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="email" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
              Email address
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              {...register('email', {
                required: 'Email is required',
                pattern: {
                  value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                  message: 'Invalid email address'
                }
              })}
              className="input"
              placeholder="name@company.com"
            />
            {errors.email && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{errors.email.message}</p>
            )}
          </div>

          <div>
            <label htmlFor="password" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              {...register('password', { required: 'Password is required', minLength: { value: 6, message: 'Password must be at least 6 characters' } })}
              className="input"
              placeholder="••••••••"
            />
            {errors.password && (
              <p className="mt-1.5 text-xs font-medium text-red-600">{errors.password.message}</p>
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
                validate: value => value === watch('password') || 'Passwords do not match'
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
            {isLoading ? 'Creating account...' : 'Sign Up'}
          </button>
        </form>

        <div className="mt-6 text-center">
          <p className="text-sm text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="font-medium text-blue-600 hover:text-blue-500">
              Sign In
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}