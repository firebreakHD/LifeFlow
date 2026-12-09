import { db } from './db.js';
import { HttpError } from './auth.js';

const eventKinds = {active: 'accepted', done: 'completed', open: 'reopened', step_checked: 'step_checked'};
const pageSize = 25;

export function recordMissionEvent(mission, actor, status, now, detail = '') {
  const {lastInsertRowid} = db.prepare(`INSERT INTO mission_events
    (recipient_id, mission_id, mission_title, actor_name, kind, created_at, detail)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).run(
    mission.creator_id, mission.id, mission.title, actor.username, eventKinds[status], now, detail,
  );
  db.prepare(`INSERT INTO push_deliveries (event_id, endpoint, next_at)
    SELECT ?, endpoint, ? FROM push_devices WHERE user_id=?`)
    .run(lastInsertRowid, Date.now(), mission.creator_id);
}

export function unreadCount(user) {
  return db.prepare('SELECT count(*) AS total FROM mission_events WHERE recipient_id=? AND read_at IS NULL')
    .get(user.id).total;
}

export function notificationPage(user, query) {
  const before = query.has('before') ? Number(query.get('before')) : Number.MAX_SAFE_INTEGER;
  if (!Number.isSafeInteger(before) || before < 1) throw new HttpError(400, 'Ungültige Meldungsseite.');
  const rows = db.prepare(`SELECT id, mission_id, mission_title, actor_name, kind, created_at, read_at, detail
    FROM mission_events WHERE recipient_id=? AND id<? ORDER BY id DESC LIMIT ?`)
    .all(user.id, before, pageSize + 1);
  const items = rows.slice(0, pageSize);
  return {items, nextBefore: rows.length > pageSize ? items.at(-1).id : null, unread: unreadCount(user)};
}

export function readNotifications(user, through) {
  if (!Number.isSafeInteger(through) || through < 1) throw new HttpError(400, 'Ungültige Meldung.');
  db.prepare('UPDATE mission_events SET read_at=? WHERE recipient_id=? AND read_at IS NULL AND id<=?')
    .run(new Date().toISOString(), user.id, through);
  return {unread: unreadCount(user)};
}
