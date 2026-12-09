import { randomUUID } from 'node:crypto';
import { HttpError } from './auth.js';
import { db, transaction } from './db.js';
import { recordMissionEvent } from './notifications.js';
import { categoryLabels, missionCategory } from './public/categories.js';

const fields = `id, title, description, address, cat, place_category, lat, lng, date, time, status,
  created_at, updated_at, creator_id, recipient_id,
  (SELECT username FROM users WHERE users.id=quests.recipient_id) AS recipient_name`;
const transitions = {open: 'active', active: 'done', done: 'open'};

export function listMissions(user) {
  return db.prepare(`SELECT ${fields} FROM quests WHERE household_id=? AND (recipient_id=? OR creator_id=?)
    ORDER BY created_at DESC, id`).all(user.household_id, user.id, user.id);
}

function text(value, field, max, required = false) {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) {
    throw new HttpError(400, field + ' ist ungültig.');
  }
  return value.trim();
}

function values(input) {
  const title = text(input.title, 'Auftrag', 80, true);
  const description = text(input.description, 'Beschreibung', 500);
  const address = text(input.address, 'Adresse', 512);
  const {lat, lng} = input;
  if (!Number.isFinite(lat) || Math.abs(lat) > 85.05113 || !Number.isFinite(lng) || Math.abs(lng) > 180) {
    throw new HttpError(400, 'Die Zielkoordinaten sind ungültig.');
  }
  const date = text(input.date, 'Datum', 10);
  if (date && (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date)) {
    throw new HttpError(400, 'Das Datum ist ungültig.');
  }
  const time = text(input.time, 'Uhrzeit', 5);
  if (time && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new HttpError(400, 'Die Uhrzeit ist ungültig.');
  const placeCategory = input.placeCategory ?? 'other';
  if (!Object.hasOwn(categoryLabels, placeCategory)) throw new HttpError(400, 'Ungültige Ortskategorie.');
  return [title, description, address, missionCategory(placeCategory, title), placeCategory, lat, lng, date, time];
}

export function createMission(user, input) {
  if (user.role !== 'partner') throw new HttpError(403, 'Nur das Partnerkonto erstellt Aufträge.');
  const requestId = text(input.requestId, 'Anfrage-ID', 64, true);
  if (!/^[\w-]{16,64}$/.test(requestId)) throw new HttpError(400, 'Ungültige Anfrage-ID.');
  const mission = values(input);
  return transaction(() => {
    const existing = db.prepare(`SELECT ${fields} FROM quests WHERE creator_id=? AND request_key=?`)
      .get(user.id, requestId);
    if (existing) return existing;
    const recipient = db.prepare("SELECT id FROM users WHERE household_id=? AND role='player' AND id<>? AND id=?")
      .get(user.household_id, user.id, typeof input.recipientId === 'string' ? input.recipientId : '');
    if (!recipient) throw new HttpError(409, 'Wähle ein anderes Konto, das als Spieler aktiv ist.');
    const id = randomUUID();
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO quests
      (id, household_id, creator_id, title, description, address, cat, place_category, lat, lng, date, time,
        status, created_at, updated_at, request_key, recipient_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?)`)
      .run(id, user.household_id, user.id, ...mission, now, now, requestId, recipient.id);
    return db.prepare(`SELECT ${fields} FROM quests WHERE id=?`).get(id);
  });
}

export function updateMission(user, id, input) {
  return transaction(() => {
    const current = db.prepare('SELECT * FROM quests WHERE id=? AND household_id=?').get(id, user.household_id);
    if (!current || (current.creator_id !== user.id && current.recipient_id !== user.id)) {
      throw new HttpError(404, 'Mission wurde nicht gefunden.');
    }
    if (current.updated_at !== input.updatedAt) throw new HttpError(409, 'Die Mission wurde zwischenzeitlich geändert.');
    const now = new Date(Math.max(Date.now(), Date.parse(current.updated_at) + 1)).toISOString();
    if (user.role === 'player' && current.recipient_id === user.id) {
      if (transitions[current.status] !== input.status) throw new HttpError(409, 'Ungültiger Statuswechsel.');
      db.prepare('UPDATE quests SET status=?, updated_at=? WHERE id=?').run(input.status, now, id);
      recordMissionEvent(current, user, input.status, now);
    } else {
      if (user.role !== 'partner' || current.creator_id !== user.id) {
        throw new HttpError(403, 'Für diese Aktion brauchst du die passende Rolle für diese Mission.');
      }
      db.prepare(`UPDATE quests SET title=?, description=?, address=?, cat=?, place_category=?, lat=?, lng=?, date=?, time=?,
        updated_at=? WHERE id=?`).run(...values(input), now, id);
    }
    return db.prepare(`SELECT ${fields} FROM quests WHERE id=?`).get(id);
  });
}

export function removeMission(user, id) {
  if (user.role !== 'partner') throw new HttpError(403, 'Nur das Partnerkonto kann Missionen löschen.');
  if (!db.prepare('DELETE FROM quests WHERE id=? AND household_id=? AND creator_id=?')
    .run(id, user.household_id, user.id).changes) {
    throw new HttpError(404, 'Mission wurde nicht gefunden.');
  }
}
