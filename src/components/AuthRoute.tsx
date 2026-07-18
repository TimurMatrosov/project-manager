import { useSelector } from 'react-redux'
import { Navigate } from 'react-router-dom'
import { RootState } from '../store/store'

export const AuthRoute = ({ children }: { children: React.ReactNode }) => {
  const token = useSelector((state: RootState) => state.auth.token)

  if (token) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}
