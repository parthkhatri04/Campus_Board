/* Change any account's password:   node set-password.js <username> <new password>
   Run it inside the backend folder (or set DB_PATH first). Restart not needed. */
const path = require('path');
const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');
const [, , user, pw] = process.argv;
if (!user || !pw || pw.length < 6) { console.log('Usage: node set-password.js <username> <new password, 6+ characters>'); process.exit(1); }
const db = new Database(process.env.DB_PATH || path.join(__dirname, 'campus.db'));
bcrypt.hash(pw, 10).then(h => {
  const info = db.prepare('UPDATE users SET password_hash = ? WHERE login_id = ?').run(h, user);
  console.log(info.changes ? 'Password changed for ' + user : 'No account named ' + user);
});
