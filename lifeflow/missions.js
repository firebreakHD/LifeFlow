import { randomUUID } from 'node:crypto';
import { HttpError } from './auth.js';
import { db, transaction } from './db.js';
import { recordMissionEvent } from './notifications.js';
import { localDay, missionInstant } from './mission-time.js';
import { categoryLabels, missionCategory } from './public/categories.js';

const fields = `id, title, description, address, cat, place_category, lat, lng, date, time, window_end, status,
  created_at, updated_at, creator_id, recipient_id, daily_root, daily_day,
  EXISTS(SELECT 1 FROM daily_rules WHERE root_id=quests.daily_root) AS daily_enabled,
  (SELECT username FROM users WHERE users.id=quests.recipient_id) AS recipient_name,
  (SELECT json_group_array(json_object('id', id, 'label', label, 'checked', checked) ORDER BY position)
    FROM mission_steps WHERE mission_id=quests.id) AS checklist`;
const transitions = {open: 'active', active: 'done', done: 'open'};
const clockPattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const clockMinutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

function windowBounds(row) {
  if (!row.window_end) return {window_start_at: '', window_end_at: ''};
  const start = missionInstant(row.date, row.time);
  let end = missionInstant(row.date, row.window_end);
  if (end <= start) {
    const duration = clockMinutes(row.window_end) - clockMinutes(row.time);
    end = new Date(Date.parse(start) + duration * 60_000).toISOString();
  }
  return {window_start_at: start, window_end_at: end};
}


function formatMission(row) {
  return {...row, ...windowBounds(row), daily_enabled: Boolean(row.daily_enabled), checklist: JSON.parse(row.checklist)};
}

function missionById(id) {
  return formatMission(db.prepare(`SELECT ${fields} FROM quests WHERE id=?`).get(id));
}

export function listMissions(user) {
  return db.prepare(`SELECT ${fields} FROM quests WHERE household_id=? AND (recipient_id=? OR creator_id=?)
    ORDER BY created_at DESC, id`).all(user.household_id, user.id, user.id).map(formatMission);
}

function text(value, field, max, required = false) {
  if (value === undefined && !required) return '';
  if (typeof value !== 'string' || value.length > max || (required && !value.trim())) {
    throw new HttpError(400, field + ' ist ungültig.');
  }
  return value.trim();
}

function values(input, fallbackDate = '') {
  const title = text(input.title, 'Auftrag', 80, true);
  const description = text(input.description, 'Beschreibung', 500);
  const address = text(input.address, 'Adresse', 512);
  const {lat, lng} = input;
  if (!Number.isFinite(lat) || Math.abs(lat) > 85.05113 || !Number.isFinite(lng) || Math.abs(lng) > 180) {
    throw new HttpError(400, 'Die Zielkoordinaten sind ungültig.');
  }
  let date = text(input.date, 'Datum', 10);
  if (date && (!/^[1-9]\d{3}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
      new Date(date).toISOString().slice(0, 10) !== date)) {
    throw new HttpError(400, 'Das Datum ist ungültig.');
  }
  const time = text(input.time, 'Uhrzeit', 5);
  const windowEnd = text(input.windowEnd, 'Ende des Zeitfensters', 5);
  if (time && !clockPattern.test(time)) throw new HttpError(400, 'Die Uhrzeit ist ungültig.');
  if (windowEnd && (!clockPattern.test(windowEnd) || !time || windowEnd <= time)) {
    throw new HttpError(400, 'Das Zeitfenster braucht eine Startzeit und eine spätere Endzeit am selben Tag.');
  }
  date ||= fallbackDate || (windowEnd ? localDay() : '');
  if (windowEnd && missionInstant(date, windowEnd) <= missionInstant(date, time)) {
    throw new HttpError(400, 'Die Zeitumstellung macht dieses Zeitfenster ungültig.');
  }
  const placeCategory = input.placeCategory ?? 'other';
  if (!Object.hasOwn(categoryLabels, placeCategory)) throw new HttpError(400, 'Ungültige Ortskategorie.');
  return [title, description, address, missionCategory(placeCategory, title), placeCategory, lat, lng, date, time, windowEnd];
}

