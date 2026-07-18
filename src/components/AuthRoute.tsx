import { useSelector } from 'react-redux'
import { Navigate } from 'react-router-dom'
import { RootState } from '../store/store'

export const AuthRoute = ({ children }: { children: React.ReactNode }) => {
  const session = useSelector((state: RootState) => state.auth.session)

  if (session) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}