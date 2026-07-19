import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import Database from 'better-sqlite3';
import bcrypt from 'bcrypt';
import crypto from 'crypto';
import nodemailer from 'nodemailer';
import multer from 'multer';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { createClient } from '@supabase/supabase-js';
import fs from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 3000;
const FRONTEND_URL = 'http://localhost:5173';

// ─── Supabase Admin Client ────────────────────────────
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables.');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

app.use(cors());
app.use(express.json());

// ─── Database Setup ────────────────────────────────────────
const db = new Database(join(__dirname, 'data.db'));

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    avatar TEXT,
    password_hash TEXT,
    is_verified INTEGER NOT NULL DEFAULT 0,
    verify_token TEXT,
    verify_token_expires TEXT,
    reset_token TEXT,
    reset_token_expires TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    deadline TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'To Do',
    deadline TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id)
  );

  CREATE TABLE IF NOT EXISTS task_assignees (
    task_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    PRIMARY KEY (task_id, user_id),
    FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS comments (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    text TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES tasks(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS files (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL,
    name TEXT NOT NULL,
    url TEXT NOT NULL,
    file_size INTEGER NOT NULL DEFAULT 0,
    uploaded_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES tasks(id)
  );
`);

// Add deadline column if it doesn't exist (for existing databases)
try {
  db.exec('ALTER TABLE projects ADD COLUMN deadline TEXT');
} catch (e) {
  // Column already exists — ignore
}

// Add file_size column if it doesn't exist (for existing databases)
try {
  db.exec('ALTER TABLE files ADD COLUMN file_size INTEGER NOT NULL DEFAULT 0');
} catch (e) {
  // Column already exists — ignore
}

// ─── Nodemailer Test Transport ───────────────────────────────
const testAccount = await nodemailer.createTestAccount();
const transporter = nodemailer.createTransport({
  host: testAccount.smtp.host,
  port: testAccount.smtp.port,
  secure: testAccount.smtp.secure,
  auth: { user: testAccount.user, pass: testAccount.pass },
});

async function sendMail(to, subject, html) {
  const info = await transporter.sendMail({
    from: '"ProjectManager" <noreply@project-manager.local>',
    to, subject, html,
  });
  console.log('[MAIL] Preview URL:', nodemailer.getTestMessageUrl(info));
}

// Seed sample data if empty
if (db.prepare('SELECT COUNT(*) as c FROM users').get().c === 0) {
  const insertUser = db.prepare(
    'INSERT INTO users (id, name, email, avatar, password_hash, is_verified) VALUES (?, ?, ?, ?, ?, 1)'
  );
  const sampleUsers = [
    ['usr_001', 'Timur Matrosov', 'timur@project.com', null, bcrypt.hashSync('password', 10)],
    ['usr_002', 'Anna Ivanova', 'anna@project.com', null, bcrypt.hashSync('password', 10)],
    ['usr_003', 'Dmitry Kozlov', 'dmitry@project.com', null, bcrypt.hashSync('password', 10)],
  ];
  sampleUsers.forEach(u => insertUser.run(...u));

  const insertProject = db.prepare(
    'INSERT INTO projects (id, name, description, deadline) VALUES (?, ?, ?, ?)'
  );
  insertProject.run('prj_001', 'Website Redesign', 'Redesign the company website with modern UI/UX', '2026-08-20');
  insertProject.run('prj_002', 'Mobile App v2', 'Build mobile application version 2.0', null);

  const insertTask = db.prepare(
    'INSERT INTO tasks (id, project_id, title, description, status, deadline) VALUES (?, ?, ?, ?, ?, ?)'
  );
  insertTask.run('tsk_001', 'prj_001', 'Design homepage layout', 'Create Figma mockup for the new homepage', 'In Progress', '2026-08-01');
  insertTask.run('tsk_002', 'prj_001', 'Implement responsive grid', 'Build CSS grid system for all pages', 'To Do', null);
  insertTask.run('tsk_003', 'prj_002', 'Set up project structure', 'Initialize React Native project with navigation', 'Done', '2026-07-10');

  const insertAssignee = db.prepare('INSERT INTO task_assignees (task_id, user_id) VALUES (?, ?)');
  insertAssignee.run('tsk_001', 'usr_001');
  insertAssignee.run('tsk_002', 'usr_002');
  insertAssignee.run('tsk_003', 'usr_003');

  const insertComment = db.prepare(
    'INSERT INTO comments (id, task_id, user_id, text) VALUES (?, ?, ?, ?)'
  );
  insertComment.run('cmt_001', 'tsk_001', 'usr_002', 'Looks great! Can we add more whitespace?');

  const insertFile = db.prepare(
    'INSERT INTO files (id, task_id, name, url, file_size) VALUES (?, ?, ?, ?, ?)'
  );
  insertFile.run('fil_001', 'tsk_001', 'homepage-mockup.png', '/uploads/homepage-mockup.png', 204800);
}

// ─── Helper: resolve assignees for a task ──────────────────
function getAssigneesForTask(taskId) {
  return db.prepare(`
    SELECT u.id, u.name, u.email, u.avatar
    FROM task_assignees ta
    JOIN users u ON u.id = ta.user_id
    WHERE ta.task_id = ?
  `).all(taskId);
}

// ─── Middleware: verify Supabase JWT ─────────────────────────
async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.slice(7);

  try {
    const { data: { user }, error } = await supabase.auth.getUser(token);
    if (error || !user) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    req.user = {
      id: user.id,
      email: user.email,
      name: user.user_metadata?.name || user.email,
    };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
}

// ─── Users ──────────────────────────────────────────────────
app.get('/api/users', authMiddleware, (_req, res) => {
  const users = db.prepare('SELECT id, name, email, avatar FROM users').all();
  res.json(users);
});

app.get('/api/users/me', authMiddleware, (req, res) => {
  let user = db.prepare('SELECT id, name, email, avatar FROM users WHERE id = ?').get(req.user.id);
  if (!user) {
    db.prepare('INSERT INTO users (id, name, email) VALUES (?, ?, ?)').run(
      req.user.id, req.user.name, req.user.email
    );
    user = db.prepare('SELECT id, name, email, avatar FROM users WHERE id = ?').get(req.user.id);
  }
  res.json(user);
});

app.patch('/api/users/me', authMiddleware, (req, res) => {
  const { name, avatar } = req.body
  db.prepare('UPDATE users SET name = COALESCE(?, name), avatar = COALESCE(?, avatar) WHERE id = ?')
    .run(name ?? null, avatar ?? null, req.user.id)
  const updated = db.prepare('SELECT id, name, email, avatar FROM users WHERE id = ?').get(req.user.id)
  res.json(updated)
})

app.patch('/api/users/me/password', authMiddleware, (req, res) => {
  const { oldPassword, newPassword } = req.body
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id)
  if (!user.password_hash || !bcrypt.compareSync(oldPassword, user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect' })
  }
  const newHash = bcrypt.hashSync(newPassword, 10)
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, user.id)
  res.json({ message: 'Password updated successfully' })
})

// ─── Get tasks assigned to a specific user ─────────────────
app.get('/api/users/:id/tasks', authMiddleware, (req, res) => {
  const userId = req.params.id;
  const user = db.prepare('SELECT id, name, email, avatar FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const tasks = db.prepare(`
    SELECT t.*, p.name as project_name, p.id as project_id
    FROM tasks t
    JOIN task_assignees ta ON ta.task_id = t.id
    JOIN projects p ON p.id = t.project_id
    WHERE ta.user_id = ?
    ORDER BY t.created_at DESC
  `).all(userId);

  res.json({ user, tasks });
});

// ─── Projects ───────────────────────────────────────────────
app.get('/api/projects', authMiddleware, (_req, res) => {
  const projects = db.prepare(`
    SELECT p.id, p.name, p.description, p.deadline, p.created_at as createdAt, COUNT(t.id) as task_count
    FROM projects p
    LEFT JOIN tasks t ON t.project_id = p.id
    GROUP BY p.id
  `).all();
  res.json(projects);
});

app.post('/api/projects', authMiddleware, (req, res) => {
  const { name, description, deadline } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name is required' });
  const id = `prj_${Date.now()}`;
  db.prepare('INSERT INTO projects (id, name, description, deadline) VALUES (?, ?, ?, ?)').run(id, name, description || '', deadline || null);
  res.status(201).json({ id, name, description: description || '', deadline: deadline || null, createdAt: new Date().toISOString() });
});

app.patch('/api/projects/:id', authMiddleware, (req, res) => {
  const { name, description, deadline } = req.body;
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  db.prepare('UPDATE projects SET name = COALESCE(?, name), description = COALESCE(?, description), deadline = COALESCE(?, deadline) WHERE id = ?')
    .run(name ?? null, description ?? null, deadline ?? null, req.params.id);
  const updated = db.prepare('SELECT p.id, p.name, p.description, p.deadline, p.created_at as createdAt FROM projects p WHERE p.id = ?').get(req.params.id);
  res.json(updated);
});

app.get('/api/projects/:id', authMiddleware, (req, res) => {
  const project = db.prepare('SELECT p.id, p.name, p.description, p.deadline, p.created_at as createdAt FROM projects p WHERE p.id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const tasks = db.prepare('SELECT * FROM tasks WHERE project_id = ?').all(req.params.id);
  const tasksWithAssignees = tasks.map(t => {
    const assignees = getAssigneesForTask(t.id);
    return { ...t, assignees };
  });

  const taskIds = tasks.map(t => t.id);
  let taskComments = [];
  if (taskIds.length > 0) {
    const placeholders = taskIds.map(() => '?').join(',');
    taskComments = db.prepare(
      `SELECT c.*, u.name as author_name, u.avatar as author_avatar 
       FROM comments c JOIN users u ON c.user_id = u.id 
       WHERE c.task_id IN (${placeholders})`
    ).all(...taskIds);
  }

  let taskFiles = [];
  if (taskIds.length > 0) {
    const placeholders = taskIds.map(() => '?').join(',');
    taskFiles = db.prepare(`SELECT * FROM files WHERE task_id IN (${placeholders})`).all(...taskIds);
  }

  res.json({ ...project, tasks: tasksWithAssignees, comments: taskComments, files: taskFiles });
});

app.delete('/api/projects/:id', authMiddleware, (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const taskIds = db.prepare('SELECT id FROM tasks WHERE project_id = ?').all(req.params.id);

  if (taskIds.length > 0) {
    const placeholders = taskIds.map(() => '?').join(',');
    // Delete files from disk
    const files = db.prepare(`SELECT * FROM files WHERE task_id IN (${placeholders})`).all(...taskIds.map(t => t.id));
    for (const file of files) {
      const filePath = join(__dirname, 'uploads', file.url.replace('/uploads/', ''));
      try { fs.unlinkSync(filePath); } catch (e) { /* file may not exist */ }
    }
    db.prepare(`DELETE FROM comments WHERE task_id IN (${placeholders})`).run(...taskIds.map(t => t.id));
    db.prepare(`DELETE FROM files WHERE task_id IN (${placeholders})`).run(...taskIds.map(t => t.id));
    db.prepare(`DELETE FROM task_assignees WHERE task_id IN (${placeholders})`).run(...taskIds.map(t => t.id));
  }

  db.prepare('DELETE FROM tasks WHERE project_id = ?').run(req.params.id);
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ─── Tasks ──────────────────────────────────────────────────
app.get('/api/tasks', authMiddleware, (_req, res) => {
  const tasks = db.prepare('SELECT * FROM tasks').all();
  res.json(tasks.map(t => ({ ...t, assignees: getAssigneesForTask(t.id) })));
});

app.post('/api/tasks', authMiddleware, (req, res) => {
  const { project_id, title, description, status, assignee_ids, deadline } = req.body;
  if (!project_id || !title) return res.status(400).json({ error: 'project_id and title are required' });

  if (assignee_ids && assignee_ids.length > 5) {
    return res.status(400).json({ error: 'A task can have at most 5 assignees' });
  }

  const id = `tsk_${Date.now()}`;
  db.prepare('INSERT INTO tasks (id, project_id, title, description, status, deadline) VALUES (?, ?, ?, ?, ?, ?)').run(
    id, project_id, title, description || '', status || 'To Do', deadline || null
  );

  if (assignee_ids && assignee_ids.length > 0) {
    const insertAssignee = db.prepare('INSERT INTO task_assignees (task_id, user_id) VALUES (?, ?)');
    for (const userId of assignee_ids) {
      insertAssignee.run(id, userId);
    }
  }

  const created = db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
  res.status(201).json({ ...created, assignees: getAssigneesForTask(id) });
});

app.get('/api/tasks/:id', authMiddleware, (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const assignees = getAssigneesForTask(task.id);
  const project = db.prepare('SELECT name FROM projects WHERE id = ?').get(task.project_id);

  const comments = db.prepare(`
    SELECT c.*, u.name as author_name, u.avatar as author_avatar
    FROM comments c JOIN users u ON c.user_id = u.id
    WHERE c.task_id = ? ORDER BY c.created_at ASC
  `).all(req.params.id);

  const files = db.prepare('SELECT * FROM files WHERE task_id = ?').all(req.params.id);

  res.json({
    id: task.id,
    projectId: task.project_id,
    projectName: project?.name,
    title: task.title,
    description: task.description,
    status: task.status,
    deadline: task.deadline,
    assignees,
    comments: comments.map(c => ({
      id: c.id,
      userId: c.user_id,
      text: c.text,
      createdAt: c.created_at
    })),
    files: files.map(f => ({
      id: f.id,
      name: f.name,
      url: f.url,
      fileSize: f.file_size,
      uploadedAt: f.uploaded_at
    }))
  });
});

app.put('/api/tasks/:id', authMiddleware, (req, res) => {
  const { status, assignee_ids, deadline, title, description } = req.body;
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  if (assignee_ids && assignee_ids.length > 5) {
    return res.status(400).json({ error: 'A task can have at most 5 assignees' });
  }

  db.prepare(
    'UPDATE tasks SET title = COALESCE(?, title), status = COALESCE(?, status), description = COALESCE(?, description), deadline = COALESCE(?, deadline) WHERE id = ?'
  ).run(title, status, description, deadline, req.params.id);

  if (assignee_ids !== undefined) {
    db.prepare('DELETE FROM task_assignees WHERE task_id = ?').run(req.params.id);
    const insertAssignee = db.prepare('INSERT INTO task_assignees (task_id, user_id) VALUES (?, ?)');
    for (const userId of assignee_ids) {
      insertAssignee.run(req.params.id, userId);
    }
  }

  const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  res.json({ ...updated, assignees: getAssigneesForTask(req.params.id) });
});

app.delete('/api/tasks/:id', authMiddleware, (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  // Delete files from disk
  const files = db.prepare('SELECT * FROM files WHERE task_id = ?').all(req.params.id);
  for (const file of files) {
    const filePath = join(__dirname, 'uploads', file.url.replace('/uploads/', ''));
    try { fs.unlinkSync(filePath); } catch (e) { /* file may not exist */ }
  }

  db.prepare('DELETE FROM task_assignees WHERE task_id = ?').run(req.params.id);
  db.prepare('DELETE FROM comments WHERE task_id = ?').run(req.params.id);
  db.prepare('DELETE FROM files WHERE task_id = ?').run(req.params.id);
  db.prepare('DELETE FROM tasks WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ─── Comments ───────────────────────────────────────────────
app.post('/api/tasks/:taskId/comments', authMiddleware, (req, res) => {
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'Comment text is required' });
  const id = `cmt_${Date.now()}`;
  db.prepare('INSERT INTO comments (id, task_id, user_id, text) VALUES (?, ?, ?, ?)').run(id, req.params.taskId, req.user.id, text);
  res.status(201).json({ id, task_id: req.params.taskId, user_id: req.user.id, text, created_at: new Date().toISOString() });
});

// ─── Multer Setup for File Uploads ───────────────────────────
const MAX_TASK_SIZE = 100 * 1024 * 1024; // 100MB total per task

const upload = multer({
  storage: multer.diskStorage({
    destination: join(__dirname, 'uploads'),
    filename: (_req, file, cb) => {
      const ext = file.originalname.split('.').pop()
      cb(null, `${Date.now()}-${crypto.randomUUID()}.${ext}`)
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024 }
})

// ─── Upload files (supports multiple) ────────────────────────
app.post('/api/tasks/:taskId/files', authMiddleware, upload.array('files', 20), (req, res) => {
  if (!req.files || req.files.length === 0) return res.status(400).json({ error: 'No files uploaded' })

  const files = req.files
  const taskId = req.params.taskId

  // Check task exists
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(taskId)
  if (!task) return res.status(404).json({ error: 'Task not found' })

  // Calculate current total size for this task
  const currentTotal = db.prepare('SELECT COALESCE(SUM(file_size), 0) as total FROM files WHERE task_id = ?').get(taskId).total

  // Calculate new uploads total size
  const newTotal = files.reduce((sum, f) => sum + f.size, 0)

  if (currentTotal + newTotal > MAX_TASK_SIZE) {
    // Delete the uploaded files from disk since we're rejecting
    for (const file of files) {
      try { fs.unlinkSync(file.path); } catch (e) { /* ignore */ }
    }
    const maxMB = MAX_TASK_SIZE / 1024 / 1024
    const currentMB = Math.round((currentTotal / 1024 / 1024) * 10) / 10
    return res.status(400).json({
      error: `Upload would exceed ${maxMB}MB total per task. Current usage: ${currentMB}MB. Please remove some files first.`
    })
  }

  const inserted = []
  const insertFile = db.prepare('INSERT INTO files (id, task_id, name, url, file_size) VALUES (?, ?, ?, ?, ?)')

  for (const file of files) {
    const id = `fil_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`
    const url = `/uploads/${file.filename}`
    insertFile.run(id, taskId, file.originalname, url, file.size)
    inserted.push({ id, task_id: taskId, name: file.originalname, url, file_size: file.size, uploaded_at: new Date().toISOString() })
  }

  res.status(201).json(inserted)
})

// ─── Delete a single file ────────────────────────────────────
app.delete('/api/tasks/:taskId/files/:fileId', authMiddleware, (req, res) => {
  const file = db.prepare('SELECT * FROM files WHERE id = ? AND task_id = ?').get(req.params.fileId, req.params.taskId)
  if (!file) return res.status(404).json({ error: 'File not found' })

  // Delete from disk
  const filePath = join(__dirname, 'uploads', file.url.replace('/uploads/', ''))
  try { fs.unlinkSync(filePath); } catch (e) { /* file may not exist */ }

  db.prepare('DELETE FROM files WHERE id = ?').run(req.params.fileId)
  res.json({ success: true })
})

app.use('/uploads', express.static(join(__dirname, 'uploads')))

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log("Backend server running at http://localhost:3000/api");
});