function saveSteps(id, items) {
  if (items === undefined) return;
  if (!Array.isArray(items) || items.length > 12) throw new HttpError(400, 'Die Checkliste darf höchstens 12 Punkte haben.');
  const existing = new Map(db.prepare('SELECT * FROM mission_steps WHERE mission_id=?').all(id).map(row => [row.id, row]));
  const steps = items.map((item, position) => {
    if (!item || typeof item !== 'object') throw new HttpError(400, 'Ungültiger Checklistenpunkt.');
    const saved = existing.get(item.id);
    if (item.id && !saved) throw new HttpError(409, 'Die Checkliste wurde zwischenzeitlich geändert.');
    return {id: saved?.id || randomUUID(), label: text(item.label, 'Checklistenpunkt', 100, true),
      checked: saved?.checked ?? 0, position};
  });
  if (new Set(steps.map(step => step.id)).size !== steps.length) throw new HttpError(400, 'Doppelter Checklistenpunkt.');
  db.prepare('DELETE FROM mission_steps WHERE mission_id=?').run(id);
  const insert = db.prepare('INSERT INTO mission_steps VALUES (?, ?, ?, ?, ?)');
  for (const step of steps) insert.run(step.id, id, step.position, step.label, step.checked);
}

export function createMission(user, input) {
  if (user.role !== 'partner') throw new HttpError(403, 'Nur das Partnerkonto erstellt Aufträge.');
  const requestId = text(input.requestId, 'Anfrage-ID', 64, true);
  if (!/^[\w-]{16,64}$/.test(requestId)) throw new HttpError(400, 'Ungültige Anfrage-ID.');
  const daily = input.daily === true;
  const mission = values(input, daily ? localDay() : '');
  return transaction(() => {
    const existing = db.prepare('SELECT id FROM quests WHERE creator_id=? AND request_key=?')
      .get(user.id, requestId);
    if (existing) return missionById(existing.id);
    const recipient = db.prepare("SELECT id FROM users WHERE household_id=? AND role='player' AND id<>? AND id=?")
      .get(user.household_id, user.id, typeof input.recipientId === 'string' ? input.recipientId : '');
    if (!recipient) throw new HttpError(409, 'Wähle ein anderes Konto, das als Spieler aktiv ist.');
    const id = randomUUID();
    const now = new Date().toISOString();
    db.prepare(`INSERT INTO quests
      (id, household_id, creator_id, title, description, address, cat, place_category, lat, lng, date, time,
        window_end, status, created_at, updated_at, request_key, recipient_id, daily_root, daily_day)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?, ?)`)
      .run(id, user.household_id, user.id, ...mission, now, now, requestId, recipient.id,
        daily ? id : null, daily ? mission[7] : null);
    saveSteps(id, input.checklist);
    if (daily) db.prepare('INSERT INTO daily_rules VALUES (?)').run(id);
    return missionById(id);
  });
}

function accessibleMission(user, id) {
  const current = db.prepare('SELECT * FROM quests WHERE id=? AND household_id=?').get(id, user.household_id);
  if (!current || (current.creator_id !== user.id && current.recipient_id !== user.id)) {
    throw new HttpError(404, 'Mission wurde nicht gefunden.');
  }
  return current;
}

function nextRevision(current) {
  return new Date(Math.max(Date.now(), Date.parse(current.updated_at) + 1)).toISOString();
}

export function updateMission(user, id, input) {
  return transaction(() => {
    const current = accessibleMission(user, id);
    if (current.updated_at !== input.updatedAt) throw new HttpError(409, 'Die Mission wurde zwischenzeitlich geändert.');
    const now = nextRevision(current);
    if (user.role === 'player' && current.recipient_id === user.id) {
      if (transitions[current.status] !== input.status) throw new HttpError(409, 'Ungültiger Statuswechsel.');
      if (input.status === 'done' && db.prepare('SELECT 1 FROM mission_steps WHERE mission_id=? AND checked=0').get(id)) {
        throw new HttpError(409, 'Hake zuerst die offenen Punkte der Checkliste ab.');
      }
      db.prepare('UPDATE quests SET status=?, updated_at=? WHERE id=?').run(input.status, now, id);
      recordMissionEvent(current, user, input.status, now);
    } else {
      if (user.role !== 'partner' || current.creator_id !== user.id) {
        throw new HttpError(403, 'Für diese Aktion brauchst du die passende Rolle für diese Mission.');
      }
      // A generated instance keeps its calendar day. The template supplies its future times and steps.
      const fixedInput = current.daily_day ? {...input, date: current.daily_day} : input;
      db.prepare(`UPDATE quests SET title=?, description=?, address=?, cat=?, place_category=?, lat=?, lng=?, date=?, time=?,
        window_end=?, updated_at=? WHERE id=?`).run(...values(fixedInput), now, id);
      saveSteps(id, input.checklist);
    }
    return missionById(id);
  });
}

