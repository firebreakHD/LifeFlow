import webPush from './vendor/web-push.cjs';
import { db } from './db.js';
import { HttpError } from './auth.js';

const audienceHosts = new Set([
  'fcm.googleapis.com', 'updates.push.services.mozilla.com', 'web.push.apple.com',
]);
const pushText = {
  accepted: 'Ein Spieler hat eine Mission angenommen.',
  completed: 'Ein Spieler hat eine Mission abgeschlossen.',
  reopened: 'Ein Spieler hat eine Mission wieder geöffnet.',
  step_checked: 'Ein Spieler hat einen Checklistenpunkt erledigt.',
};

let identity;
function vapidIdentity() {
  if (identity) return identity;
  let stored = db.prepare('SELECT public_key, private_key FROM push_identity WHERE id=1').get();
  if (!stored) {
    const pair = webPush.generateVAPIDKeys();
    db.prepare('INSERT OR IGNORE INTO push_identity VALUES (1, ?, ?)').run(pair.publicKey, pair.privateKey);
    stored = db.prepare('SELECT public_key, private_key FROM push_identity WHERE id=1').get();
  }
  identity = {subject: 'https://github.com/firebreakHD/LifeFlow', publicKey: stored.public_key,
    privateKey: stored.private_key};
  return identity;
}

function allowedEndpoint(value) {
  if (typeof value !== 'string' || value.length > 2000) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.port && !url.username && !url.password && !url.hash &&
      (audienceHosts.has(url.hostname) || url.hostname.endsWith('.push.apple.com') ||
        url.hostname.endsWith('.notify.windows.com'));
  } catch {
    return false;
  }
}

function validKey(value, size) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]+$/.test(value) &&
    value.length === Math.ceil(size * 8 / 6) && Buffer.from(value, 'base64url').length === size;
}

export function getPushKey() {
  return vapidIdentity().publicKey;
}

export function saveDevice(user, input) {
  const {endpoint, keys} = input;
  if (!allowedEndpoint(endpoint) || !validKey(keys?.p256dh, 65) || !validKey(keys?.auth, 16) ||
      Buffer.from(keys.p256dh, 'base64url')[0] !== 4) {
    throw new HttpError(400, 'Dieser Push-Dienst oder Geräte-Schlüssel wird nicht unterstützt.');
  }
  const transfer = db.prepare('SELECT user_id FROM push_devices WHERE endpoint=?').get(endpoint);
  if (transfer && transfer.user_id !== user.id) {
    throw new HttpError(409, 'Melde Push auf diesem Gerät zuerst beim bisherigen Konto ab.');
  }
  if (!transfer && db.prepare('SELECT count(*) AS total FROM push_devices WHERE user_id=?').get(user.id).total >= 20) {
    throw new HttpError(409, 'Für dieses Konto sind bereits 20 Geräte angemeldet.');
  }
  db.prepare(`INSERT INTO push_devices (endpoint, user_id, p256dh, secret) VALUES (?, ?, ?, ?)
    ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh, secret=excluded.secret`)
    .run(endpoint, user.id, keys.p256dh, keys.auth);
}

export function hasDevice(user, endpoint) {
  return typeof endpoint === 'string' &&
    Boolean(db.prepare('SELECT 1 FROM push_devices WHERE endpoint=? AND user_id=?').get(endpoint, user.id));
}

export function removeDevice(user, endpoint) {
  if (typeof endpoint === 'string') {
    db.prepare('DELETE FROM push_devices WHERE endpoint=? AND user_id=?').run(endpoint, user.id);
  }
}

export function startPushDelivery() {
  let delivering = false;
  const timer = setInterval(async () => {
    if (delivering) return;
    delivering = true;
    try {
      const now = Date.now();
      db.prepare(`DELETE FROM push_deliveries WHERE EXISTS
        (SELECT 1 FROM mission_events WHERE id=push_deliveries.event_id AND created_at<?)`)
        .run(new Date(now - 12 * 60 * 60 * 1000).toISOString());
      const jobs = db.prepare(`SELECT d.event_id, d.attempts, d.endpoint, p.p256dh, p.secret, e.kind
        FROM push_deliveries d JOIN push_devices p ON p.endpoint=d.endpoint
        JOIN mission_events e ON e.id=d.event_id WHERE d.next_at<=?
        ORDER BY d.next_at, d.event_id LIMIT 8`).all(now);
      for (const job of jobs) {
        const finish = () => db.prepare('DELETE FROM push_deliveries WHERE event_id=? AND endpoint=?')
          .run(job.event_id, job.endpoint);
        if (!allowedEndpoint(job.endpoint)) { finish(); continue; }
        try {
          await webPush.sendNotification(
            {endpoint: job.endpoint, keys: {p256dh: job.p256dh, auth: job.secret}},
            JSON.stringify({body: pushText[job.kind], id: job.event_id}),
            {vapidDetails: vapidIdentity(), TTL: 3600, timeout: 5000},
          );
          finish();
        } catch (error) {
          if ([404, 410].includes(error.statusCode)) {
            db.prepare('DELETE FROM push_devices WHERE endpoint=?').run(job.endpoint);
          } else if (job.attempts >= 3 || (error.statusCode && error.statusCode < 500 && error.statusCode !== 429)) {
            finish();
          } else {
            db.prepare('UPDATE push_deliveries SET attempts=attempts+1, next_at=? WHERE event_id=? AND endpoint=?')
              .run(Date.now() + 30_000 * (2 ** job.attempts), job.event_id, job.endpoint);
          }
        }
      }
    } catch (error) {
      console.error('[LifeFlow] Push-Warteschlange: ' + error.name);
    } finally {
      delivering = false;
    }
  }, 4000);
  timer.unref();
}
