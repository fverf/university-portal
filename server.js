import 'dotenv/config';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import pg from 'pg';
import path from 'path';
import { fileURLToPath } from 'url';

const { Pool } = pg;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json());

const PORT = 3000;
const SECRET_KEY = process.env.JWT_SECRET || 'super-secret-key-change-in-production';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://neondb_owner:npg_2eiDKZXg1bOr@ep-morning-pine-amlun1sv-pooler.c-5.us-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require'
});

let dbConnected = false;

const initDB = async () => {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        first_name VARCHAR(255) NOT NULL,
        last_name VARCHAR(255) NOT NULL,
        group_name VARCHAR(255),
        role VARCHAR(50) DEFAULT 'student'
      );
      CREATE TABLE IF NOT EXISTS groups (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        direction VARCHAR(255) NOT NULL,
        professor_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        max_students INTEGER DEFAULT 30
      );
      CREATE TABLE IF NOT EXISTS group_members (
        group_id INTEGER REFERENCES groups(id) ON DELETE CASCADE,
        user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
        PRIMARY KEY (group_id, user_id),
        joined_at TIMESTAMP DEFAULT NOW()
      );
      CREATE TABLE IF NOT EXISTS forms (
        user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        p1 VARCHAR(255),
        p2 VARCHAR(255),
        p3 VARCHAR(255),
        p4 VARCHAR(255),
        has_debt BOOLEAN DEFAULT false
      );
    `);
    
    // Add columns for existing databases
    await pool.query(`ALTER TABLE groups ADD COLUMN IF NOT EXISTS max_students INTEGER DEFAULT 30`);
    await pool.query(`ALTER TABLE group_members ADD COLUMN IF NOT EXISTS joined_at TIMESTAMP DEFAULT NOW()`);
    
    // Check if admin exists, if not create default admin
    const { rows: adminRows } = await pool.query("SELECT * FROM users WHERE email = 'admin@admin.admin'");
    if (adminRows.length === 0) {
      const hash = bcrypt.hashSync('admin123', 10);
      await pool.query(
        "INSERT INTO users (email, password, first_name, last_name, group_name, role) VALUES ($1, $2, $3, $4, $5, $6)",
        ['admin@admin.admin', hash, 'Главный', 'Админ', '', 'admin']
      );
    }

    // Check if professor exists, if not create default professor
    const { rows: profRows } = await pool.query("SELECT * FROM users WHERE email = 'prof@prof.prof'");
    if (profRows.length === 0) {
      const hash = bcrypt.hashSync('prof123', 10);
      await pool.query(
        "INSERT INTO users (email, password, first_name, last_name, group_name, role) VALUES ($1, $2, $3, $4, $5, $6)",
        ['prof@prof.prof', hash, 'Иван', 'Иванов', '', 'professor']
      );
    }

    // Check if student exists, if not create default student
    const { rows: studentRows } = await pool.query("SELECT * FROM users WHERE email = 'student@student.student'");
    if (studentRows.length === 0) {
      const hash = bcrypt.hashSync('student123', 10);
      await pool.query(
        "INSERT INTO users (email, password, first_name, last_name, group_name, role) VALUES ($1, $2, $3, $4, $5, $6)",
        ['student@student.student', hash, 'Студент', 'Студентов', 'ИВТ-1', 'student']
      );
    }
    
    dbConnected = true;
    console.log('PostgreSQL connected and initialized.');
  } catch (err) {
    console.error('PostgreSQL connection failed. Please check DATABASE_URL.', err.message);
  }
};

initDB();

const asyncHandler = fn => (req, res, next) => {
  if (!dbConnected) {
    return res.status(500).json({ error: 'База данных PostgreSQL не подключена. Укажите DATABASE_URL в .env' });
  }
  Promise.resolve(fn(req, res, next)).catch(next);
};

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  if (!token) return res.sendStatus(401);
  jwt.verify(token, SECRET_KEY, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
};

// --- ROUTES ---
app.post('/api/register', asyncHandler(async (req, res) => {
  const { email, password, firstName, lastName, groupName } = req.body;
  const hash = bcrypt.hashSync(password, 10);
  try {
    await pool.query(
      'INSERT INTO users (email, password, first_name, last_name, group_name, role) VALUES ($1, $2, $3, $4, $5, $6)',
      [email, hash, firstName, lastName, groupName || '', 'student']
    );
    res.json({ success: true });
  } catch (err) {
    if (err.code === '23505') return res.status(400).json({ error: 'Пользователь с таким email уже существует' });
    throw err;
  }
}));

app.post('/api/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  if (!user || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Неверный email или пароль' });
  }
  const token = jwt.sign({ id: user.id, role: user.role, email: user.email }, SECRET_KEY);
  res.json({ token, user: { id: user.id, email: user.email, role: user.role, firstName: user.first_name, lastName: user.last_name } });
}));

app.get('/api/me', authenticateToken, asyncHandler(async (req, res) => {
  const { rows } = await pool.query('SELECT id, email, role, first_name as "firstName", last_name as "lastName", group_name as "groupName" FROM users WHERE id = $1', [req.user.id]);
  if (!rows.length) return res.sendStatus(404);
  res.json(rows[0]);
}));

app.get('/api/admin/users', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') return res.sendStatus(403);
  const { rows } = await pool.query('SELECT id, email, role, first_name as "firstName", last_name as "lastName", group_name as "groupName" FROM users ORDER BY id DESC');
  res.json(rows);
}));

app.put('/api/admin/users/:id/role', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') return res.sendStatus(403);
  await pool.query('UPDATE users SET role = $1 WHERE id = $2', [req.body.role, req.params.id]);
  res.json({ success: true });
}));

app.delete('/api/admin/users/:id', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'admin') return res.sendStatus(403);
  await pool.query('DELETE FROM users WHERE id = $1', [req.params.id]);
  res.json({ success: true });
}));

app.post('/api/student/form', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') return res.sendStatus(403);
  const { p1, p2, p3, p4, hasDebt } = req.body;
  await pool.query(
    'INSERT INTO forms (user_id, p1, p2, p3, p4, has_debt) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (user_id) DO UPDATE SET p1 = EXCLUDED.p1, p2 = EXCLUDED.p2, p3 = EXCLUDED.p3, p4 = EXCLUDED.p4, has_debt = EXCLUDED.has_debt',
    [req.user.id, p1, p2, p3, p4, hasDebt]
  );
  res.json({ success: true });
}));

app.get('/api/student/form', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') return res.sendStatus(403);
  const { rows } = await pool.query('SELECT p1, p2, p3, p4, has_debt as "hasDebt" FROM forms WHERE user_id = $1', [req.user.id]);
  res.json(rows[0] || null);
}));

app.get('/api/student/status', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') return res.sendStatus(403);
  const { rows } = await pool.query(`
    SELECT g.name as "groupName", g.direction, p.first_name as "profFirstName", p.last_name as "profLastName"
    FROM group_members gm
    JOIN groups g ON gm.group_id = g.id
    JOIN users p ON g.professor_id = p.id
    WHERE gm.user_id = $1
  `, [req.user.id]);
  res.json(rows);
}));

app.get('/api/professor/students', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'professor') return res.sendStatus(403);
  const { direction, debtStatus } = req.query;
  let query = `
    SELECT u.id, u.first_name as "firstName", u.last_name as "lastName", u.group_name as "groupName",
           f.p1, f.p2, f.p3, f.p4, f.has_debt as "hasDebt",
           STRING_AGG(g.name, ', ') as "assignedGroup"
    FROM users u
    JOIN forms f ON u.id = f.user_id
    LEFT JOIN group_members gm ON u.id = gm.user_id
    LEFT JOIN groups g ON gm.group_id = g.id
    WHERE u.role = 'student'
  `;
  const params = [];
  let paramIdx = 1;
  if (direction) {
    query += ` AND (f.p1 = $${paramIdx} OR f.p2 = $${paramIdx} OR f.p3 = $${paramIdx} OR f.p4 = $${paramIdx})`;
    params.push(direction);
    paramIdx++;
  }
  if (debtStatus === 'debt') {
    query += ` AND f.has_debt = true`;
  } else if (debtStatus === 'no_debt') {
    query += ` AND f.has_debt = false`;
  }

  query += ` GROUP BY u.id, f.p1, f.p2, f.p3, f.p4, f.has_debt`;

  if (direction) {
    query += ` ORDER BY f.has_debt ASC,
                 CASE
                    WHEN f.p1 = $${paramIdx - 1} THEN 1
                    WHEN f.p2 = $${paramIdx - 1} THEN 2
                    WHEN f.p3 = $${paramIdx - 1} THEN 3
                    WHEN f.p4 = $${paramIdx - 1} THEN 4
                    ELSE 5
                 END ASC,
                 u.last_name ASC`;
  } else {
    query += ` ORDER BY f.has_debt ASC, u.last_name ASC`;
  }

  const { rows } = await pool.query(query, params);
  res.json(rows);
}));

app.get('/api/professor/groups', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'professor') return res.sendStatus(403);
  const { rows } = await pool.query(`
    SELECT g.id, g.name, g.direction, g.professor_id as "professorId",
           p.first_name as "profFirstName", p.last_name as "profLastName",
           (SELECT COUNT(*) FROM group_members WHERE group_id = g.id)::int as "memberCount"
    FROM groups g
    JOIN users p ON g.professor_id = p.id
  `);
  res.json(rows);
}));

app.get('/api/professor/groups/:id/members', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'professor') return res.sendStatus(403);
  const { rows } = await pool.query(`
    SELECT u.id, u.first_name as "firstName", u.last_name as "lastName", u.group_name as "groupName", gm.joined_at
    FROM group_members gm
    JOIN users u ON gm.user_id = u.id
    WHERE gm.group_id = $1
  `, [req.params.id]);
  res.json(rows);
}));

app.post('/api/professor/groups', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'professor') return res.sendStatus(403);
  const { name, direction, studentIds } = req.body;
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      'INSERT INTO groups (name, direction, professor_id) VALUES ($1, $2, $3) RETURNING id',
      [name, direction, req.user.id]
    );
    const groupId = rows[0].id;
    if (studentIds && studentIds.length > 0) {
      for (const studentId of studentIds) {
        await client.query('INSERT INTO group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [groupId, studentId]);
      }
    }
    await client.query('COMMIT');
    res.json({ success: true });
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}));

app.delete('/api/professor/groups/:id', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'professor') return res.sendStatus(403);
  await pool.query('DELETE FROM groups WHERE id = $1 AND professor_id = $2', [req.params.id, req.user.id]);
  res.json({ success: true });
}));

app.post('/api/professor/groups/:id/assign', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'professor') return res.sendStatus(403);
  
  // Check access to group
  const { rows: groupRows } = await pool.query(
    'SELECT id, max_students FROM groups WHERE id = $1 AND professor_id = $2', 
    [req.params.id, req.user.id]
  );
  if (groupRows.length === 0) return res.status(403).json({ error: 'Нет доступа к этой группе' });
  
  // Check group capacity
  const { rows: memberRows } = await pool.query(
    'SELECT COUNT(*) FROM group_members WHERE group_id = $1', 
    [req.params.id]
  );
  const currentCount = parseInt(memberRows[0].count);
  const maxStudents = groupRows[0].max_students || 30;
  
  if (currentCount >= maxStudents) {
    return res.status(400).json({ error: `Группа заполнена (${currentCount}/${maxStudents})` });
  }
  
  await pool.query(
    'INSERT INTO group_members (group_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', 
    [req.params.id, req.body.userId]
  );
  res.json({ success: true });
}));

app.post('/api/professor/groups/:id/unassign', authenticateToken, asyncHandler(async (req, res) => {
if (req.user.role !== 'professor') return res.sendStatus(403);
const { rows } = await pool.query('SELECT id FROM groups WHERE id = $1 AND professor_id = $2', [req.params.id, req.user.id]);
if (rows.length === 0) return res.status(403).json({ error: 'Нет доступа к этой группе' });

await pool.query('DELETE FROM group_members WHERE group_id = $1 AND user_id = $2', [req.params.id, req.body.userId]);
res.json({ success: true });
}));

// Student change direction endpoint
app.post('/api/student/change-direction', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') return res.sendStatus(403);
  
  const { newDirection } = req.body;
  
  if (!newDirection) {
    return res.status(400).json({ error: 'Направление не указано' });
  }
  
  // Check student's debt status
  const { rows: formRows } = await pool.query(
    'SELECT has_debt FROM forms WHERE user_id = $1',
    [req.user.id]
  );
  
  if (formRows[0]?.has_debt) {
    return res.status(400).json({ 
      error: 'Нельзя сменить направление при наличии академических задолженностей' 
    });
  }
  
  // Find group with the requested direction
  const { rows: groupRows } = await pool.query(`
    SELECT g.id, g.name, g.direction, g.max_students,
           (SELECT COUNT(*) FROM group_members WHERE group_id = g.id)::int as member_count
    FROM groups g
    WHERE g.direction = $1
    ORDER BY member_count ASC
    LIMIT 1
  `, [newDirection]);
  
  if (groupRows.length === 0) {
    return res.status(404).json({ 
      error: `Группы с направлением "${newDirection}" не существует` 
    });
  }
  
  const group = groupRows[0];
  
  // Check if there's space in the group
  const maxStudents = group.max_students || 30;
  if (group.member_count >= maxStudents) {
    return res.status(400).json({ 
      error: `В группе "${group.name}" нет свободных мест (${group.member_count}/${maxStudents})` 
    });
  }
  
  // Check if student is already in this group
  const { rows: existingRows } = await pool.query(
    'SELECT 1 FROM group_members WHERE group_id = $1 AND user_id = $2',
    [group.id, req.user.id]
  );
  
  if (existingRows.length > 0) {
    return res.status(400).json({ 
      error: 'Вы уже состоите в группе с этим направлением' 
    });
  }
  
  // Remove from current group (if any)
  await pool.query(
    'DELETE FROM group_members WHERE user_id = $1',
    [req.user.id]
  );
  
  // Add to new group
  await pool.query(
    'INSERT INTO group_members (group_id, user_id) VALUES ($1, $2)',
    [group.id, req.user.id]
  );
  
  res.json({ 
    success: true, 
    message: `Вы переведены в группу "${group.name}" (${group.direction})` 
  });
}));

app.get('/api/professor/export', authenticateToken, asyncHandler(async (req, res) => {
  if (req.user.role !== 'professor') return res.sendStatus(403);
  const { direction, debtStatus } = req.query;
  let query = `
    SELECT u.first_name, u.last_name, u.group_name,
           f.p1, f.p2, f.p3, f.p4, f.has_debt,
           STRING_AGG(g.name, ', ') as assigned_group, STRING_AGG(g.direction, ', ') as direction
    FROM users u
    JOIN forms f ON u.id = f.user_id
    LEFT JOIN group_members gm ON u.id = gm.user_id
    LEFT JOIN groups g ON gm.group_id = g.id
    WHERE u.role = 'student'
  `;
  const params = [];
  let paramIdx = 1;
  if (direction) {
    query += ` AND (f.p1 = $${paramIdx} OR f.p2 = $${paramIdx} OR f.p3 = $${paramIdx} OR f.p4 = $${paramIdx})`;
    params.push(direction);
    paramIdx++;
  }
  if (debtStatus === 'debt') {
    query += ` AND f.has_debt = true`;
  } else if (debtStatus === 'no_debt') {
    query += ` AND f.has_debt = false`;
  }

  query += ` GROUP BY u.id, f.p1, f.p2, f.p3, f.p4, f.has_debt`;

  if (direction) {
    query += ` ORDER BY f.has_debt ASC,
                 CASE
                    WHEN f.p1 = $${paramIdx - 1} THEN 1
                    WHEN f.p2 = $${paramIdx - 1} THEN 2
                    WHEN f.p3 = $${paramIdx - 1} THEN 3
                    WHEN f.p4 = $${paramIdx - 1} THEN 4
                    ELSE 5
                 END ASC,
                 u.last_name ASC`;
  } else {
    query += ` ORDER BY f.has_debt ASC, u.last_name ASC`;
  }

  const { rows } = await pool.query(query, params);
  
  let csv = 'Имя;Фамилия;Учебная группа;Приоритет 1;Приоритет 2;Приоритет 3;Приоритет 4;Долги;Распределен в;Направление\n';
  rows.forEach(s => {
    const assigned = s.assigned_group ? `"${s.assigned_group.replace(/"/g, '""')}"` : 'Нет';
    const dir = s.direction ? `"${s.direction.replace(/"/g, '""')}"` : 'Нет';
    csv += `${s.first_name};${s.last_name};${s.group_name};${s.p1};${s.p2};${s.p3};${s.p4};${s.has_debt ? 'Да' : 'Нет'};${assigned};${dir}\n`;
  });
  res.header('Content-Type', 'text/csv; charset=utf-8');
  res.attachment('students.csv');
  res.send('\uFEFF' + csv);
}));

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: 'Внутренняя ошибка сервера' });
});

// Vite middleware for development
if (process.env.NODE_ENV !== 'production') {
  import('vite').then(({ createServer: createViteServer }) => {
    createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    }).then(vite => {
      app.use(vite.middlewares);
      app.listen(PORT, '0.0.0.0', () => {
        console.log(`Server running on http://localhost:${PORT}`);
      });
    });
  });
} else {
  app.use(express.static(path.join(__dirname, 'dist')));
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'dist', 'index.html'));
  });
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}
