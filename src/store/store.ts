import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit'
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { Comment, File as ApiFile, Project, Task, User } from '../types'
import { supabase } from '../lib/supabaseClient'

// ─── Auth Slice (Supabase-based) ─────────────────────────────
interface AuthState {
  session: {
    access_token: string
    user: {
      id: string
      email: string
      user_metadata: { name?: string; avatar?: string }
    } | null
  } | null
}

const initialState: AuthState = {
  session: null,
}

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setSession: (state, action: PayloadAction<AuthState['session']>) => {
      state.session = action.payload
    },
    clearSession: (state) => {
      state.session = null
    },
  },
})

export const { setSession, clearSession } = authSlice.actions

// ─── API with Auth Hook ──────────────────────────────────────
const baseQuery = fetchBaseQuery({
  baseUrl: '/api',
  prepareHeaders: async (headers) => {
    // Get the current Supabase access token
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (token && !headers.has('authorization')) {
      headers.set('authorization', `Bearer ${token}`)
    }
    return headers
  },
})

/**
 * Wraps the base query with automatic 401 handling.
 *
 * When any API call returns a 401 response, we sign out from Supabase
 * (which triggers onAuthStateChange → clearSession in Redux) and
 * redirect to /login.
 */
const baseQueryWithReauth: typeof baseQuery = async (args, api, extraOptions) => {
  const result = await baseQuery(args, api, extraOptions)

  if (result.error && 'status' in result.error && result.error.status === 401) {
    // Sign out from Supabase — onAuthStateChange will dispatch clearSession
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  return result
}

// ─── Project API ─────────────────────────────────────────────
export const projectApi = createApi({
  reducerPath: 'projectApi',
  baseQuery: baseQueryWithReauth,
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

    // ── Users (for assignee list) ─────────────────────────────
    getUsers: build.query<User[], void>({
      query: () => '/users',
      providesTags: ['User'],
    }),

    getUser: build.query<User, string>({
      query: (id) => `/users/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'User' as const, id }],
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
  useGetUsersQuery,
  useGetUserQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useAddTaskCommentMutation,
  useAddTaskFileMutation,
  useUploadTaskFileMutation,
} = projectApi

// ─── Store Configurator ──────────────────────────────────────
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