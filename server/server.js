const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const path = require('path');
const { initDatabase, getDb, saveDatabase } = require('./database');

const app = express();
const PORT = 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

// Helper: run a query and return all rows
function queryAll(sql, params = []) {
  const db = getDb();
  const stmt = db.prepare(sql);
  if (params.length) stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

// Helper: run a query and return first row
function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

// Helper: run a write statement
function runSql(sql, params = []) {
  const db = getDb();
  db.run(sql, params);
  saveDatabase();
}

// ===================== AUTH =====================

// Helper: validate FirstName LastName format (exactly two alphabetic words)
function isValidFullName(name) {
  const trimmed = name.trim().replace(/\s+/g, ' ');
  const parts = trimmed.split(' ');
  return parts.length === 2 && /^[A-Za-z]+ [A-Za-z]+$/.test(trimmed);
}

app.post('/api/login', (req, res) => {
  const { name, password } = req.body;

  if (!name || !name.trim() || !password) {
    return res.status(400).json({ error: 'Full name and password are required.' });
  }

  const trimmedName = name.trim().replace(/\s+/g, ' ');

  // Validate FirstName LastName format
  if (!isValidFullName(trimmedName)) {
    return res.status(400).json({ error: 'Name must be in "FirstName LastName" format (exactly two alphabetic words).' });
  }

  const user = queryOne('SELECT * FROM users WHERE name = ?', [trimmedName]);

  if (!user) {
    return res.status(401).json({ error: 'Username not found.' });
  }

  const validPassword = bcrypt.compareSync(password, user.password);
  if (!validPassword) {
    return res.status(401).json({ error: 'Invalid password.' });
  }

  const { password: _, ...userWithoutPassword } = user;
  res.json({ user: userWithoutPassword });
});

// Signup / Register
app.post('/api/signup', (req, res) => {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password || !role) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  // Validate FirstName LastName format
  const trimmedSignupName = name.trim().replace(/\s+/g, ' ');
  if (!isValidFullName(trimmedSignupName)) {
    return res.status(400).json({ error: 'Name must be in "FirstName LastName" format (exactly two alphabetic words).' });
  }

  if (!['faculty', 'hod'].includes(role)) {
    return res.status(400).json({ error: 'Role must be "faculty" or "hod".' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  // Check if name already exists
  const existingName = queryOne('SELECT id FROM users WHERE name = ?', [name.trim()]);
  if (existingName) {
    return res.status(400).json({ error: 'An account with this username already exists. Please use a unique name.' });
  }

  // Check if email already exists
  const existing = queryOne('SELECT id FROM users WHERE email = ?', [email.toLowerCase()]);
  if (existing) {
    return res.status(400).json({ error: 'An account with this email already exists.' });
  }

  const hashedPassword = bcrypt.hashSync(password, 10);
  runSql(
    'INSERT INTO users (name, email, role, password) VALUES (?, ?, ?, ?)',
    [name.trim(), email.toLowerCase().trim(), role, hashedPassword]
  );

  res.status(201).json({ message: 'Account created successfully.' });
});

// Get all faculty emails (for validation, not displayed in UI)
app.get('/api/faculty-list', (req, res) => {
  const faculty = queryAll("SELECT id, name, email FROM users WHERE role = 'faculty' ORDER BY name");
  res.json(faculty);
});

// ===================== LEAVE REQUESTS =====================

// Apply for leave
app.post('/api/leaves', (req, res) => {
  const { faculty_id, leave_type, start_date, end_date, reason } = req.body;

  if (!faculty_id || !leave_type || !start_date || !end_date || !reason) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  // Validate reason is meaningful
  const trimmedReason = reason.trim();
  if (trimmedReason.length < 10) {
    return res.status(400).json({ error: 'Please enter a valid and meaningful reason for leave' });
  }
  if (/^\d+$/.test(trimmedReason)) {
    return res.status(400).json({ error: 'Please enter a valid and meaningful reason for leave' });
  }
  const reasonWords = trimmedReason.match(/[a-zA-Z]{3,}/g);
  if (!reasonWords || reasonWords.length < 2) {
    return res.status(400).json({ error: 'Please enter a valid and meaningful reason for leave' });
  }
  if (/^(.)\1+$/.test(trimmedReason.replace(/\s/g, ''))) {
    return res.status(400).json({ error: 'Please enter a valid and meaningful reason for leave' });
  }

  // Calculate number of days
  const start = new Date(start_date);
  const end = new Date(end_date);
  if (end < start) {
    return res.status(400).json({ error: 'End date must be after start date.' });
  }
  const numDays = Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1;

  // Check leave balance
  const user = queryOne('SELECT * FROM users WHERE id = ?', [faculty_id]);
  if (!user || user.role !== 'faculty') {
    return res.status(404).json({ error: 'Faculty not found.' });
  }

  // Check for pending leaves of same type
  const pendingRow = queryOne(
    "SELECT COALESCE(SUM(num_days), 0) as total FROM leave_requests WHERE faculty_id = ? AND leave_type = ? AND status = 'pending'",
    [faculty_id, leave_type]
  );
  const pendingDays = pendingRow ? pendingRow.total : 0;

  if (leave_type === 'sick') {
    const maxSick = 5;
    const available = maxSick - user.sick_leaves_used - pendingDays;
    if (numDays > available) {
      return res.status(400).json({
        error: `Insufficient sick leave balance. You have ${maxSick - user.sick_leaves_used} remaining (${pendingDays} days pending). Can request: ${Math.max(0, available)} more days.`
      });
    }
  } else if (leave_type === 'casual') {
    const maxCasual = 10;
    const available = maxCasual - user.casual_leaves_used - pendingDays;
    if (numDays > available) {
      return res.status(400).json({
        error: `Insufficient casual leave balance. You have ${maxCasual - user.casual_leaves_used} remaining (${pendingDays} days pending). Can request: ${Math.max(0, available)} more days.`
      });
    }
  }

  // Check for overlapping dates
  const overlap = queryOne(
    "SELECT COUNT(*) as count FROM leave_requests WHERE faculty_id = ? AND status != 'rejected' AND start_date <= ? AND end_date >= ?",
    [faculty_id, end_date, start_date]
  );

  if (overlap && overlap.count > 0) {
    return res.status(400).json({ error: 'You already have a leave request for overlapping dates.' });
  }

  const db = getDb();
  db.run(
    'INSERT INTO leave_requests (faculty_id, leave_type, start_date, end_date, num_days, reason, created_at) VALUES (?, ?, ?, ?, ?, ?, datetime(\'now\'))',
    [faculty_id, leave_type, start_date, end_date, numDays, reason]
  );
  saveDatabase();

  // Get the inserted row
  const newLeave = queryOne('SELECT * FROM leave_requests ORDER BY id DESC LIMIT 1');
  res.status(201).json(newLeave);
});

// Get leave requests (optionally filter by faculty_id, status)
app.get('/api/leaves', (req, res) => {
  const { faculty_id, status } = req.query;
  let query = `
    SELECT lr.*, u.name as faculty_name
    FROM leave_requests lr
    JOIN users u ON lr.faculty_id = u.id
  `;
  const conditions = [];
  const params = [];

  if (faculty_id) {
    conditions.push('lr.faculty_id = ?');
    params.push(Number(faculty_id));
  }
  if (status) {
    conditions.push('lr.status = ?');
    params.push(status);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY lr.created_at DESC';

  const leaves = queryAll(query, params);
  res.json(leaves);
});

// Update leave status (HOD approve/reject)
app.put('/api/leaves/:id', (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body;

  if (!status || !['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ error: 'Status must be "approved" or "rejected".' });
  }

  const leave = queryOne('SELECT * FROM leave_requests WHERE id = ?', [id]);
  if (!leave) {
    return res.status(404).json({ error: 'Leave request not found.' });
  }

  if (leave.status !== 'pending') {
    return res.status(400).json({ error: 'This leave request has already been processed.' });
  }

  const db = getDb();

  // Update leave status
  db.run("UPDATE leave_requests SET status = ?, updated_at = datetime('now') WHERE id = ?", [status, id]);

  // If approved, update faculty leave balance
  if (status === 'approved') {
    if (leave.leave_type === 'sick') {
      db.run('UPDATE users SET sick_leaves_used = sick_leaves_used + ? WHERE id = ?', [leave.num_days, leave.faculty_id]);
    } else {
      db.run('UPDATE users SET casual_leaves_used = casual_leaves_used + ? WHERE id = ?', [leave.num_days, leave.faculty_id]);
    }
  }

  saveDatabase();

  const updatedLeave = queryOne(
    `SELECT lr.*, u.name as faculty_name
     FROM leave_requests lr
     JOIN users u ON lr.faculty_id = u.id
     WHERE lr.id = ?`,
    [id]
  );

  res.json(updatedLeave);
});

// ===================== SUMMARIES =====================

// Individual faculty leave summary
app.get('/api/leave-summary/:id', (req, res) => {
  const user = queryOne('SELECT id, name, role, sick_leaves_used, casual_leaves_used FROM users WHERE id = ?', [Number(req.params.id)]);
  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  res.json({
    ...user,
    total_sick: 5,
    total_casual: 10,
    total_leaves: 15,
    sick_remaining: 5 - user.sick_leaves_used,
    casual_remaining: 10 - user.casual_leaves_used,
    total_used: user.sick_leaves_used + user.casual_leaves_used,
    total_remaining: 15 - user.sick_leaves_used - user.casual_leaves_used,
  });
});

// All faculty summary (for HOD)
app.get('/api/faculty-summary', (req, res) => {
  const faculty = queryAll(
    "SELECT id, name, email, sick_leaves_used, casual_leaves_used FROM users WHERE role = 'faculty' ORDER BY name"
  );

  const summary = faculty.map(f => ({
    ...f,
    total_used: f.sick_leaves_used + f.casual_leaves_used,
    total_remaining: 15 - f.sick_leaves_used - f.casual_leaves_used,
  }));

  res.json(summary);
});

// All faculty with their leave details (LEFT JOIN — includes faculty with no leaves)
app.get('/api/faculty-leave-details', (req, res) => {
  const rows = queryAll(`
    SELECT u.id, u.name, u.email,
           lr.leave_type, lr.start_date, lr.end_date, lr.num_days, lr.reason, lr.status
    FROM users u
    LEFT JOIN leave_requests lr ON u.id = lr.faculty_id
    WHERE u.role = 'faculty'
    ORDER BY u.name, lr.created_at DESC
  `);
  res.json(rows);
});

// Fallback: serve index.html for non-API routes
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(__dirname, '..', 'public', 'index.html'));
  }
});

// Start server after DB init
async function start() {
  await initDatabase();
  app.listen(PORT, () => {
    console.log(`\n  Leave Management Portal running at:`);
    console.log(`  → http://localhost:${PORT}\n`);
    console.log(`  Default password for all users: password123\n`);
  });
}

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
