import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { supabase } from '../lib/supabaseClient'
import { setSession, clearSession } from '../store/store'

/**
 * AuthInitializer restores the Supabase session on app startup and
 * subscribes to auth state changes.
 *
 * - On mount, calls supabase.auth.getSession() to restore any existing session.
 * - Subscribes to onAuthStateChange to keep Redux in sync with Supabase
 *   (login, token refresh, sign-out).
 * - Shows a loading spinner until the initial session check resolves.
 */
export const AuthInitializer = ({ children }: { children: React.ReactNode }) => {
  const dispatch = useDispatch()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // Restore any existing session on startup
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        dispatch(setSession({
          access_token: session.access_token,
          user: session.user ? {
            id: session.user.id,
            email: session.user.email ?? '',
            user_metadata: {
              name: session.user.user_metadata?.name,
              avatar: session.user.user_metadata?.avatar,
            },
          } : null,
        }))
      } else {
        dispatch(clearSession())
      }
      setLoading(false)
    })

    // Subscribe to auth state changes (login, token refresh, sign-out)
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        dispatch(setSession({
          access_token: session.access_token,
          user: session.user ? {
            id: session.user.id,
            email: session.user.email ?? '',
            user_metadata: {
              name: session.user.user_metadata?.name,
              avatar: session.user.user_metadata?.avatar,
            },
          } : null,
        }))
      } else {
        dispatch(clearSession())
      }
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [dispatch])

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-elevated border-t-blue-500" />
          <p className="text-sm text-slate-500">Verifying session…</p>
        </div>
      </div>
    )
  }

  return <>{children}</>
}