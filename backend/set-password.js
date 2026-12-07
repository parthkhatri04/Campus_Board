const path = require('path');
const Database = require('better-sqlite3');
const bcrypt = require('bcrypt');

const username = process.argv[2];

if (!username) {
  console.error('Usage: node set-password.js <username>');
  process.exit(1);
}

function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;

    if (!stdin.isTTY || typeof stdin.setRawMode !== 'function') {
      reject(new Error('Run this utility in an interactive terminal.'));
      return;
    }

    let password = '';
    let finished = false;

    function cleanup() {
      if (finished) return;
      finished = true;
      stdin.removeListener('data', onData);
      stdin.setRawMode(false);
      stdin.pause();
      process.stdout.write('\n');
    }

    function onData(chunk) {
      for (const byte of chunk) {
        if (byte === 3) {
          cleanup();
          reject(new Error('Operation cancelled.'));
          return;
        }

        if (byte === 13 || byte === 10) {
          cleanup();
          resolve(password);
          return;
        }

        if (byte === 8 || byte === 127) {
          password = password.slice(0, -1);
          continue;
        }

        if (byte >= 32 && byte <= 126) {
          password += String.fromCharCode(byte);
        }
      }
    }

    process.stdout.write(prompt);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.on('data', onData);
  });
}

async function main() {
  let db;

  try {
    const password = await readHidden('Enter new password (12+ characters): ');
    const confirmation = await readHidden('Confirm new password: ');

    if (password.length < 12) {
      throw new Error('Password must contain at least 12 characters.');
    }

    if (password !== confirmation) {
      throw new Error('Passwords do not match.');
    }

    db = new Database(
      process.env.DB_PATH || path.join(__dirname, 'campus.db')
    );

    const hash = await bcrypt.hash(password, 12);

    const result = db.prepare(
      'UPDATE users SET password_hash = ? WHERE login_id = ?'
    ).run(hash, username);

    if (result.changes === 0) {
      console.log(`No account found for username: ${username}`);
    } else {
      console.log(`Password successfully changed for: ${username}`);
    }
  } finally {
    if (db) db.close();
  }
}

main().catch(error => {
  console.error('Password update failed:', error.message);
  process.exitCode = 1;
});
