const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const path = require('path');

const app = express();
const port = Number(process.env.PORT || 3000);
const jwtSecret = process.env.JWT_SECRET;

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || 'quickserve',
  user: process.env.DB_USER || 'quickserve',
  password: process.env.DB_PASSWORD
});

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

async function initialiseDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      id SERIAL PRIMARY KEY,
      full_name VARCHAR(100) NOT NULL,
      email VARCHAR(150) UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role VARCHAR(30) NOT NULL DEFAULT 'Student'
        CHECK (role IN ('Student', 'Teacher', 'Employee', 'IT Administrator')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS service_requests (
      id SERIAL PRIMARY KEY,
      requester_id INTEGER REFERENCES users(id),
      requester_name VARCHAR(100) NOT NULL,
      email VARCHAR(150) NOT NULL,
      category VARCHAR(80) NOT NULL,
      description TEXT NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'Pending'
        CHECK (status IN ('Pending', 'In Progress', 'Completed')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      resolved_at TIMESTAMPTZ
    )
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS request_updates (
      id SERIAL PRIMARY KEY,
      request_id INTEGER NOT NULL REFERENCES service_requests(id) ON DELETE CASCADE,
      old_status VARCHAR(20) NOT NULL,
      new_status VARCHAR(20) NOT NULL,
      updated_by INTEGER REFERENCES users(id),
      resolution_notes TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

function requireAuth(req, res, next) {
  if (!jwtSecret) {
    return res.status(500).json({ error: 'Authentication is not configured' });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    req.user = jwt.verify(authHeader.slice(7), jwtSecret);
    next();
  } catch (_error) {
    res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

function requireAdministrator(req, res, next) {
  if (req.user.role !== 'IT Administrator') {
    return res.status(403).json({ error: 'IT Administrator access required' });
  }
  next();
}

app.post('/api/auth/register', async (req, res) => {
  const { full_name, email, password, role } = req.body;
  const allowedRoles = ['Student', 'Teacher', 'Employee'];

  if (!full_name || !email || !password) {
    return res.status(400).json({ error: 'Full name, email and password are required' });
  }
  if (typeof password !== 'string' || password.length < 8) {
    return res.status(400).json({ error: 'Password must contain at least 8 characters' });
  }

  const selectedRole = allowedRoles.includes(role) ? role : 'Student';

  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role)
       VALUES ($1, $2, $3, $4) RETURNING id, full_name, email, role, created_at`,
      [full_name.trim(), email.trim().toLowerCase(), passwordHash, selectedRole]
    );
    res.status(201).json(result.rows[0]);
  } catch (error) {
    if (error.code === '23505') {
      return res.status(409).json({ error: 'An account already exists for this email' });
    }
    res.status(500).json({ error: 'Could not create account' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }
  if (!jwtSecret) {
    return res.status(500).json({ error: 'Authentication is not configured' });
  }

  try {
    const result = await pool.query(
      'SELECT id, full_name, email, password_hash, role FROM users WHERE email = $1',
      [email.trim().toLowerCase()]
    );
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role },
      jwtSecret,
      { expiresIn: '8h' }
    );

    res.json({
      token,
      user: { id: user.id, full_name: user.full_name, email: user.email, role: user.role }
    });
  } catch (_error) {
    res.status(500).json({ error: 'Could not log in' });
  }
});

app.get('/api/auth/me', requireAuth, async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT id, full_name, email, role, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(result.rows[0]);
  } catch (_error) {
    res.status(500).json({ error: 'Could not retrieve account' });
  }
});

app.get('/health', async (_req, res) => {
  try {
    await pool.query('SELECT 1');
    res.status(200).json({ status: 'healthy', database: 'connected' });
  } catch (_error) {
    res.status(503).json({ status: 'unhealthy', database: 'disconnected' });
  }
});

app.get('/api/requests', requireAuth, async (req, res) => {
  try {
    const result = req.user.role === 'IT Administrator'
      ? await pool.query('SELECT * FROM service_requests ORDER BY created_at DESC')
      : await pool.query('SELECT * FROM service_requests WHERE requester_id = $1 OR email = $2 ORDER BY created_at DESC', [req.user.id, req.user.email]);
    res.json(result.rows);
  } catch (_error) {
    res.status(500).json({ error: 'Could not retrieve requests' });
  }
});

app.post('/api/requests', requireAuth, async (req, res) => {
  const { requester_name, email, category, description } = req.body;
  if (![requester_name, email, category, description].every(
    value => typeof value === 'string' && value.trim().length > 0
  )) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  try {
    const result = await pool.query(
      `INSERT INTO service_requests
       (requester_id, requester_name, email, category, description)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [req.user.id, requester_name.trim(), email.trim(), category.trim(), description.trim()]
    );
    res.status(201).json(result.rows[0]);
  } catch (_error) {
    res.status(500).json({ error: 'Could not create request' });
  }
});

app.patch('/api/requests/:id/status', requireAuth, requireAdministrator, async (req, res) => {
  const allowed = ['Pending', 'In Progress', 'Completed'];
  const { status, resolution_notes } = req.body;
  if (!allowed.includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query('SELECT status FROM service_requests WHERE id = $1 FOR UPDATE', [req.params.id]);
    if (current.rowCount === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Request not found' });
    }

    const oldStatus = current.rows[0].status;
    const result = await client.query(
      `UPDATE service_requests
       SET status = $1, updated_at = NOW(), resolved_at = CASE WHEN $1 = 'Completed' THEN NOW() ELSE NULL END
       WHERE id = $2 RETURNING *`,
      [status, req.params.id]
    );

    await client.query(
      `INSERT INTO request_updates
       (request_id, old_status, new_status, updated_by, resolution_notes)
       VALUES ($1, $2, $3, $4, $5)`,
      [req.params.id, oldStatus, status, req.user.id, resolution_notes || null]
    );

    await client.query('COMMIT');
    res.json(result.rows[0]);
  } catch (_error) {
    await client.query('ROLLBACK');
    res.status(500).json({ error: 'Could not update request' });
  } finally {
    client.release();
  }
});

app.get('/api/requests/:id/history', requireAuth, async (req, res) => {
  try {
    const request = await pool.query('SELECT requester_id, email FROM service_requests WHERE id = $1', [req.params.id]);
    if (request.rowCount === 0) return res.status(404).json({ error: 'Request not found' });

    const belongsToUser = request.rows[0].requester_id === req.user.id || request.rows[0].email === req.user.email;
    if (req.user.role !== 'IT Administrator' && !belongsToUser) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const result = await pool.query(
      `SELECT ru.*, u.full_name AS updated_by_name
       FROM request_updates ru
       LEFT JOIN users u ON u.id = ru.updated_by
       WHERE ru.request_id = $1 ORDER BY ru.updated_at ASC`,
      [req.params.id]
    );
    res.json(result.rows);
  } catch (_error) {
    res.status(500).json({ error: 'Could not retrieve request history' });
  }
});

app.get('/api/dashboard/statistics', requireAuth, requireAdministrator, async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        COUNT(*)::int AS total,
        COUNT(*) FILTER (WHERE status = 'Pending')::int AS pending,
        COUNT(*) FILTER (WHERE status = 'In Progress')::int AS in_progress,
        COUNT(*) FILTER (WHERE status = 'Completed')::int AS completed
      FROM service_requests
    `);
    res.json(result.rows[0]);
  } catch (_error) {
    res.status(500).json({ error: 'Could not retrieve dashboard statistics' });
  }
});

app.use((_req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

initialiseDatabase()
  .then(() => {
    app.listen(port, '0.0.0.0', () => {
      console.log(`QuickServe listening on port ${port}`);
    });
  })
  .catch(error => {
    console.error('Database initialisation failed:', error.message);
    process.exit(1);
  });

process.on('SIGTERM', async () => {
  await pool.end();
  process.exit(0);
});
