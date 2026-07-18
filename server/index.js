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

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = 3000;
const FRONTEND_URL = 'http://localhost:5173';

// ─── Supabase Admin Client (for JWT verification) ────────────
// Uses the service_role key (NOT the anon key) because this server
// needs to call supabase.auth.getUser(token) to verify JWTs sent
// by the frontend. The anon key would also work for getUser(), but
// the service_role key is the standard choice for server-side
// verification — it is not affected by RLS policies and will
// continue to work even if anon permissions are restricted.
// IMPORTANT: Never expose the service_role key to the client.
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
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    status TEXT NOT NULL DEFAULT 'To Do',
    assignee_id TEXT,
    deadline TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id),
    FOREIGN KEY (assignee_id) REFERENCES users(id)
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
    uploaded_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (task_id) REFERENCES tasks(id)
  );
`);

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
    'INSERT INTO projects (id, name, description) VALUES (?, ?, ?)'
  );
  insertProject.run('prj_001', 'Website Redesign', 'Redesign the company website with modern UI/UX');
  insertProject.run('prj_002', 'Mobile App v2', 'Build mobile application version 2.0');

  const insertTask = db.prepare(
    'INSERT INTO tasks (id, project_id, title, description, status, assignee_id, deadline) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  insertTask.run('tsk_001', 'prj_001', 'Design homepage layout', 'Create Figma mockup for the new homepage', 'In Progress', 'usr_001', '2026-08-01');
  insertTask.run('tsk_002', 'prj_001', 'Implement responsive grid', 'Build CSS grid system for all pages', 'To Do', 'usr_002', null);
  insertTask.run('tsk_003', 'prj_002', 'Set up project structure', 'Initialize React Native project with navigation', 'Done', 'usr_003', '2026-07-10');

  const insertComment = db.prepare(
    'INSERT INTO comments (id, task_id, user_id, text) VALUES (?, ?, ?, ?)'
  );
  insertComment.run('cmt_001', 'tsk_001', 'usr_002', 'Looks great! Can we add more whitespace?');

  const insertFile = db.prepare(
    'INSERT INTO files (id, task_id, name, url) VALUES (?, ?, ?, ?)'
  );
  insertFile.run('fil_001', 'tsk_001', 'homepage-mockup.png', '/uploads/homepage-mockup.png');
}

// ─── Helper: join with users (for assignee data) ──────────
function getTaskWithAssignee(row) {
  if (!row.assignee_id) return row;
  const user = db.prepare('SELECT id, name, email, avatar FROM users WHERE id = ?').get(row.assignee_id);
  return { ...row, assignee: user || null };
}

// ─── Middleware: verify Supabase JWT ─────────────────────────
async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const token = authHeader.slice(7); // Remove "Bearer " prefix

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
  // Look up the user in our local DB by Supabase user ID
  let user = db.prepare('SELECT id, name, email, avatar FROM users WHERE id = ?').get(req.user.id);
  if (!user) {
    // If the user doesn't exist in our local DB yet, create them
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

// ─── Projects ───────────────────────────────────────────────
app.get('/api/projects', authMiddleware, (_req, res) => {
  const projects = db.prepare('SELECT * FROM projects').all();
  res.json(projects);
});

app.post('/api/projects', authMiddleware, (req, res) => {
  const { name, description } = req.body;
  if (!name) return res.status(400).json({ error: 'Project name is required' });
  const id = `prj_${Date.now()}`;
  db.prepare('INSERT INTO projects (id, name, description) VALUES (?, ?, ?)').run(id, name, description || '');
  res.status(201).json({ id, name, description: description || '' });
});

app.get('/api/projects/:id', authMiddleware, (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });

  const tasks = db.prepare('SELECT * FROM tasks WHERE project_id = ?').all(req.params.id);
  const taskWithAssignee = tasks.map(t => getTaskWithAssignee(t));

  // Collect comments and files for all tasks in this project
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

  res.json({ ...project, tasks: taskWithAssignee, comments: taskComments, files: taskFiles });
});

app.delete('/api/projects/:id', authMiddleware, (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  
  // Get task IDs first
  const taskIds = db.prepare('SELECT id FROM tasks WHERE project_id = ?').all(req.params.id);
  
  // Delete comments and files for all tasks in this project
  if (taskIds.length > 0) {
    const placeholders = taskIds.map(() => '?').join(',');
    db.prepare(`DELETE FROM comments WHERE task_id IN (${placeholders})`).run(...taskIds.map(t => t.id));
    db.prepare(`DELETE FROM files WHERE task_id IN (${placeholders})`).run(...taskIds.map(t => t.id));
  }
  
  // Delete all tasks in this project
  db.prepare('DELETE FROM tasks WHERE project_id = ?').run(req.params.id);
  
  // Delete the project
  db.prepare('DELETE FROM projects WHERE id = ?').run(req.params.id);
  res.json({ success: true });
});

// ─── Tasks ──────────────────────────────────────────────────
app.get('/api/tasks', authMiddleware, (_req, res) => {
  const tasks = db.prepare('SELECT * FROM tasks').all();
  res.json(tasks.map(t => getTaskWithAssignee(t)));
});

app.post('/api/tasks', authMiddleware, (req, res) => {
  const { project_id, title, description, status, assignee_id, deadline } = req.body;
  if (!project_id || !title) return res.status(400).json({ error: 'project_id and title are required' });
  const id = `tsk_${Date.now()}`;
  db.prepare('INSERT INTO tasks (id, project_id, title, description, status, assignee_id, deadline) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    id, project_id, title, description || '', status || 'To Do', assignee_id || null, deadline || null
  );
  res.status(201).json({ id, project_id, title, description, status: status || 'To Do', assignee_id, deadline });
});

app.get('/api/tasks/:id', authMiddleware, (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });

  const assignee = task.assignee_id 
    ? db.prepare('SELECT id, name, email, avatar FROM users WHERE id = ?').get(task.assignee_id)
    : null;

  const comments = db.prepare(`
    SELECT c.*, u.name as author_name, u.avatar as author_avatar
    FROM comments c JOIN users u ON c.user_id = u.id
    WHERE c.task_id = ? ORDER BY c.created_at ASC
  `).all(req.params.id);

  const files = db.prepare('SELECT * FROM files WHERE task_id = ?').all(req.params.id);

  res.json({
    id: task.id,
    projectId: task.project_id,
    title: task.title,
    description: task.description,
    status: task.status,
    deadline: task.deadline,
    assignee: assignee ? { id: assignee.id, name: assignee.name, email: assignee.email, avatar: assignee.avatar } : null,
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
      uploadedAt: f.uploaded_at
    }))
  });
});

app.put('/api/tasks/:id', authMiddleware, (req, res) => {
  const { status, assignee_id, deadline, title } = req.body;
  db.prepare(
    'UPDATE tasks SET title = COALESCE(?, title), status = COALESCE(?, status), assignee_id = COALESCE(?, assignee_id), deadline = COALESCE(?, deadline) WHERE id = ?'
  ).run(title, status, assignee_id, deadline, req.params.id);
  const updated = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  res.json(getTaskWithAssignee(updated));
});

app.delete('/api/tasks/:id', authMiddleware, (req, res) => {
  const task = db.prepare('SELECT * FROM tasks WHERE id = ?').get(req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  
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
const upload = multer({
  storage: multer.diskStorage({
    destination: join(__dirname, 'uploads'),
    filename: (_req, file, cb) => {
      const ext = file.originalname.split('.').pop()
      cb(null, `${Date.now()}-${crypto.randomUUID()}.${ext}`)
    }
  }),
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB limit
})

// ─── Task Files ────────────────────────────────────────────
app.post('/api/tasks/:taskId/files', authMiddleware, upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded' })
  
  const id = `fil_${Date.now()}`
  const url = `/uploads/${req.file.filename}`
  db.prepare('INSERT INTO files (id, task_id, name, url) VALUES (?, ?, ?, ?)').run(id, req.params.taskId, req.file.originalname, url)
  res.status(201).json({ id, task_id: req.params.taskId, name: req.file.originalname, url, uploaded_at: new Date().toISOString() })
})

// ─── Static file serving for uploads ─────────────────────────
app.use('/uploads', express.static(join(__dirname, 'uploads')))

// ─── Health check ───────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.listen(PORT, () => {
  console.log(`Backend server running at http://localhost:${PORT}/api`);
});