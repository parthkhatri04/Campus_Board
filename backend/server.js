/* =====================================================================
   IIIT NAYA RAIPUR CAMPUS BOARD  -  BACKEND (server.js)
   =====================================================================
   What this file does:
   1. Starts a web server (Express) on http://localhost:3000
   2. Creates a database file (campus.db) with SQLite
   3. Lets people REGISTER and LOG IN (passwords are stored hashed)
   4. Provides the HOSTEL COMPLAINTS API (and mess, doubts, events, lost and found, clubs)
   5. Also shows your website at http://localhost:3000

   Run it:   cd backend   then   node server.js
   Stop it:  press Ctrl + C in the terminal
   ===================================================================== */

const path = require('path');
const express = require('express');
const cors = require('cors');
const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

const PORT = process.env.PORT || 3000;
/* SECRET KEY used to sign login tokens. CHANGE THIS before putting the site online. */
const PRODUCTION = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || 'change-this-secret-before-deploying';
if (PRODUCTION && !process.env.JWT_SECRET) { console.error('Set the JWT_SECRET environment variable (a long random text) before running in production.'); process.exit(1); }
const DB_FILE = process.env.DB_PATH || path.join(__dirname, 'campus.db');   /* on a host with a persistent disk, point DB_PATH at it */

const app = express();
app.use(cors({
  origin: (origin, callback) => {
    const allowed = !origin ||
      /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

    callback(null, allowed);
  }
}));
app.use(express.json({ limit: '400kb' })); // lets the server read JSON sent by the website

/* ---------------------------------------------------------------------
   DATABASE
   better-sqlite3 is synchronous, so these 3 small helpers just wrap it to
   keep the same "await run()/get()/all()" calls used everywhere below.
   run() = insert/update (returns {lastID, changes}), get() = one row, all() = many rows
   --------------------------------------------------------------------- */
const db = new Database(DB_FILE);
db.pragma('journal_mode = WAL');
const run = async (sql, p = []) => { const info = db.prepare(sql).run(...p); return { lastID: info.lastInsertRowid, changes: info.changes }; };
const get = async (sql, p = []) => db.prepare(sql).get(...p);
const all = async (sql, p = []) => db.prepare(sql).all(...p);

