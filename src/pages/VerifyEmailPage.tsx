import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'

export const VerifyEmailPage = () => {
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSuccess, setIsSuccess] = useState(false)

  useEffect(() => {
    if (token) {
      // Supabase handles email verification via the redirect URL with
      // #access_token=... in the hash fragment. If we're on this page
      // with a token query param, it's from the old custom flow.
      // For Supabase, verification is handled automatically when the
      // user clicks the link in their email (which redirects to the site
      // with the access token in the URL hash).
      // We just need to check if the session is now active.
      supabase.auth.getSession().then(({ data: { session } }) => {
        if (session) {
          setIsSuccess(true)
        } else {
          setError('Verification link is invalid or expired.')
        }
        setIsLoading(false)
      })
    } else {
      setIsLoading(false)
      setError('No verification token provided.')
    }
  }, [token])

  if (isLoading) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-background">
        <div className="w-full max-w-md px-8 py-12 sm:px-12 text-center">
          <div className="mb-8">
            <p className="mb-1 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Verifying</p>
            <h2 className="text-2xl font-light text-slate-700">Please wait</h2>
          </div>
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-elevated border-t-blue-500 mx-auto" />
        </div>
      </div>
    )
  }

  if (isSuccess) {
    return (
      <div className="flex min-h-screen w-full items-center justify-center bg-background">
        <div className="w-full max-w-md px-8 py-12 sm:px-12 text-center">
          <div className="mb-8">
            <p className="mb-1 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Success</p>
            <h2 className="text-2xl font-light text-slate-700">Email verified</h2>
          </div>
          <p className="text-slate-600">Your email has been verified successfully.</p>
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
      <div className="w-full max-w-md px-8 py-12 sm:px-12 text-center">
        <div className="mb-8">
          <p className="mb-1 font-mono text-xs font-medium tracking-wider text-slate-400 uppercase">Error</p>
          <h2 className="text-2xl font-light text-slate-700">Verification failed</h2>
        </div>
        <p className="text-slate-600">{error || 'Invalid or expired verification link'}</p>
        <Link
          to="/forgot-password"
          className="btn-primary mt-6 inline-block shadow-elevation"
        >
          Try again
        </Link>
      </div>
    </div>
  )
}