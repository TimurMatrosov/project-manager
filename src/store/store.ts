import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit'
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { Comment, File as ApiFile, Project, Task, User } from '../types'

// ─── Auth Slice ──────────────────────────────────────────────
interface AuthState {
  token: string | null
  user: { id: string; name: string; email: string } | null
}

const authSlice = createSlice({
  name: 'auth',
  initialState: ((): AuthState => {
    try {
      const stored = localStorage.getItem('token')
      return { token: stored, user: null }
    } catch {
      return { token: null, user: null }
    }
  })(),
  reducers: {
    setAuth: (state, action: PayloadAction<{ token: string; user: AuthState['user'] }>) => {
      state.token = action.payload.token
      state.user = action.payload.user
      localStorage.setItem('token', action.payload.token)
    },
    logout: (state) => {
      state.token = null
      state.user = null
      localStorage.removeItem('token')
    },
  },
})

export const { setAuth, logout } = authSlice.actions

// ─── API with Auth Hook ──────────────────────────────────────
const baseQuery = fetchBaseQuery({
  baseUrl: '/api',
  prepareHeaders: (headers) => {
    const rawToken = localStorage.getItem('token')
    if (rawToken && !headers.has('authorization')) {
      const token = rawToken.startsWith('Bearer ') ? rawToken : `Bearer ${rawToken}`
      headers.set('authorization', token)
    }
    return headers
  },
})

