import { db } from './db.js';
import { replacePassword } from './auth.js';

const username = process.argv[2];
const user = db.prepare('SELECT * FROM users WHERE username=?').get(username || '');
if (!user) {
  process.stderr.write('Kontoname fehlt oder ist unbekannt.\n');
  process.exitCode = 1;
} else {
  let password = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) {
    password += chunk;
    if (password.length > 202) throw new Error('Das Passwort ist zu lang.');
  }
  await replacePassword(user, password.replace(/\r?\n$/, ''));
  process.stdout.write('Passwort geändert und Sitzungen beendet.\n');
}
