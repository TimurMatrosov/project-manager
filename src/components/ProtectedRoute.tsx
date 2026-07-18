import { useSelector } from 'react-redux'
import { Navigate, Outlet } from 'react-router-dom'
import { RootState } from '../store/store'

export const ProtectedRoute = () => {
  const session = useSelector((state: RootState) => state.auth.session)

  if (!session) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}