// ─── Project API ─────────────────────────────────────────────
export const projectApi = createApi({
  reducerPath: 'projectApi',
  baseQuery,
  tagTypes: ['Project', 'Task', 'User'],
  endpoints: (build) => ({
    // ── Projects ──────────────────────────────────────────────
    getProjects: build.query<Project[], void>({
      query: () => '/projects',
      providesTags: ['Project'],
    }),

    createProject: build.mutation<Project, { name: string; description?: string }>({
      query: (body) => ({
        url: '/projects',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Project'],
    }),

    deleteProject: build.mutation<{ success: boolean }, string>({
      query: (id) => ({
        url: `/projects/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Project'],
    }),

    getProject: build.query<
      Project & { tasks: Task[]; comments: Comment[]; files: ApiFile[] },
      string
    >({
      query: (id) => `/projects/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Project' as const, id }],
    }),

    // ── Tasks ─────────────────────────────────────────────────
    // NOTE: Tasks are loaded via getProject (nested `tasks` array).
    // Backend does NOT have a separate /projects/:id/tasks endpoint.
    createTask: build.mutation<
      Task,
      { projectId: string; title: string; description?: string; status?: Task['status']; assigneeId?: string; deadline?: string }
    >({
      query: (body) => ({
        url: '/tasks',
        method: 'POST',
        body: {
          project_id: body.projectId,
          title: body.title,
          description: body.description,
          status: body.status || 'To Do',
          assignee_id: body.assigneeId ?? null,
          deadline: body.deadline ?? null,
        },
      }),
      invalidatesTags: ['Project'],
    }),

    updateTask: build.mutation<Task, { id: string; data: Partial<Task>; projectId?: string }>({
      query: ({ id, data }) => ({
        url: `/tasks/${id}`,
        method: 'PUT',
        body: data,
      }),
      invalidatesTags: (_result, _error, { id, projectId }) => [
        { type: 'Task' as const, id },
        ...(projectId ? [{ type: 'Project' as const, id: projectId }] : []),
      ],
    }),

    deleteTask: build.mutation<{ success: boolean }, string>({
      query: (id) => ({
        url: `/tasks/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: ['Project', 'Task'],
    }),

    getTask: build.query<Task, string>({
      query: (id) => `/tasks/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'Task' as const, id }],
    }),

    // ── Auth ──────────────────────────────────────────────────
    login: build.mutation<
      { user: User; token: string },
      { email: string; password: string }
    >({
      query: (body) => ({
        url: '/auth/login',
        method: 'POST',
        body,
      }),
    }),

    registerUser: build.mutation<{ user: User; token: string }, { name: string; email: string; password: string }>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
    }),

    verifyEmail: build.mutation<{ message: string }, { token: string }>({
      query: (body) => ({ url: '/auth/verify-email', method: 'POST', body }),
    }),

    forgotPassword: build.mutation<{ message: string }, { email: string }>({
      query: (body) => ({ url: '/auth/forgot-password', method: 'POST', body }),
    }),

    resetPassword: build.mutation<{ message: string }, { token: string; newPassword: string }>({
      query: (body) => ({ url: '/auth/reset-password', method: 'POST', body }),
    }),

    // ── Users ─────────────────────────────────────────────────
    getUsers: build.query<User[], void>({
      query: () => '/users',
      providesTags: ['User'],
    }),

    getUser: build.query<User, string>({
      query: (id) => `/users/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'User' as const, id }],
    }),

    getMe: build.query<User, void>({
      query: () => '/users/me',
      providesTags: ['User'],
    }),

    updateProfile: build.mutation<User, { name?: string; avatar?: string }>({
      query: (body) => ({ url: '/users/me', method: 'PATCH', body }),
      invalidatesTags: ['User'],
    }),

    changePassword: build.mutation<{ message: string }, { oldPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/users/me/password', method: 'PATCH', body }),
    }),

    // ── Task Comments ─────────────────────────────────────────
    addTaskComment: build.mutation<Comment, { taskId: string; text: string }>({
      query: ({ taskId, text }) => ({
        url: `/tasks/${taskId}/comments`,
        method: 'POST',
        body: { text },
      }),
      invalidatesTags: (_result, _error, { taskId }) => [
        { type: 'Task' as const, id: taskId },
      ],
    }),

    // ── Task Files (multipart) ────────────────────────────────
    addTaskFile: build.mutation<ApiFile, { taskId: string; file: File }>({
      query: ({ taskId, file }) => {
        const formData = new FormData()
        formData.append('file', file)
        return {
          url: `/tasks/${taskId}/files`,
          method: 'POST',
          body: formData,
        }
      },
      invalidatesTags: (_result, _error, { taskId }) => [
        { type: 'Task' as const, id: taskId },
      ],
    }),

    uploadTaskFile: build.mutation<ApiFile, { taskId: string; file: File }>({
      query: ({ taskId, file }) => {
        const formData = new FormData()
        formData.append('file', file)
        return {
          url: `/tasks/${taskId}/files`,
          method: 'POST',
          body: formData,
        }
      },
      invalidatesTags: (_result, _error, { taskId }) => [
        { type: 'Task' as const, id: taskId },
      ],
    }),
  }),
})

export const {
  useGetProjectsQuery,
  useCreateProjectMutation,
  useDeleteProjectMutation,
  useGetProjectQuery,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useDeleteTaskMutation,
  useGetTaskQuery,
  useLoginMutation,
  useRegisterUserMutation,
  useVerifyEmailMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useGetUsersQuery,
  useGetUserQuery,
  useGetMeQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useAddTaskCommentMutation,
  useAddTaskFileMutation,
  useUploadTaskFileMutation,
} = projectApi

// ─── Store Configurator (hook that attaches auth to RTK Query) ─
import { TypedUseSelectorHook, useDispatch as useRD, useSelector as useRS } from 'react-redux'

interface AppState {
  auth: AuthState
  [projectApi.reducerPath]: ReturnType<typeof projectApi.reducer>
}

export const store = configureStore({
  reducer: {
    auth: authSlice.reducer,
    [projectApi.reducerPath]: projectApi.reducer,
  },
  middleware: (getDefault) => getDefault().concat(projectApi.middleware),
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch

export const useDispatch = () => useRD<AppDispatch>()
export const useSelector: TypedUseSelectorHook<AppState> = useRS