export function setMissionStep(user, id, stepId, input) {
  if (typeof input.checked !== 'boolean') throw new HttpError(400, 'Ungültiger Checklistenstatus.');
  return transaction(() => {
    const mission = accessibleMission(user, id);
    if (user.role !== 'player' || mission.recipient_id !== user.id || mission.status !== 'active') {
      throw new HttpError(403, 'Der zugewiesene Spieler kann Punkte nach der Annahme abhaken.');
    }
    const step = db.prepare('SELECT * FROM mission_steps WHERE id=? AND mission_id=?').get(stepId, id);
    if (!step) throw new HttpError(404, 'Checklistenpunkt wurde nicht gefunden.');
    if (Boolean(step.checked) === input.checked) return missionById(id);
    if (mission.updated_at !== input.updatedAt) throw new HttpError(409, 'Die Mission wurde zwischenzeitlich geändert.');
    const now = nextRevision(mission);
    db.prepare('UPDATE mission_steps SET checked=? WHERE id=?').run(Number(input.checked), stepId);
    db.prepare('UPDATE quests SET updated_at=? WHERE id=?').run(now, id);
    if (input.checked) recordMissionEvent(mission, user, 'step_checked', now, step.label);
    return missionById(id);
  });
}

export function stopDailyMission(user, id) {
  return transaction(() => {
    const mission = accessibleMission(user, id);
    if (user.role !== 'partner' || mission.creator_id !== user.id) throw new HttpError(403, 'Nur der Auftraggeber kann die Serie beenden.');
    if (mission.daily_root) db.prepare('DELETE FROM daily_rules WHERE root_id=?').run(mission.daily_root);
    return missionById(id);
  });
}

export function generateDailyMissions(timestamp = Date.now()) {
  const day = localDay(timestamp);
  const todayMissing = `SELECT q.* FROM daily_rules r JOIN quests q ON q.id=r.root_id
    JOIN users author ON author.id=q.creator_id AND author.role='partner'
    JOIN users player ON player.id=q.recipient_id AND player.role='player'
    WHERE q.daily_day<? AND NOT EXISTS (SELECT 1 FROM quests WHERE daily_root=q.id AND daily_day=?)
    AND NOT EXISTS (SELECT 1 FROM daily_skips WHERE root_id=q.id AND day=?)`;
  if (!db.prepare(todayMissing + ' LIMIT 1').get(day, day, day)) return;
  const now = new Date(timestamp).toISOString();
  transaction(() => {
    const insert = db.prepare(`INSERT INTO quests (id, household_id, creator_id, title, description, address, cat, place_category,
      lat, lng, date, time, window_end, status, created_at, updated_at, request_key, recipient_id, daily_root, daily_day)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?, ?, ?, ?, ?)`);
    const steps = db.prepare('SELECT position, label FROM mission_steps WHERE mission_id=? ORDER BY position');
    const insertStep = db.prepare('INSERT INTO mission_steps (id, mission_id, position, label) VALUES (?, ?, ?, ?)');
    for (const root of db.prepare(todayMissing).all(day, day, day)) {
      const id = randomUUID();
      insert.run(id, root.household_id, root.creator_id, root.title, root.description, root.address, root.cat,
        root.place_category, root.lat, root.lng, day, root.time, root.window_end, now, now, id, root.recipient_id, root.id, day);
      for (const step of steps.all(root.id)) insertStep.run(randomUUID(), id, step.position, step.label);
    }
  });
}

export function removeMission(user, id) {
  return transaction(() => {
    const mission = accessibleMission(user, id);
    if (user.role !== 'partner' || mission.creator_id !== user.id) throw new HttpError(403, 'Nur der Auftraggeber kann diesen Auftrag löschen.');
    if (mission.daily_root && mission.daily_root !== id) {
      db.prepare(`INSERT OR IGNORE INTO daily_skips (root_id, day)
        SELECT root_id, ? FROM daily_rules WHERE root_id=?`).run(mission.daily_day, mission.daily_root);
    }
    db.prepare('DELETE FROM quests WHERE id=?').run(id);
  });
}