/* TABLES: created automatically the first time the server starts */
async function setupDatabase() {
  /* If an OLD test database (email login) exists, reset it once. It only had test data. */
  const cols = await all('PRAGMA table_info(users)');
  if (cols.length && !cols.some(c => c.name === 'login_id')) {
    await run('DROP TABLE IF EXISTS hostel_complaints');
    await run('DROP TABLE users');
    console.log('Old test database reset (login now uses ID + password).');
  }
  await run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    login_id TEXT NOT NULL UNIQUE COLLATE NOCASE,   -- student ID (e.g. 25BEC001) or staff username
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL,            -- student | teacher | mess | warden | clubhead
    subject TEXT,                  -- only for teachers
    year INTEGER,                  -- B.Tech year (1 to 4), students only
    created_at INTEGER NOT NULL
  )`);
  /* Databases made before the 'year' column existed get it added here (old students have no year). */
  const uc = await all('PRAGMA table_info(users)');
  if (!uc.some(c => c.name === 'year')) await run('ALTER TABLE users ADD COLUMN year INTEGER');
  await run(`CREATE TABLE IF NOT EXISTS hostel_complaints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ref TEXT,                      -- e.g. HC-101
    user_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    block TEXT NOT NULL,
    room TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    status INTEGER NOT NULL DEFAULT 0,   -- 0 Submitted, 1 In review, 2 Resolved
    reply TEXT,                          -- warden's reply
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS mess_complaints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ref TEXT,                      -- e.g. MC-101
    user_id INTEGER NOT NULL,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    status INTEGER NOT NULL DEFAULT 0,   -- 0 Submitted, 1 In review, 2 Resolved
    reply TEXT,                          -- mess committee's reply
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS doubts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    subject TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    img TEXT,                      -- optional photo, stored as a small image data URL
    solved INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS doubt_replies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    doubt_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (doubt_id) REFERENCES doubts(id),
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS mess_menu (
    day TEXT NOT NULL,             -- Mon ... Sun
    meal TEXT NOT NULL,            -- Breakfast | Lunch | Snacks | Dinner
    items TEXT NOT NULL,           -- the dishes, stored as a JSON list
    PRIMARY KEY (day, meal)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS mess_feedback (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    meal TEXT NOT NULL,
    rating INTEGER NOT NULL,       -- 1 to 5 stars
    comment TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS lost_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    type TEXT NOT NULL,            -- lost | found
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    place TEXT NOT NULL,
    date TEXT NOT NULL,            -- YYYY-MM-DD
    contact TEXT NOT NULL,
    img TEXT,                      -- optional photo, stored as a small image data URL
    resolved INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category TEXT NOT NULL,        -- Tech | Cultural | Sports | Academic | Social
    title TEXT NOT NULL,
    date TEXT NOT NULL,            -- YYYY-MM-DD
    time TEXT NOT NULL,            -- free text, e.g. 6:00 pm or All day
    venue TEXT NOT NULL,
    org TEXT NOT NULL,             -- who is organising it
    description TEXT NOT NULL,
    created_by INTEGER,            -- the user who posted it (empty for the starting events)
    created_at INTEGER NOT NULL,
    FOREIGN KEY (created_by) REFERENCES users(id)
  )`);

  /* ---- CLUBS ---- */
  /* Databases made before clubs existed get the 'club' column added to users (only club heads use it). */
  const uc2 = await all('PRAGMA table_info(users)');
  if (!uc2.some(c => c.name === 'club')) await run('ALTER TABLE users ADD COLUMN club TEXT');
  await run(`CREATE TABLE IF NOT EXISTS clubs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,     -- short address name, e.g. tsoc or atharv-cricket
    name TEXT NOT NULL,
    full_name TEXT NOT NULL,       -- e.g. The Society of Coders
    kind TEXT NOT NULL,            -- technical | non-technical
    parent_slug TEXT,              -- set for the sports inside Atharv
    about TEXT NOT NULL DEFAULT '',
    sort INTEGER NOT NULL DEFAULT 0
  )`);
  await run(`CREATE TABLE IF NOT EXISTS club_posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    club_slug TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    created_by INTEGER,
    created_at INTEGER NOT NULL,
    FOREIGN KEY (club_slug) REFERENCES clubs(slug)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS club_gallery (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    club_slug TEXT NOT NULL,
    caption TEXT NOT NULL DEFAULT '',
    img TEXT NOT NULL,             -- small image data URL
    created_at INTEGER NOT NULL,
    FOREIGN KEY (club_slug) REFERENCES clubs(slug)
  )`);
  await run(`CREATE TABLE IF NOT EXISTS club_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    club_slug TEXT NOT NULL,
    name TEXT NOT NULL,
    year INTEGER NOT NULL,         -- B.Tech year 1 to 4
    position TEXT NOT NULL,        -- Head | Co-head | Core member | Member
    created_at INTEGER NOT NULL,
    FOREIGN KEY (club_slug) REFERENCES clubs(slug)
  )`);
}

/* DEMO STAFF ACCOUNTS: made only when the database is empty. Staff cannot register on the site;
   they are created here. CHANGE THESE PASSWORDS before real use.
   Each row:  [login username, display name, password, role, subject] */
async function seedStaff() {
  const { n } = await get('SELECT COUNT(*) AS n FROM users');
  if (n > 0) return;
  const staff = [
    ['warden',     'Hostel Warden',  'warden123',  'warden',  null],
    ['mess',       'Mess Committee', 'mess123',    'mess',    null],
    ['dr.sharma',  'Dr. Sharma',     'teacher123', 'teacher', 'Mathematics'],
    ['dr.rao',     'Dr. Rao',        'teacher123', 'teacher', 'Physics'],
    ['prof.verma', 'Prof. Verma',    'teacher123', 'teacher', 'Programming'],
    ['dr.iyer',    'Dr. Iyer',       'teacher123', 'teacher', 'Electronics'],
    ['prof.khan',  'Prof. Khan',     'teacher123', 'teacher', 'Other']
  ];
  const made = [];
  for (const [loginId, name, demoPw, role, subject] of staff) {
    /* online (production): every staff account gets its own random password, printed ONCE in the server log */
    const pw = PRODUCTION ? require('crypto').randomBytes(9).toString('base64url') : demoPw;
    made.push(loginId + ' / ' + pw);
    await run('INSERT INTO users (login_id,name,password_hash,role,subject,created_at) VALUES (?,?,?,?,?,?)',
      [loginId, name, await bcrypt.hash(pw, 10), role, subject, Date.now()]);
  }
  console.log(PRODUCTION ? 'STAFF ACCOUNTS (shown only once, save them now):\n  ' + made.join('\n  ') : 'Demo staff created (username / password): warden / warden123, mess / mess123, dr.sharma / teacher123 (and 4 more teachers)');
}

/* CLUBS AND CLUB HEADS: made at start-up if missing (safe to run every time; nothing is overwritten).
   Each club has ONE club-head login (username = the club's short name below). The sports inside
   Atharv are managed by the Atharv head. CHANGE THE DEMO PASSWORD before real use.
   Each row:  [short name / username, display name, full name, kind] */
const CLUBS = [
  ['tsoc',         'TSOC',         'The Society of Coders',     'technical'],
  ['cybercell',    'Cyber Cell',   'Cyber Cell',                'technical'],
  ['comet',        'Comet',        'Community of Electronics',  'technical'],
  ['indradhanush', 'IndraDhanush', 'Painting Club',             'non-technical'],
  ['capriccio',    'Capriccio',    'Music Club',                'non-technical'],
  ['igniters',     'Igniters',     'Dance Club',                'non-technical'],
  ['shutterbug',   'ShutterBug',   'Photography Club',          'non-technical'],
  ['moneymatters', 'MoneyMatters', 'Finance Club',              'non-technical'],
  ['cdt',          'CDT',          'Club D Theatre, the Drama Club', 'non-technical'],
  ['atharv',       'Atharv',       'Sports Club',               'non-technical']
];
const SPORTS = [['volleyball', 'Volleyball'], ['basketball', 'Basketball'], ['badminton', 'Badminton'], ['chess', 'Chess'],
  ['esports', 'Esports'], ['cricket', 'Cricket'], ['table-tennis', 'Table tennis'], ['football', 'Football'], ['tug-of-war', 'Tug of war']];
async function seedClubs() {
  let sort = 0;
  for (const [slug, name, full, kind] of CLUBS) {
    await run('INSERT OR IGNORE INTO clubs (slug,name,full_name,kind,parent_slug,sort) VALUES (?,?,?,?,NULL,?)', [slug, name, full, kind, ++sort * 100]);
  }
  let k = 0;
  for (const [s, label] of SPORTS) {
    await run('INSERT OR IGNORE INTO clubs (slug,name,full_name,kind,parent_slug,sort) VALUES (?,?,?,?,?,?)',
      ['atharv-' + s, label, 'Atharv Sports Club', 'non-technical', 'atharv', 1000 + ++k]);
  }
  /* one welcome note per club, only the very first time */
  const { n: posts } = await get('SELECT COUNT(*) AS n FROM club_posts');
  if (posts === 0) for (const [slug, name] of CLUBS)
    await run('INSERT INTO club_posts (club_slug,title,body,created_at) VALUES (?,?,?,?)',
      [slug, 'Welcome to ' + name, 'Announcements from ' + name + ' will appear here. The club head can post notices, add photos and list members.', Date.now()]);
  /* club-head logins */
  const made = [];
  for (const [slug, name] of CLUBS) {
    if (await get('SELECT id FROM users WHERE login_id = ?', [slug])) continue;
    const pw = PRODUCTION ? require('crypto').randomBytes(9).toString('base64url') : 'club123';
    made.push(slug + ' / ' + pw);
    await run('INSERT INTO users (login_id,name,password_hash,role,club,created_at) VALUES (?,?,?,?,?,?)',
      [slug, name + ' Head', await bcrypt.hash(pw, 10), 'clubhead', slug, Date.now()]);
  }
  if (made.length) console.log(PRODUCTION ? 'CLUB HEAD ACCOUNTS (shown only once, save them now):\n  ' + made.join('\n  ')
    : 'Demo club heads created (username / password): ' + made.map(m => m.split(' / ')[0]).join(', ') + '  (password: club123)');
}

/* ---------------------------------------------------------------------
   HELPERS: login check and role check
   --------------------------------------------------------------------- */
/* auth: runs before protected routes. Reads the token, finds who the user is. */
function auth(req, res, next) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: 'Please log in first' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Session expired, please log in again' }); }
}
/* only('warden'): allows only the listed roles. The SERVER checks this, never trust the browser. */
const only = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'Not allowed for your role' });
/* wrap: sends any unexpected error back as a clean 500 message instead of crashing the server */
const wrap = fn => (req, res) => fn(req, res).catch(e => { console.error(e); res.status(500).json({ error: 'Server error' }); });

const clean = v => (typeof v === 'string' ? v.trim() : '');
/* What the website is told about a user. Club heads also get their club's short name and display name. */
async function publicUser(u) {
  const c = u.club ? await get('SELECT name FROM clubs WHERE slug = ?', [u.club]) : null;
  return { loginId: u.login_id, name: u.name, role: u.role, subject: u.subject, year: u.year, club: u.club || null, clubName: c ? c.name : null };
}

/* ---------------------------------------------------------------------
   ROUTES: ACCOUNTS
   --------------------------------------------------------------------- */
/* Login guard: after 10 wrong passwords for the same ID from the same computer, wait 15 minutes. */
const fails = new Map();
const blocked = k => { const f = fails.get(k); return f && f.n >= 10 && Date.now() - f.t < 15 * 60e3; };
const failed = k => { const f = fails.get(k); (!f || Date.now() - f.t >= 15 * 60e3) ? fails.set(k, { n: 1, t: Date.now() }) : f.n++; };

/* POST /api/register   body: { id, name, year (1-4), password }   -> creates a STUDENT account */
app.post('/api/register', wrap(async (req, res) => {
  const loginId = clean(req.body.id), name = clean(req.body.name), password = req.body.password;
  if (!/^[A-Za-z0-9._-]{3,20}$/.test(loginId)) return res.status(400).json({ error: 'Student ID must be 3 to 20 letters or digits' });
  if (name.length < 2 || name.length > 60) return res.status(400).json({ error: 'Enter your name (2 to 60 letters)' });
  const year = req.body.year;
  if (![1, 2, 3, 4].includes(year)) return res.status(400).json({ error: 'Choose your year of study (1st to 4th year)' });
  if (typeof password !== 'string' || password.length < 6 || password.length > 72) return res.status(400).json({ error: 'Password must be 6 to 72 characters' });
  if (await get('SELECT id FROM users WHERE login_id = ?', [loginId])) return res.status(409).json({ error: 'This ID is already registered. Try signing in.' });
  await run('INSERT INTO users (login_id,name,password_hash,role,year,created_at) VALUES (?,?,?,?,?,?)',
    [loginId, name, await bcrypt.hash(password, 10), 'student', year, Date.now()]);
  res.status(201).json({ ok: true });
}));

/* POST /api/login   body: { id, password, mode: 'student'|'staff', role }   -> { token, user } */
app.post('/api/login', wrap(async (req, res) => {
  const loginId = clean(req.body.id), key = req.ip + '|' + loginId.toLowerCase();
  if (blocked(key)) return res.status(429).json({ error: 'Too many wrong attempts. Try again in 15 minutes.' });
  const u = await get('SELECT * FROM users WHERE login_id = ?', [loginId]);
  /* same message for wrong ID or wrong password, so nobody can guess which IDs exist */
  if (!u || !(await bcrypt.compare(String(req.body.password || ''), u.password_hash))) {
    failed(key);
    return res.status(401).json({ error: 'Wrong ID or password' });
  }
  const wanted = req.body.mode === 'staff' ? clean(req.body.role) : 'student';
  if (u.role !== wanted) return res.status(403).json({ error: u.role === 'student' ? 'This is a student account. Use the Student sign-in.' : 'This is a staff account. Use the Staff sign-in and pick your role.' });
  fails.delete(key);
  const token = jwt.sign({ id: u.id, role: u.role, name: u.name }, JWT_SECRET, { expiresIn: '7d' });
  res.json({ token, user: await publicUser(u) });
}));

/* GET /api/me   -> who am I? (needs token) */
app.get('/api/me', auth, wrap(async (req, res) => {
  const u = await get('SELECT login_id, name, role, subject, year, club FROM users WHERE id = ?', [req.user.id]);
  if (!u) return res.status(401).json({ error: 'Account not found' });
  res.json({ user: await publicUser(u) });
}));

/* ---------------------------------------------------------------------
   ROUTES: HOSTEL COMPLAINTS
   --------------------------------------------------------------------- */
const HCATS = ['Water and plumbing', 'Electricity', 'Cleaning', 'Internet and Wi-Fi', 'Furniture and repairs', 'Security', 'Other'];

/* GET /api/hostel   -> all complaints. Room number is shown only to the owner and the warden. */
app.get('/api/hostel', auth, wrap(async (req, res) => {
  const rows = await all('SELECT * FROM hostel_complaints ORDER BY created_at DESC');
  res.json(rows.map(r => {
    const mine = r.user_id === req.user.id;
    return {
      id: r.id, ref: r.ref, cat: r.category, title: r.title, desc: r.description,
      block: r.block, room: (mine || req.user.role === 'warden') ? r.room : undefined,
      status: r.status, reply: r.reply, mine, ts: r.created_at
    };
  }));
}));

/* POST /api/hostel   body: { cat, block, room, title, desc }   (students only) */
app.post('/api/hostel', auth, only('student'), wrap(async (req, res) => {
  const b = req.body, cat = clean(b.cat), block = clean(b.block), room = clean(b.room),
        title = clean(b.title), desc = clean(b.desc);
  if (!HCATS.includes(cat)) return res.status(400).json({ error: 'Choose a valid category' });
  if (!block || block.length > 20) return res.status(400).json({ error: 'Enter your block (max 20 characters)' });
  if (!room || room.length > 10) return res.status(400).json({ error: 'Enter your room number (max 10 characters)' });
  if (!title || title.length > 80) return res.status(400).json({ error: 'Enter a short title (max 80 characters)' });
  if (!desc || desc.length > 400) return res.status(400).json({ error: 'Enter the details (max 400 characters)' });
  const r = await run(
    'INSERT INTO hostel_complaints (user_id,category,block,room,title,description,created_at) VALUES (?,?,?,?,?,?,?)',
    [req.user.id, cat, block, room, title, desc, Date.now()]);
  const ref = 'HC-' + (100 + r.lastID);
  await run('UPDATE hostel_complaints SET ref = ? WHERE id = ?', [ref, r.lastID]);
  res.status(201).json({ id: r.lastID, ref });
}));

/* PATCH /api/hostel/:id   body: { status?, reply? }
   Warden: can set any status (0,1,2) and write a reply.
   Student: can only mark THEIR OWN complaint as resolved (status 2). */
app.patch('/api/hostel/:id', auth, wrap(async (req, res) => {
  const c = await get('SELECT * FROM hostel_complaints WHERE id = ?', [req.params.id]);
  if (!c) return res.status(404).json({ error: 'Complaint not found' });
  let status = c.status, reply = c.reply;
  if (req.user.role === 'warden') {
    if (req.body.status !== undefined) {
      if (![0, 1, 2].includes(req.body.status)) return res.status(400).json({ error: 'Status must be 0, 1 or 2' });
      status = req.body.status;
    }
    if (req.body.reply !== undefined) {
      reply = clean(req.body.reply).slice(0, 300);
    }
  } else if (req.user.role === 'student' && c.user_id === req.user.id) {
    if (req.body.status !== 2) return res.status(403).json({ error: 'You can only mark your own complaint as resolved' });
    status = 2;
  } else {
    return res.status(403).json({ error: 'Not allowed' });
  }
  await run('UPDATE hostel_complaints SET status = ?, reply = ? WHERE id = ?', [status, reply, c.id]);
  res.json({ ok: true, status, reply });
}));

/* ---------------------------------------------------------------------
   ROUTES: MESS COMPLAINTS   (same idea as hostel complaints; the Mess Committee replies)
   --------------------------------------------------------------------- */
const MCATS = ['Food quality', 'Hygiene', 'Quantity', 'Timing', 'Other'];

/* GET /api/mess/complaints
   Student: sees only THEIR OWN complaints.   Mess committee: sees ALL complaints.   Others: not allowed. */
app.get('/api/mess/complaints', auth, only('student', 'mess'), wrap(async (req, res) => {
  const rows = req.user.role === 'mess'
    ? await all('SELECT * FROM mess_complaints ORDER BY created_at DESC')
    : await all('SELECT * FROM mess_complaints WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
  res.json(rows.map(r => ({
    id: r.id, ref: r.ref, cat: r.category, title: r.title, desc: r.description,
    status: r.status, reply: r.reply || '', ts: r.created_at
  })));
}));

/* POST /api/mess/complaints   body: { cat, title, desc }   (students only) */
app.post('/api/mess/complaints', auth, only('student'), wrap(async (req, res) => {
  const cat = clean(req.body.cat), title = clean(req.body.title), desc = clean(req.body.desc);
  if (!MCATS.includes(cat)) return res.status(400).json({ error: 'Choose a valid category' });
  if (!title || title.length > 80) return res.status(400).json({ error: 'Enter a short title (max 80 characters)' });
  if (!desc || desc.length > 400) return res.status(400).json({ error: 'Enter the details (max 400 characters)' });
  const r = await run('INSERT INTO mess_complaints (user_id,category,title,description,created_at) VALUES (?,?,?,?,?)',
    [req.user.id, cat, title, desc, Date.now()]);
  const ref = 'MC-' + (100 + r.lastID);
  await run('UPDATE mess_complaints SET ref = ? WHERE id = ?', [ref, r.lastID]);
  res.status(201).json({ id: r.lastID, ref });
}));

/* PATCH /api/mess/complaints/:id   body: { status?, reply? }   (Mess committee only) */
app.patch('/api/mess/complaints/:id', auth, only('mess'), wrap(async (req, res) => {
  const c = await get('SELECT * FROM mess_complaints WHERE id = ?', [req.params.id]);
  if (!c) return res.status(404).json({ error: 'Complaint not found' });
  let status = c.status, reply = c.reply;
  if (req.body.status !== undefined) {
    if (![0, 1, 2].includes(req.body.status)) return res.status(400).json({ error: 'Status must be 0, 1 or 2' });
    status = req.body.status;
  }
  if (req.body.reply !== undefined) reply = clean(req.body.reply).slice(0, 300);
  await run('UPDATE mess_complaints SET status = ?, reply = ? WHERE id = ?', [status, reply, c.id]);
  res.json({ ok: true, status, reply });
}));

/* ---------------------------------------------------------------------
   ROUTES: ACADEMIC DOUBTS
   Students ask and reply to each other. Teachers see and answer only doubts of THEIR subject.
   --------------------------------------------------------------------- */
const SUBJECTS = ['Mathematics', 'Physics', 'Programming', 'Electronics', 'Other'];
const subjectOf = async id => { const u = await get('SELECT subject FROM users WHERE id = ?', [id]); return u && u.subject; };

/* Can this user reply to / solve this doubt?  Students: any doubt (reply) or only their own (solve).
   Teachers: only doubts of their own subject. */
async function teachesDoubt(user, doubt) { return user.role === 'teacher' && (await subjectOf(user.id)) === doubt.subject; }

/* GET /api/doubts   -> doubts with their replies (newest first, max 300) */
app.get('/api/doubts', auth, only('student', 'teacher'), wrap(async (req, res) => {
  const base = 'SELECT d.*, u.name AS author FROM doubts d JOIN users u ON u.id = d.user_id';
  const rows = req.user.role === 'teacher'
    ? await all(base + ' WHERE d.subject = ? ORDER BY d.created_at DESC LIMIT 300', [await subjectOf(req.user.id)])
    : await all(base + ' ORDER BY d.created_at DESC LIMIT 300');
  const ids = rows.map(r => r.id);
  const reps = ids.length ? await all(
    `SELECT r.*, u.name AS name, u.role AS role FROM doubt_replies r JOIN users u ON u.id = r.user_id
     WHERE r.doubt_id IN (${ids.map(() => '?').join(',')}) ORDER BY r.created_at ASC`, ids) : [];
  res.json(rows.map(d => ({
    id: d.id, subject: d.subject, title: d.title, desc: d.description, img: d.img || null,
    author: d.author, mine: d.user_id === req.user.id, solved: !!d.solved, ts: d.created_at,
    replies: reps.filter(r => r.doubt_id === d.id).map(r => ({
      author: r.role === 'teacher' ? r.name + ' (teacher)' : r.name,
      text: r.text, ts: r.created_at, mine: r.user_id === req.user.id
    }))
  })));
}));

/* POST /api/doubts   body: { subject, title, desc, img? }   (students only) */
app.post('/api/doubts', auth, only('student'), wrap(async (req, res) => {
  const subject = clean(req.body.subject), title = clean(req.body.title), desc = clean(req.body.desc);
  let img = req.body.img;
  if (!SUBJECTS.includes(subject)) return res.status(400).json({ error: 'Choose a valid subject' });
  if (!title || title.length > 120) return res.status(400).json({ error: 'Write your question (max 120 characters)' });
  if (!desc || desc.length > 600) return res.status(400).json({ error: 'Add the details (max 600 characters)' });
  if (img) {
    if (typeof img !== 'string' || img.length > 300000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img))
      return res.status(400).json({ error: 'That photo is not valid or is too large' });
  } else img = null;
  const r = await run('INSERT INTO doubts (user_id,subject,title,description,img,created_at) VALUES (?,?,?,?,?,?)',
    [req.user.id, subject, title, desc, img, Date.now()]);
  res.status(201).json({ id: r.lastID });
}));

/* POST /api/doubts/:id/replies   body: { text }   (students; teachers only for their subject) */
app.post('/api/doubts/:id/replies', auth, only('student', 'teacher'), wrap(async (req, res) => {
  const d = await get('SELECT * FROM doubts WHERE id = ?', [req.params.id]);
  if (!d) return res.status(404).json({ error: 'Doubt not found' });
  if (req.user.role === 'teacher' && !(await teachesDoubt(req.user, d))) return res.status(403).json({ error: 'This doubt is not in your subject' });
  const text = clean(req.body.text);
  if (!text || text.length > 500) return res.status(400).json({ error: 'Write a reply (max 500 characters)' });
  await run('INSERT INTO doubt_replies (doubt_id,user_id,text,created_at) VALUES (?,?,?,?)', [d.id, req.user.id, text, Date.now()]);
  res.status(201).json({ ok: true });
}));

/* PATCH /api/doubts/:id   body: { solved: true }   (the student who asked, or the subject's teacher) */
app.patch('/api/doubts/:id', auth, only('student', 'teacher'), wrap(async (req, res) => {
  const d = await get('SELECT * FROM doubts WHERE id = ?', [req.params.id]);
  if (!d) return res.status(404).json({ error: 'Doubt not found' });
  const ok = (req.user.role === 'student' && d.user_id === req.user.id) || (await teachesDoubt(req.user, d));
  if (!ok) return res.status(403).json({ error: 'Only the person who asked, or the subject teacher, can mark it solved' });
  if (req.body.solved !== true) return res.status(400).json({ error: 'Only marking as solved is supported' });
  await run('UPDATE doubts SET solved = 1 WHERE id = ?', [d.id]);
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------------
   ROUTES: MESS MENU AND FEEDBACK
   Everyone logged in can see the menu. Only the Mess committee can edit it.
   Students send star ratings; feedback is shown without names.
   --------------------------------------------------------------------- */
const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MEAL_NAMES = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
/* The starting menu, saved into the database the first time the server runs. After that the Mess committee edits it on the site. */
const DEFAULT_MENU = {
  Mon:{Breakfast:['Poha','Boiled egg or banana','Tea and milk'],Lunch:['Steamed rice','Dal tadka','Aloo gobi','Roti and salad'],Snacks:['Samosa','Chai'],Dinner:['Jeera rice','Paneer butter masala','Roti','Gulab jamun']},
  Tue:{Breakfast:['Idli and sambar','Coconut chutney','Tea and milk'],Lunch:['Steamed rice','Rajma','Bhindi fry','Roti and curd'],Snacks:['Veg sandwich','Chai'],Dinner:['Veg pulao','Raita','Chicken curry or paneer bhurji','Roti']},
  Wed:{Breakfast:['Aloo paratha','Curd and pickle','Tea and milk'],Lunch:['Steamed rice','Chana dal','Mix veg','Roti and salad'],Snacks:['Bread pakora','Chai'],Dinner:['Fried rice','Veg manchurian','Roti','Fruit custard']},
  Thu:{Breakfast:['Upma','Boiled egg or banana','Tea and milk'],Lunch:['Steamed rice','Kadhi','Aloo jeera','Roti and papad'],Snacks:['Biscuits','Masala chai'],Dinner:['Jeera rice','Dal makhani','Mushroom masala','Roti']},
  Fri:{Breakfast:['Chole bhature','Tea and milk'],Lunch:['Veg biryani','Boondi raita','Salad','Papad'],Snacks:['Maggi','Chai'],Dinner:['Steamed rice','Egg curry or palak paneer','Roti','Kheer']},
  Sat:{Breakfast:['Masala dosa','Sambar and chutney','Tea and milk'],Lunch:['Steamed rice','Sambar','Cabbage poriyal','Roti and curd'],Snacks:['Pav bhaji','Chai'],Dinner:['Pulao','Malai kofta','Roti','Ice cream']},
  Sun:{Breakfast:['Puri sabzi','Halwa','Tea and milk'],Lunch:['Special thali','Paneer curry','Dal fry','Jeera rice and roti'],Snacks:['Kachori','Chai'],Dinner:['Steamed rice','Dal tadka','Aloo matar','Roti and jalebi']}
};

async function seedMenu() {
  const { n } = await get('SELECT COUNT(*) AS n FROM mess_menu');
  if (n > 0) return;
  for (const d of DAY_NAMES) for (const m of MEAL_NAMES)
    await run('INSERT INTO mess_menu (day,meal,items) VALUES (?,?,?)', [d, m, JSON.stringify(DEFAULT_MENU[d][m])]);
}

/* GET /api/mess/menu   -> { Mon: { Breakfast: [...], Lunch: [...], ... }, Tue: ... } */
app.get('/api/mess/menu', auth, wrap(async (req, res) => {
  const menu = {};
  for (const r of await all('SELECT * FROM mess_menu')) (menu[r.day] = menu[r.day] || {})[r.meal] = JSON.parse(r.items);
  res.json(menu);
}));

/* PUT /api/mess/menu/:day/:meal   body: { items: ['Poha', 'Tea', ...] }   (Mess committee only) */
app.put('/api/mess/menu/:day/:meal', auth, only('mess'), wrap(async (req, res) => {
  const { day, meal } = req.params;
  if (!DAY_NAMES.includes(day) || !MEAL_NAMES.includes(meal)) return res.status(400).json({ error: 'Unknown day or meal' });
  const items = Array.isArray(req.body.items) ? req.body.items.map(clean).filter(Boolean) : [];
  if (!items.length || items.length > 12) return res.status(400).json({ error: 'Add 1 to 12 items' });
  if (items.some(i => i.length > 60)) return res.status(400).json({ error: 'Each item can be at most 60 characters' });
  await run('INSERT OR REPLACE INTO mess_menu (day,meal,items) VALUES (?,?,?)', [day, meal, JSON.stringify(items)]);
  res.json({ ok: true, items });
}));

/* GET /api/mess/feedback   -> { count, avg, recent: [last 8 without names] }   (students and mess committee) */
app.get('/api/mess/feedback', auth, only('student', 'mess'), wrap(async (req, res) => {
  const s = await get('SELECT COUNT(*) AS n, AVG(rating) AS a FROM mess_feedback');
  const recent = await all('SELECT id, meal, rating, comment, created_at FROM mess_feedback ORDER BY created_at DESC LIMIT 8');
  res.json({
    count: s.n, avg: s.n ? Number(s.a).toFixed(1) : null,
    recent: recent.map(r => ({ id: r.id, meal: r.meal, rating: r.rating, comment: r.comment, ts: r.created_at }))
  });
}));

/* POST /api/mess/feedback   body: { meal, rating (1-5), comment }   (students only) */
app.post('/api/mess/feedback', auth, only('student'), wrap(async (req, res) => {
  const meal = clean(req.body.meal), comment = clean(req.body.comment), rating = req.body.rating;
  if (!MEAL_NAMES.includes(meal)) return res.status(400).json({ error: 'Choose a valid meal' });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return res.status(400).json({ error: 'Rating must be 1 to 5 stars' });
  if (!comment || comment.length > 240) return res.status(400).json({ error: 'Write a comment (max 240 characters)' });
  await run('INSERT INTO mess_feedback (user_id,meal,rating,comment,created_at) VALUES (?,?,?,?,?)',
    [req.user.id, meal, rating, comment, Date.now()]);
  res.status(201).json({ ok: true });
}));

/* ---------------------------------------------------------------------
   ROUTES: EVENTS
   Everyone logged in can read events.
   Teachers and students from 2nd year onwards can post and edit events. 1st-year students can only read.
   Delete: teachers can delete any event; a student can delete only the events they posted.
   --------------------------------------------------------------------- */
const EVENT_CATS = ['Tech', 'Cultural', 'Sports', 'Academic', 'Social'];
const SEED_EVENTS = [
  ['e1','Academic','Mid-semester exam timetable released',-1,'All day','Academic portal','Academic Office','The timetable for all first-year courses is now on the academic portal. Check your paper dates and seating notices before Friday.'],
  ['e2','Tech','Hackathon kickoff: 24-hour build',2,'6:00 pm','Innovation Lab','Coding Club','Teams of up to four. Bring a laptop and an idea. Problem statements are revealed at the kickoff and food is provided.'],
  ['e3','Sports','Inter-hostel football league, round 1',4,'4:30 pm','Main ground','Sports Council','Round 1 fixtures are pinned outside the sports room. Each hostel must submit its squad list by noon on match day.'],
  ['e4','Cultural','Open mic night',6,'7:00 pm','Amphitheatre','Cultural Committee','Music, poetry, stand-up or anything else in under five minutes. Sign up at the committee desk near the mess.'],
  ['e5','Tech','Guest lecture: how chips get designed',9,'11:00 am','Seminar hall','Electronics Society','An industry engineer walks through the flow from idea to silicon. Open to all years, with a Q and A at the end.'],
  ['e6','Social','Blood donation camp',12,'10:00 am','Health centre','Student Welfare','Carry your college ID. Donors get a certificate and refreshments. Walk-ins are welcome until 3 pm.']
];

/* The starting events are saved the first time the server runs; their dates are set relative to today. */
async function seedEvents() {
  const { n } = await get('SELECT COUNT(*) AS n FROM events');
  if (n > 0) return;
  for (const [, cat, title, off, time, venue, org, desc] of SEED_EVENTS) {
    const d = new Date(); d.setDate(d.getDate() + off);
    const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    await run('INSERT INTO events (category,title,date,time,venue,org,description,created_at) VALUES (?,?,?,?,?,?,?,?)',
      [cat, title, iso, time, venue, org, desc, Date.now()]);
  }
}

/* Who may post/edit? Read from the DATABASE (not from the browser), so it cannot be faked. */
async function canEditEvents(userId) {
  const u = await get('SELECT role, year FROM users WHERE id = ?', [userId]);
  return !!u && (u.role === 'teacher' || (u.role === 'student' && u.year >= 2));
}
const eventEditor = async (req, res, next) => {
  try {
    if (await canEditEvents(req.user.id)) return next();
    res.status(403).json({ error: 'Only teachers and students from 2nd year onwards can post or edit events' });
  } catch (e) { console.error(e); res.status(500).json({ error: 'Server error' }); }
};

/* Checks the form fields; returns { e } if fine or { error } if not. */
function checkEvent(b) {
  const e = { cat: clean(b.cat), title: clean(b.title), date: clean(b.date), time: clean(b.time),
              venue: clean(b.venue), org: clean(b.org), desc: clean(b.desc) };
  if (!EVENT_CATS.includes(e.cat)) return { error: 'Choose a category' };
  if (!e.title || e.title.length > 100) return { error: 'Enter a title (max 100 characters)' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date) || isNaN(Date.parse(e.date))) return { error: 'Choose a valid date' };
  if (!e.time || e.time.length > 20) return { error: 'Enter the time, like 6:00 pm (max 20 characters)' };
  if (!e.venue || e.venue.length > 60) return { error: 'Enter the venue (max 60 characters)' };
  if (!e.org || e.org.length > 60) return { error: 'Enter who is organising it (max 60 characters)' };
  if (!e.desc || e.desc.length > 400) return { error: 'Enter the details (max 400 characters)' };
  return { e };
}

/* GET /api/events   -> all events. canDelete tells the website whether to show the Delete button. */
app.get('/api/events', auth, wrap(async (req, res) => {
  const rows = await all('SELECT * FROM events ORDER BY date ASC, id ASC');
  res.json(rows.map(r => ({
    id: r.id, cat: r.category, title: r.title, date: r.date, time: r.time, venue: r.venue, org: r.org, desc: r.description,
    canDelete: req.user.role === 'teacher' || r.created_by === req.user.id
  })));
}));

/* POST /api/events   body: { cat, title, date, time, venue, org, desc } */
app.post('/api/events', auth, eventEditor, wrap(async (req, res) => {
  const v = checkEvent(req.body);
  if (v.error) return res.status(400).json({ error: v.error });
  const e = v.e;
  const r = await run('INSERT INTO events (category,title,date,time,venue,org,description,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
    [e.cat, e.title, e.date, e.time, e.venue, e.org, e.desc, req.user.id, Date.now()]);
  res.status(201).json({ id: r.lastID });
}));

/* PATCH /api/events/:id   body: same fields as POST */
app.patch('/api/events/:id', auth, eventEditor, wrap(async (req, res) => {
  const ev = await get(
    'SELECT id, created_by FROM events WHERE id = ?',
    [req.params.id]
  );

  if (!ev) {
    return res.status(404).json({ error: 'Event not found' });
  }

  if (!(req.user.role === 'teacher' || ev.created_by === req.user.id)) {
    return res.status(403).json({
      error: 'You can only edit events you created'
    });
  }

  const v = checkEvent(req.body);
  if (v.error) return res.status(400).json({ error: v.error });

  const e = v.e;

  await run(
    'UPDATE events SET category=?, title=?, date=?, time=?, venue=?, org=?, description=? WHERE id=?',
    [e.cat, e.title, e.date, e.time, e.venue, e.org, e.desc, req.params.id]
  );

  res.json({ ok: true });
}));
/* DELETE /api/events/:id   (a teacher, or the student who posted it) */
app.delete('/api/events/:id', auth, wrap(async (req, res) => {
  const ev = await get('SELECT * FROM events WHERE id = ?', [req.params.id]);
  if (!ev) return res.status(404).json({ error: 'Event not found' });
  if (!(req.user.role === 'teacher' || ev.created_by === req.user.id)) return res.status(403).json({ error: 'Only a teacher or the person who posted it can delete this event' });
  await run('DELETE FROM events WHERE id = ?', [ev.id]);
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------------
   SHOW THE WEBSITE at http://localhost:3000
   Only these 4 files are shared, so campus.db and server.js can never be downloaded.
   --------------------------------------------------------------------- */
const SITE = path.join(__dirname, '..');
app.get('/', (req, res) => res.sendFile(path.join(SITE, 'index.html')));
['index.html', 'style.css', 'script.js', 'logo.png'].forEach(f =>
  app.get('/' + f, (req, res) => res.sendFile(path.join(SITE, f))));

/* ---------------------------------------------------------------------
   ROUTES: LOST AND FOUND
   Students post and read. Only the poster can mark an item as returned.
   Delete: the poster, or any teacher (to remove bad posts).
   --------------------------------------------------------------------- */
/* GET /api/lost   -> all posts, newest first (max 200) */
app.get('/api/lost', auth, only('student', 'teacher'), wrap(async (req, res) => {
  const rows = await all('SELECT * FROM lost_items ORDER BY id DESC LIMIT 200');
  res.json(rows.map(r => ({
    id: r.id, type: r.type, title: r.title, desc: r.description, place: r.place, date: r.date,
    contact: r.contact, img: r.img || null, resolved: !!r.resolved, ts: r.created_at,
    mine: r.user_id === req.user.id, canDelete: r.user_id === req.user.id || req.user.role === 'teacher'
  })));
}));

/* POST /api/lost   body: { type, title, desc, place, date, contact, img? }   (students only) */
app.post('/api/lost', auth, only('student'), wrap(async (req, res) => {
  const b = req.body, type = clean(b.type), title = clean(b.title), desc = clean(b.desc),
        place = clean(b.place), date = clean(b.date), contact = clean(b.contact);
  let img = b.img;
  if (!['lost', 'found'].includes(type)) return res.status(400).json({ error: 'Choose lost or found' });
  if (!title || title.length > 80) return res.status(400).json({ error: 'Enter what the item is (max 80 characters)' });
  if (!desc || desc.length > 400) return res.status(400).json({ error: 'Describe the item (max 400 characters)' });
  if (!place || place.length > 80) return res.status(400).json({ error: 'Enter the place (max 80 characters)' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return res.status(400).json({ error: 'Choose a valid date' });
  if (!contact || contact.length > 100) return res.status(400).json({ error: 'Enter how to contact you (max 100 characters)' });
  if (img) {
    if (typeof img !== 'string' || img.length > 300000 || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img))
      return res.status(400).json({ error: 'That photo is not valid or is too large' });
  } else img = null;
  const r = await run('INSERT INTO lost_items (user_id,type,title,description,place,date,contact,img,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
    [req.user.id, type, title, desc, place, date, contact, img, Date.now()]);
  res.status(201).json({ id: r.lastID });
}));

/* PATCH /api/lost/:id   body: { resolved: true }   (the student who posted it) */
app.patch('/api/lost/:id', auth, only('student'), wrap(async (req, res) => {
  const it = await get('SELECT * FROM lost_items WHERE id = ?', [req.params.id]);
  if (!it) return res.status(404).json({ error: 'Post not found' });
  if (it.user_id !== req.user.id) return res.status(403).json({ error: 'Only the person who posted this can mark it as returned' });
  await run('UPDATE lost_items SET resolved = 1 WHERE id = ?', [it.id]);
  res.json({ ok: true });
}));

/* DELETE /api/lost/:id   (the poster, or a teacher) */
app.delete('/api/lost/:id', auth, wrap(async (req, res) => {
  const it = await get('SELECT * FROM lost_items WHERE id = ?', [req.params.id]);
  if (!it) return res.status(404).json({ error: 'Post not found' });
  if (!(req.user.role === 'teacher' || it.user_id === req.user.id)) return res.status(403).json({ error: 'Only the person who posted this or a teacher can delete it' });
  await run('DELETE FROM lost_items WHERE id = ?', [it.id]);
  res.json({ ok: true });
}));

/* ---------------------------------------------------------------------
   ROUTES: CLUBS
   Everyone signed in can READ. Only the head of a club can change that club
   (the Atharv head also manages every sport inside Atharv). The SERVER checks this
   from the database, so the browser cannot fake it.
   --------------------------------------------------------------------- */
const clubReader = only('student', 'teacher', 'clubhead');
const POSITIONS = ['Head', 'Co-head', 'Core member', 'Member'];
const loadClub = slug => get('SELECT * FROM clubs WHERE slug = ?', [slug]);
async function canEditClub(userId, club) {
  const u = await get('SELECT role, club FROM users WHERE id = ?', [userId]);
  return !!u && u.role === 'clubhead' && !!u.club && (u.club === club.slug || u.club === club.parent_slug);
}
/* clubEditor: runs after auth on every club change. Finds the club and checks the user is its head. */
const clubEditor = async (req, res, next) => {
  try {
    const club = await loadClub(req.params.slug);
    if (!club) return res.status(404).json({ error: 'Club not found' });
    if (!(await canEditClub(req.user.id, club))) return res.status(403).json({ error: 'Only the head of this club can make changes' });
    req.club = club; next();
  } catch (e) { console.error(e); res.status(500).json({ error: 'Server error' }); }
};
const clubImg = img => typeof img === 'string' && img.length <= 300000 && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img);

/* GET /api/clubs   -> every club with its post and member counts (for the club lists) */
app.get('/api/clubs', auth, clubReader, wrap(async (req, res) => {
  const rows = await all('SELECT * FROM clubs ORDER BY sort, id');
  const posts = await all('SELECT club_slug, COUNT(*) AS n, MAX(created_at) AS ts FROM club_posts GROUP BY club_slug');
  const members = await all('SELECT club_slug, COUNT(*) AS n FROM club_members GROUP BY club_slug');
  const p = Object.fromEntries(posts.map(r => [r.club_slug, r])), m = Object.fromEntries(members.map(r => [r.club_slug, r.n]));
  res.json(rows.map(c => ({ slug: c.slug, name: c.name, full: c.full_name, kind: c.kind, parent: c.parent_slug,
    posts: p[c.slug] ? p[c.slug].n : 0, last: p[c.slug] ? p[c.slug].ts : null, members: m[c.slug] || 0 })));
}));

/* GET /api/clubs/:slug   -> one club: about, head, announcements, gallery, members, sports (Atharv) */
app.get('/api/clubs/:slug', auth, clubReader, wrap(async (req, res) => {
  const c = await loadClub(req.params.slug);
  if (!c) return res.status(404).json({ error: 'Club not found' });
  const head = await get("SELECT name FROM users WHERE role = 'clubhead' AND club = ?", [c.parent_slug || c.slug]);
  const posts = await all('SELECT * FROM club_posts WHERE club_slug = ? ORDER BY created_at DESC, id DESC', [c.slug]);
  const gallery = await all('SELECT * FROM club_gallery WHERE club_slug = ? ORDER BY id DESC', [c.slug]);
  const members = await all(`SELECT * FROM club_members WHERE club_slug = ?
    ORDER BY CASE position WHEN 'Head' THEN 0 WHEN 'Co-head' THEN 1 WHEN 'Core member' THEN 2 ELSE 3 END, name COLLATE NOCASE`, [c.slug]);
  const sports = await all(`SELECT slug, name,
    (SELECT COUNT(*) FROM club_posts p WHERE p.club_slug = clubs.slug) AS posts,
    (SELECT COUNT(*) FROM club_members m WHERE m.club_slug = clubs.slug) AS members
    FROM clubs WHERE parent_slug = ? ORDER BY sort`, [c.slug]);
  const parent = c.parent_slug ? await get('SELECT slug, name FROM clubs WHERE slug = ?', [c.parent_slug]) : null;
  res.json({
    club: { slug: c.slug, name: c.name, full: c.full_name, kind: c.kind, about: c.about, parent, head: head ? head.name : null, canEdit: await canEditClub(req.user.id, c) },
    posts: posts.map(r => ({ id: r.id, title: r.title, body: r.body, ts: r.created_at })),
    gallery: gallery.map(r => ({ id: r.id, caption: r.caption, img: r.img, ts: r.created_at })),
    members: members.map(r => ({ id: r.id, name: r.name, year: r.year, position: r.position })),
    sports
  });
}));

/* PATCH /api/clubs/:slug   body: { about, headName? }   (the club head) */
app.patch('/api/clubs/:slug', auth, clubEditor, wrap(async (req, res) => {
  const about = clean(req.body.about);
  if (about.length > 400) return res.status(400).json({ error: 'The about text can be at most 400 characters' });
  if (req.body.headName !== undefined && !req.club.parent_slug) {
    const n = clean(req.body.headName);
    if (n.length < 2 || n.length > 60) return res.status(400).json({ error: 'Enter the head\'s name (2 to 60 characters)' });
    await run("UPDATE users SET name = ? WHERE role = 'clubhead' AND club = ?", [n, req.club.slug]);
  }
  await run('UPDATE clubs SET about = ? WHERE slug = ?', [about, req.club.slug]);
  res.json({ ok: true });
}));

/* ANNOUNCEMENTS:  POST /api/clubs/:slug/posts   PATCH|DELETE /api/clubs/:slug/posts/:id   body: { title, body } */
function checkClubPost(b) {
  const title = clean(b.title), body = clean(b.body);
  if (!title || title.length > 100) return { error: 'Enter a title (max 100 characters)' };
  if (!body || body.length > 600) return { error: 'Enter the announcement (max 600 characters)' };
  return { title, body };
}
app.post('/api/clubs/:slug/posts', auth, clubEditor, wrap(async (req, res) => {
  const v = checkClubPost(req.body); if (v.error) return res.status(400).json({ error: v.error });
  const r = await run('INSERT INTO club_posts (club_slug,title,body,created_by,created_at) VALUES (?,?,?,?,?)', [req.club.slug, v.title, v.body, req.user.id, Date.now()]);
  res.status(201).json({ id: r.lastID });
}));
app.patch('/api/clubs/:slug/posts/:id', auth, clubEditor, wrap(async (req, res) => {
  if (!(await get('SELECT id FROM club_posts WHERE id = ? AND club_slug = ?', [req.params.id, req.club.slug]))) return res.status(404).json({ error: 'Announcement not found' });
  const v = checkClubPost(req.body); if (v.error) return res.status(400).json({ error: v.error });
  await run('UPDATE club_posts SET title = ?, body = ? WHERE id = ?', [v.title, v.body, req.params.id]);
  res.json({ ok: true });
}));
app.delete('/api/clubs/:slug/posts/:id', auth, clubEditor, wrap(async (req, res) => {
  const r = await run('DELETE FROM club_posts WHERE id = ? AND club_slug = ?', [req.params.id, req.club.slug]);
  if (!r.changes) return res.status(404).json({ error: 'Announcement not found' });
  res.json({ ok: true });
}));

/* GALLERY:  POST /api/clubs/:slug/gallery   body: { caption?, img }   DELETE /api/clubs/:slug/gallery/:id   (max 20 photos per club) */
app.post('/api/clubs/:slug/gallery', auth, clubEditor, wrap(async (req, res) => {
  const caption = clean(req.body.caption);
  if (caption.length > 80) return res.status(400).json({ error: 'The caption can be at most 80 characters' });
  if (!clubImg(req.body.img)) return res.status(400).json({ error: 'Choose a valid photo (JPG, PNG or WebP, not too large)' });
  const { n } = await get('SELECT COUNT(*) AS n FROM club_gallery WHERE club_slug = ?', [req.club.slug]);
  if (n >= 20) return res.status(400).json({ error: 'The gallery is full (20 photos). Delete one to add another.' });
  const r = await run('INSERT INTO club_gallery (club_slug,caption,img,created_at) VALUES (?,?,?,?)', [req.club.slug, caption, req.body.img, Date.now()]);
  res.status(201).json({ id: r.lastID });
}));
app.delete('/api/clubs/:slug/gallery/:id', auth, clubEditor, wrap(async (req, res) => {
  const r = await run('DELETE FROM club_gallery WHERE id = ? AND club_slug = ?', [req.params.id, req.club.slug]);
  if (!r.changes) return res.status(404).json({ error: 'Photo not found' });
  res.json({ ok: true });
}));

/* MEMBERS:  POST /api/clubs/:slug/members   PATCH|DELETE /api/clubs/:slug/members/:id   body: { name, year (1-4), position } */
function checkClubMember(b) {
  const name = clean(b.name), year = b.year, position = clean(b.position);
  if (name.length < 2 || name.length > 60) return { error: 'Enter the name (2 to 60 characters)' };
  if (![1, 2, 3, 4].includes(year)) return { error: 'Choose the year of study (1st to 4th year)' };
  if (!POSITIONS.includes(position)) return { error: 'Choose a valid position' };
  return { name, year, position };
}
app.post('/api/clubs/:slug/members', auth, clubEditor, wrap(async (req, res) => {
  const v = checkClubMember(req.body); if (v.error) return res.status(400).json({ error: v.error });
  const { n } = await get('SELECT COUNT(*) AS n FROM club_members WHERE club_slug = ?', [req.club.slug]);
  if (n >= 200) return res.status(400).json({ error: 'The member list is full (200 people)' });
  const r = await run('INSERT INTO club_members (club_slug,name,year,position,created_at) VALUES (?,?,?,?,?)', [req.club.slug, v.name, v.year, v.position, Date.now()]);
  res.status(201).json({ id: r.lastID });
}));
app.patch('/api/clubs/:slug/members/:id', auth, clubEditor, wrap(async (req, res) => {
  if (!(await get('SELECT id FROM club_members WHERE id = ? AND club_slug = ?', [req.params.id, req.club.slug]))) return res.status(404).json({ error: 'Member not found' });
  const v = checkClubMember(req.body); if (v.error) return res.status(400).json({ error: v.error });
  await run('UPDATE club_members SET name = ?, year = ?, position = ? WHERE id = ?', [v.name, v.year, v.position, req.params.id]);
  res.json({ ok: true });
}));
app.delete('/api/clubs/:slug/members/:id', auth, clubEditor, wrap(async (req, res) => {
  const r = await run('DELETE FROM club_members WHERE id = ? AND club_slug = ?', [req.params.id, req.club.slug]);
  if (!r.changes) return res.status(404).json({ error: 'Member not found' });
  res.json({ ok: true });
}));

/* Unknown /api addresses get a clean JSON error */
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

/* START */
setupDatabase().then(seedStaff).then(seedMenu).then(seedEvents).then(seedClubs).then(() => {
  app.listen(PORT, () => console.log(`Server running at http://localhost:${PORT}`));
}).catch(e => { console.error('Could not start:', e); process.exit(1); });
