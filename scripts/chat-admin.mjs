import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { chatDatabase, transaction } from '../api/_lib/chat-db.js';
import { hashOperatorPassword, isOperatorName } from '../api/_lib/operator-auth.js';

const [action, username] = process.argv.slice(2);
const db = chatDatabase();
if (!db) {
  console.error('Imposta CHAT_DATABASE_URL nell’ambiente.');
  process.exit(1);
}

try {
  if (action === 'migrate') {
    await db.query(await readFile(new URL('../db/chat.sql', import.meta.url), 'utf8'));
    console.log('Schema chat pronto.');
  } else if (action === 'operator' && isOperatorName(username)) {
    const password = randomBytes(24).toString('base64url');
    const hash = await hashOperatorPassword(password);
    await transaction(db, async tx => {
      await tx.query(`INSERT INTO menini_operators(username, password_hash) VALUES ($1, $2)
        ON CONFLICT (username) DO UPDATE SET password_hash = excluded.password_hash,
        enabled = true, failed_attempts = 0, locked_until = NULL`, [username, hash]);
      await tx.query('DELETE FROM menini_operator_sessions WHERE username = $1', [username]);
    });
    console.log(`Operatore ${username}. Password da consegnare tramite un canale sicuro: ${password}`);
  } else if (action === 'disable' && isOperatorName(username)) {
    await transaction(db, async tx => {
      await tx.query('UPDATE menini_operators SET enabled = false WHERE username = $1', [username]);
      await tx.query('DELETE FROM menini_operator_sessions WHERE username = $1', [username]);
    });
    console.log('Accesso operatore disattivato.');
  } else if (action === 'purge' && /^\d{1,5}$/.test(process.env.CHAT_RETENTION_DAYS ?? '') && Number(process.env.CHAT_RETENTION_DAYS) > 0) {
    const result = await db.query(`DELETE FROM menini_chat_threads
      WHERE updated_at < now() - ($1::integer * interval '1 day')`, [Number(process.env.CHAT_RETENTION_DAYS)]);
    console.log(`Conversazioni scadute eliminate: ${result.rowCount}`);
  } else {
    console.error('Comandi: migrate, operator <nome>, disable <nome>, purge con CHAT_RETENTION_DAYS.');
    process.exitCode = 1;
  }
} catch {
  console.error('Operazione chat fallita. Verifica database e schema.');
  process.exitCode = 1;
} finally {
  await db.end();
}
