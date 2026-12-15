import { randomBytes } from 'node:crypto';
import { getPatientApiConfig } from '../api/_lib/patient-gateway.js';
import { createLogixChatStore } from '../api/_lib/logix-chat-store.js';
import { hashOperatorPassword, isOperatorName } from '../api/_lib/operator-auth.js';

const [action, arg] = process.argv.slice(2);
const env = {
  ...process.env,
  PATIENT_SITE_ORIGIN: process.env.PATIENT_SITE_ORIGIN || 'https://cli.local.invalid',
  PATIENT_SESSION_SECRET: process.env.PATIENT_SESSION_SECRET || '0'.repeat(32),
};
const config = getPatientApiConfig({ env });
if (!config) {
  console.error('Imposta LOGIX_API_TOKEN (e opzionalmente PATIENT_API_BASE_URL / PATIENT_API_PROXY_SECRET) nell’ambiente.');
  process.exit(1);
}

const store = createLogixChatStore(config);

async function clearUserSessions(username) {
  const sessions = await store.listOperatorSessions();
  await Promise.all(
    sessions.filter(s => s.Username === username).map(s => store.deleteOperatorSession(s.TokenHash)),
  );
}

try {
  if (action === 'operator' && isOperatorName(arg)) {
    const password = randomBytes(24).toString('base64url');
    const hash = await hashOperatorPassword(password);
    const existing = await store.getOperator(arg);
    if (!existing) {
      const created = await store.createOperator({ Username: arg, PasswordHash: hash, Enabled: true });
      if (created.status !== 201 && created.status !== 200) throw new Error('Creazione operatore fallita');
    } else {
      await store.updateOperator(arg, {
        PasswordHash: hash,
        Enabled: true,
        FailedAttempts: 0,
        LockedUntil: null,
      });
    }
    await clearUserSessions(arg);
    console.log(`Operatore ${arg} pronto su Logix.`);
    console.log(`Password da consegnare tramite un canale sicuro: ${password}`);
    console.log(`Voce da inserire in CHAT_OPERATOR_HASHES su Vercel:\n  "${arg}": "${hash}"`);
  } else if (action === 'disable' && isOperatorName(arg)) {
    const existing = await store.getOperator(arg);
    if (!existing) {
      console.error(`Operatore ${arg} non trovato su Logix.`);
      process.exitCode = 1;
    } else {
      await store.updateOperator(arg, {
        PasswordHash: '',
        Enabled: false,
        FailedAttempts: Number(existing.FailedAttempts ?? 0),
        LockedUntil: existing.LockedUntil ?? null,
      });
      await clearUserSessions(arg);
      console.log(`Accesso operatore ${arg} disattivato su Logix e sessioni rimosse.`);
    }
  } else if (action === 'purge') {
    const rawDays = arg ?? process.env.CHAT_RETENTION_DAYS ?? '60';
    if (!/^\d{1,5}$/.test(rawDays) || Number(rawDays) <= 0) {
      console.error('Specifica un numero di giorni valido (default 60).');
      process.exitCode = 1;
    } else {
      const result = await store.purgeOldThreads(Number(rawDays));
      console.log(`Pulizia thread oltre ${rawDays} giorni completata:`, JSON.stringify(result));
    }
  } else {
    console.error('Comandi: operator <username>, disable <username>, purge [giorni=60].');
    process.exitCode = 1;
  }
} catch (error) {
  console.error('Operazione chat fallita:', error?.message ?? 'errore sconosciuto');
  process.exitCode = 1;
}
