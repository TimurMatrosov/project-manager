import { configureStore, createSlice, PayloadAction } from '@reduxjs/toolkit'
import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react'
import type { Comment, File as ApiFile, Project, Task, User } from '../types'
import { supabase } from '../lib/supabaseClient'

// ─── Auth Slice ─────────────────────────────────────────────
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
    const { data } = await supabase.auth.getSession()
    const token = data.session?.access_token
    if (token && !headers.has('authorization')) {
      headers.set('authorization', `Bearer ${token}`)
    }
    return headers
  },
})

const baseQueryWithReauth: typeof baseQuery = async (args, api, extraOptions) => {
  const result = await baseQuery(args, api, extraOptions)

  if (result.error && 'status' in result.error && result.error.status === 401) {
    await supabase.auth.signOut()
    window.location.href = '/login'
  }

  return result
}

// ─── Response types ────────────────────────────────────────────
interface UserTasksResponse {
  user: User
  tasks: (Task & { project_name: string; project_id: string })[]
}

// ─── Helpers ───────────────────────────────────────────────────
const MAX_TASK_SIZE_BYTES = 100 * 1024 * 1024 // 100MB

function getCurrentTaskSize(task: Task): number {
  if (!task.files) return 0
  return task.files.reduce((sum, f) => sum + (f.fileSize || 0), 0)
}

export { MAX_TASK_SIZE_BYTES, getCurrentTaskSize }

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

    createProject: build.mutation<Project, { name: string; description?: string; deadline?: string }>({
      query: (body) => ({
        url: '/projects',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Project'],
    }),

    updateProject: build.mutation<Project, { id: string; name?: string; description?: string; deadline?: string }>({
      query: ({ id, ...body }) => ({
        url: `/projects/${id}`,
        method: 'PATCH',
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
      { projectId: string; title: string; description?: string; status?: Task['status']; assignee_ids?: string[]; deadline?: string }
    >({
      query: (body) => ({
        url: '/tasks',
        method: 'POST',
        body: {
          project_id: body.projectId,
          title: body.title,
          description: body.description,
          status: body.status || 'To Do',
          assignee_ids: body.assignee_ids ?? [],
          deadline: body.deadline ?? null,
        },
      }),
      invalidatesTags: ['Project'],
    }),

    updateTask: build.mutation<Task, { id: string; data: Partial<Task> & { assignee_ids?: string[] }; projectId?: string }>({
      query: ({ id, data }) => ({
        url: `/tasks/${id}`,
        method: 'PUT',
        body: {
          title: data.title,
          description: data.description,
          status: data.status,
          assignee_ids: data.assignee_ids,
          deadline: data.deadline,
        },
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

    // ── Users ─────────────────────────────────────────────────
    getUsers: build.query<User[], void>({
      query: () => '/users',
      providesTags: ['User'],
    }),

    getUser: build.query<User, string>({
      query: (id) => `/users/${id}`,
      providesTags: (_result, _error, id) => [{ type: 'User' as const, id }],
    }),

    getUserTasks: build.query<UserTasksResponse, string>({
      query: (id) => `/users/${id}/tasks`,
      providesTags: (_result, _error, id) => [{ type: 'User' as const, id }, 'Task'],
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

    // ── Task Files (multipart upload) ─────────────────────────
    uploadTaskFiles: build.mutation<ApiFile[], { taskId: string; files: File[] }>({
      query: ({ taskId, files }) => {
        const formData = new FormData()
        for (const file of files) {
          formData.append('files', file)
        }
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

    deleteTaskFile: build.mutation<{ success: boolean }, { taskId: string; fileId: string }>({
      query: ({ taskId, fileId }) => ({
        url: `/tasks/${taskId}/files/${fileId}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, { taskId }) => [
        { type: 'Task' as const, id: taskId },
      ],
    }),

    // ── Legacy single-file upload (kept for compatibility) ────
    addTaskFile: build.mutation<ApiFile, { taskId: string; file: File }>({
      query: ({ taskId, file }) => {
        const formData = new FormData()
        formData.append('files', file)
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
        formData.append('files', file)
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
  useUpdateProjectMutation,
  useDeleteProjectMutation,
  useGetProjectQuery,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useDeleteTaskMutation,
  useGetTaskQuery,
  useGetUsersQuery,
  useGetUserQuery,
  useGetUserTasksQuery,
  useUpdateProfileMutation,
  useChangePasswordMutation,
  useAddTaskCommentMutation,
  useAddTaskFileMutation,
  useUploadTaskFileMutation,
  useUploadTaskFilesMutation,
  useDeleteTaskFileMutation,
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