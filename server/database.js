const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DB_PATH = path.join(__dirname, 'leave_management.db');

let db = null;

// Generate email from full name: "Sukhada S. Aloni" -> "sukhada.aloni@college.edu"
function generateEmail(fullName) {
  const parts = fullName.trim().split(/\s+/);
  const firstName = parts[0].toLowerCase().replace(/\./g, '');
  // Last name is the last part; skip middle initials
  const lastName = parts[parts.length - 1].toLowerCase().replace(/\./g, '');
  return `${firstName}.${lastName}@college.edu`;
}

async function initDatabase() {
  const SQL = await initSqlJs();

  // Load existing DB or create new
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
    console.log('Loaded existing database.');
  } else {
    db = new SQL.Database();
    console.log('Created new database.');
  }

  // Create tables
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK(role IN ('hod', 'faculty')),
      password TEXT NOT NULL,
      sick_leaves_used INTEGER DEFAULT 0,
      casual_leaves_used INTEGER DEFAULT 0
    )
  `);

  // Ensure unique name index exists (for databases created before this change)
  try {
    db.run('CREATE UNIQUE INDEX IF NOT EXISTS idx_users_name ON users(name)');
  } catch (e) {
    console.warn('Could not create unique index on name — duplicates may exist. Error:', e.message);
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS leave_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      faculty_id INTEGER NOT NULL,
      leave_type TEXT NOT NULL CHECK(leave_type IN ('sick', 'casual')),
      start_date TEXT NOT NULL,
      end_date TEXT NOT NULL,
      num_days INTEGER NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT,
      FOREIGN KEY (faculty_id) REFERENCES users(id)
    )
  `);

  // Seed data if empty
  const result = db.exec("SELECT COUNT(*) as count FROM users");
  const userCount = result[0].values[0][0];

  if (userCount === 0) {
    const hashedPassword = bcrypt.hashSync('password123', 10);

    // HOD
    db.run('INSERT INTO users (name, email, role, password) VALUES (?, ?, ?, ?)',
      ['Sachin Malave', 'sachin.malave@college.edu', 'hod', hashedPassword]);

    // Faculty
    const facultyList = [
      'Sukhada Aloni', 'Mamta Kurvey', 'Archana Kotangale',
      'Selvin Furtedo', 'Merlin Priya', 'Ramya RB',
      'Deepali Kayande', 'Rushikesh Nikam', 'Kadambari Deherkar',
      'Harshali Bhuwad', 'Deepak Khachane', 'Babita Gawate',
      'Shamika Mule', 'Tanvi Kapdi', 'Vishakha Chaudhari',
      'Varsha Wangikar', 'Ashwini Gaikwad', 'Pranali Patil',
      'Vandana Virbhadre', 'Aarathi Kamble', 'Krishnpriya Nair',
      'Priyanka Lohot', 'Reshma Koli', 'Harshada Sonkamble',
      'Manasi Chouk', 'Manjusha Adsare', 'Manisha Samant',
      'Sayali Poojari',
    ];

    for (const name of facultyList) {
      const email = generateEmail(name);
      db.run('INSERT INTO users (name, email, role, password) VALUES (?, ?, ?, ?)',
        [name, email, 'faculty', hashedPassword]);
    }

    saveDatabase();
    console.log('Database seeded with HOD and 28 faculty members (with emails).');

    // Print emails for reference
    console.log('\nFaculty email list:');
    for (const name of facultyList) {
      console.log(`  ${name} → ${generateEmail(name)}`);
    }
    console.log('');
  }

  return db;
}

function saveDatabase() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

function getDb() {
  return db;
}

module.exports = { initDatabase, getDb, saveDatabase };
