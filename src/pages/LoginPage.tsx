import { useForm } from 'react-hook-form'
import { useNavigate, Link } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useState } from 'react'

interface LoginFormData {
  email: string
  password: string
}

export const LoginPage = () => {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const { register, handleSubmit, formState: { errors } } = useForm<LoginFormData>()

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true)
    setError(null)
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email: data.email,
        password: data.password,
      })
      if (signInError) {
        setError(signInError.message)
      } else {
        // AuthInitializer's onAuthStateChange will dispatch setSession
        navigate('/')
      }
    } catch (err: any) {
      setError(err?.message || 'An unexpected error occurred')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen w-full">
      {/* ── Left Panel: Grid Pattern ─────────── */}
      <div className="hidden w-[40%] items-center justify-center bg-surface relative overflow-hidden lg:flex">
        {/* Subtle grid overlay */}
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage: `linear-gradient(to right, #cbd5e1 1px, transparent 1px), linear-gradient(to bottom, #cbd5e1 1px, transparent 1px)`,
            backgroundSize: '48px 48px',
          }}
        />
        {/* Accent line */}
        <div className="absolute left-0 top-0 h-full w-px bg-blue-500/40" />

        <div className="relative z-10 px-12 text-left">
          <p className="mb-3 font-mono text-[10px] font-medium tracking-[0.3em] text-slate-400 uppercase">System — Authentication</p>
          <h1 className="text-4xl font-light leading-tight text-slate-700">Project<br />Manager</h1>
          <div className="mt-8 border-t border-elevated pt-8">
            <p className="font-mono text-xs text-slate-400">v2.0.0</p>
            <p className="mt-2 font-mono text-[10px] leading-relaxed tracking-wider text-slate-400 uppercase">
              Structured task management<br />
              for teams who value precision.<br />
              No fluff. Just structure.
            </p>
          </div>
        </div>
      </div>

      {/* ── Right Panel: Form ────────────────── */}
      <div className="flex w-full items-center justify-center bg-background lg:w-[60%]">
        <div className="w-full max-w-md px-8 py-12 sm:px-12">
          {/* Mobile logo */}
          <div className="mb-10 text-center lg:hidden">
            <p className="font-mono text-[10px] font-medium tracking-[0.3em] text-slate-400 uppercase">Project Manager</p>
          </div>

          {/* Header */}
          <div className="mb-8">
            <p className="mb-1 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Sign In</p>
            <h2 className="text-2xl font-light text-slate-700">Welcome back</h2>
          </div>

          {/* Error */}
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

          {/* Form */}
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            {/* Email */}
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

            {/* Password */}
            <div>
              <label htmlFor="password" className="mb-1.5 block font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">
                Password
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                {...register('password', { required: 'Password is required' })}
                className="input"
                placeholder="••••••••"
              />
              {errors.password && (
                <p className="mt-1.5 text-xs font-medium text-red-600">{errors.password.message}</p>
              )}
            </div>

            {/* Forgot Password */}
            <div className="text-right">
              <Link
                to="/forgot-password"
                className="text-sm font-medium text-blue-600 hover:text-blue-500"
              >
                Forgot password?
              </Link>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className="btn-primary mt-2 w-full justify-center shadow-elevation"
            >
              {isLoading ? (
                <span className="flex items-center gap-2">
                  <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-25" />
                    <path d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" fill="currentColor" className="opacity-75" />
                  </svg>
                  Authenticating...
                </span>
              ) : (
                'Sign In'
              )}
            </button>
          </form>

          {/* Footer */}
          <div className="mt-6 border-t border-elevated pt-6">
            <p className="text-center text-sm text-slate-500">
              Don't have an account?{' '}
              <Link
                to="/signup"
                className="font-medium text-blue-600 hover:text-blue-500"
              >
                Sign Up
              </Link>
            </p>
          </div>

          <div className="mt-12 border-t border-elevated pt-6">
            <p className="font-mono text-[10px] leading-relaxed tracking-widest text-slate-400 uppercase">
              © 2026 Project Manager — All rights reserved
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}