import { BrowserRouter, Routes, Route } from 'react-router-dom'
import { Layout } from '../components/Layout'
import { MainPage } from '../pages/MainPage'
import { LoginPage } from '../pages/LoginPage'
import { ProjectPage } from '../pages/ProjectPage'
import { TaskPage } from '../pages/TaskPage'
import { ProfilePage } from '../pages/ProfilePage'
import { SignupPage } from '../pages/SignupPage'
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage'
import { ResetPasswordPage } from '../pages/ResetPasswordPage'
import { VerifyEmailPage } from '../pages/VerifyEmailPage'
import { ProtectedRoute } from '../components/ProtectedRoute'
import { AuthRoute } from '../components/AuthRoute'

export const Router = () => {
  return (
    <BrowserRouter>
      <Routes>
        {/* Login — only accessible when NOT authenticated */}
        <Route
          path="/login"
          element={
            <AuthRoute>
              <LoginPage />
            </AuthRoute>
          }
        />

        {/* Signup — only accessible when NOT authenticated */}
        <Route path="/signup" element={<AuthRoute><SignupPage /></AuthRoute>} />

        {/* Forgot/Reset password — accessible without auth */}
        <Route path="/forgot-password" element={<AuthRoute><ForgotPasswordPage /></AuthRoute>} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />

        {/* All other routes — require authentication */}
        <Route element={<ProtectedRoute />}>
          <Route element={<Layout />}>
            <Route path="/" element={<MainPage />} />
            <Route path="/project/:id" element={<ProjectPage />} />
            <Route path="/project/:id/task/:taskId" element={<TaskPage />} />
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
