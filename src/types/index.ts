// ─── Project ───────────────────────────────────────────────
export interface Project {
  id: string
  name: string
  description: string
  deadline?: string
  createdAt: string
  task_count: number
  tasks: Task[]
}

// ─── Task ──────────────────────────────────────────────────
export type TaskStatus = 'To Do' | 'In Progress' | 'Done'

export interface Task {
  id: string
  projectId: string
  title: string
  description: string
  status: TaskStatus
  assignees: User[]
  deadline?: string
  files: File[]
  comments: Comment[]
}

// ─── User ──────────────────────────────────────────────────
export interface User {
  id: string
  name: string
  email: string
  avatar?: string
  isVerified?: boolean
  tasks?: Task[]
}

// ─── Comment & File (nested in Task) ───────────────────────
export interface Comment {
  id: string
  userId: string
  text: string
  createdAt: string
}

export interface File {
  id: string
  name: string
  url: string
  fileSize?: number
  uploadedAt: string
}

// ─── API Response Helpers ──────────────────────────────────
export interface PaginatedResponse<T> {
  data: T[]
  pagination: {
    page: number
    limit: number
    total: number
  }
}