import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {DatabaseSync} from 'node:sqlite';
import {setTimeout as delay} from 'node:timers/promises';

test('API: Konten, Kategorien, Rollen, Synchronisation, Anbieter und Neustart', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'lifeflow-test-'));
  let providersCalled = 0;
  let providerFailure = false;
  const provider = createServer((req, res) => {
    if (req.url.startsWith('/route/v1/driving/')) {
      res.setHeader('content-type', 'application/json');
      assert.match(req.url, /15.60000,48.20000;15.62000,48.21000/);
      res.end(JSON.stringify({code: 'Ok', routes: [
        {distance: 1620, duration: 183, geometry: {coordinates: [[15.60, 48.20], [15.61, 48.20], [15.62, 48.21]]}},
      ]}));
      return;
    }
    providersCalled++;
    if (providerFailure) {
      res.writeHead(429).end();
      return;
    }
    res.setHeader('content-type', 'application/json');
    if (req.method === 'POST') {
      res.end(JSON.stringify({elements: [
        {type: 'node', id: 1, lat: 48.21, lon: 15.62, tags: {amenity: 'school', name: 'Poly'}},
        {type: 'node', id: 2, lat: 50, lon: 15.62, tags: {shop: 'supermarket', name: 'Billa'}},
      ]}));
    } else res.end(JSON.stringify({features: [
      {geometry: {type: 'Point', coordinates: [15.62, 48.21]}, properties: {name: 'Spar Express', city: 'Kilb', county: 'Bezirk Melk'}},
    ]}));
  }).listen(0, '127.0.0.1');
  await once(provider, 'listening');
  const providerURL = 'http://127.0.0.1:' + provider.address().port;
  const portServer = createServer().listen(0, '127.0.0.1');
  await once(portServer, 'listening');
  const port = portServer.address().port;
  await new Promise(resolve => portServer.close(resolve));
  const root = 'http://127.0.0.1:' + port + '/ha/flows/';
  let processHandle;

  async function stop() {
    if (processHandle?.exitCode === null && processHandle?.signalCode === null) {
      const closed = once(processHandle, 'exit');
      processHandle.kill();
      await closed;
    }
  }
  t.after(async () => {
    await stop();
    provider.close();
    await rm(dir, {recursive: true, force: true});
  });

  async function start() {
    const {writeFile} = await import('node:fs/promises');
    await writeFile(join(dir, 'options.json'), JSON.stringify({
      standalone: true, setup_code: 'test-setup-code-123456', public_url: 'https://test.invalid/ha/flows/',
      geocoder: providerURL, overpass: providerURL + '/interpreter', route_service: providerURL,
    }));
    processHandle = spawn(process.execPath, ['server.js'], {
      env: {...process.env, LIFEFLOW_DATA: dir, LIFEFLOW_OPTIONS: join(dir, 'options.json'),
        LIFEFLOW_PORT: String(port), LIFEFLOW_HOST: '127.0.0.1', LIFEFLOW_INGRESS_PORT: '0'},
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let logs = '';
    for (const stream of [processHandle.stdout, processHandle.stderr]) stream.on('data', chunk => logs += chunk);
    for (let i = 0; i < 80; i++) {
      if ((await fetch(root + 'health').catch(() => null))?.ok) return;
      if (processHandle.exitCode !== null) break;
      await delay(50);
    }
    assert.fail('Serverstart: ' + logs);
  }

  async function fetchAPI(path, {body, method, cookie, headers = {}} = {}) {
    const res = await fetch(root + 'api/v1/' + path, {
      method: method || (body ? 'POST' : 'GET'),
      headers: {'x-lifeflow-request': '1', ...headers, ...(cookie && {cookie}),
        ...(body && {'content-type': 'application/json'})},
      ...(body && {body: JSON.stringify(body)}),
    });
    const setCookie = res.headers.get('set-cookie');
    return {status: res.status, data: await res.json(), setCookie, cookie: setCookie?.split(';')[0]};
  }

  await start();
  assert.equal((await fetch(root + 'manifest.webmanifest')).ok, true);
  assert.equal((await fetch(root + 'sw.js')).ok, true);
  assert.equal((await fetchAPI('session')).data.setupRequired, true);
  assert.equal((await fetchAPI('missions')).status, 401);

  const password = 'Long test password 17!';
  const setupBody = {username: 'player', password, setupCode: 'test-setup-code-123456'};
  assert.equal((await fetchAPI('setup', {body: setupBody, headers: {'x-lifeflow-request': ''}})).status, 403);
  const player = await fetchAPI('setup', {body: setupBody});
  assert.equal(player.status, 200);
  assert.match(player.setCookie, /HttpOnly; SameSite=Lax; Max-Age=\d+; Secure; Path=\/ha\/flows\//);
  assert.equal((await fetchAPI('setup', {body: setupBody})).status, 409);
  const stored = new DatabaseSync(join(dir, 'lifeflow.sqlite'));
  assert.match(stored.prepare('SELECT password_hash FROM users').get().password_hash, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
  const invite = await fetchAPI('invite', {cookie: player.cookie, method: 'POST'});
  const partnerBody = {username: 'partner', password, inviteCode: invite.data.code};
  const partner = await fetchAPI('redeem', {body: partnerBody});
  assert.equal(partner.data.user.role, 'partner');
  assert.equal((await fetchAPI('redeem', {body: partnerBody})).status, 400);

  const extraInvite = await fetchAPI('invite', {cookie: player.cookie, method: 'POST'});
  const extraInviteB = await fetchAPI('invite', {cookie: player.cookie, method: 'POST'});
  const robin = await fetchAPI('redeem', {body: {username: 'robin', password, inviteCode: extraInvite.data.code}});
  const sam = await fetchAPI('redeem', {body: {username: 'sam', password, inviteCode: extraInviteB.data.code}});
  assert.equal(robin.data.user.role, 'partner');
  assert.equal(sam.data.user.role, 'partner');
  assert.equal((await fetchAPI('invite', {cookie: sam.cookie, method: 'POST'})).status, 403);
  const payload = {
    recipientId: player.data.user.id,
    requestId: '0123456789abcdef01234567', title: 'Billa', lat: 48.21, lng: 15.62,
    description: '<b>Milch</b>', date: '', time: '07:15',
  };
  assert.equal((await fetchAPI('missions', {body: payload, cookie: player.cookie})).status, 403);
  assert.equal((await fetchAPI('missions', {body: {...payload, date: '2026-02-29'}, cookie: partner.cookie})).status, 400);
  assert.equal((await fetchAPI('missions', {body: {...payload, recipientId: partner.data.user.id}, cookie: partner.cookie})).status, 409);
  assert.equal((await fetchAPI('missions', {body: {...payload, recipientId: robin.data.user.id}, cookie: partner.cookie})).status, 409);
  const created = await fetchAPI('missions', {body: payload, cookie: partner.cookie});
  assert.equal(created.status, 201);
  const mission = created.data.mission;
  assert.equal(mission.cat, 'supermarket');
  assert.equal(mission.description, '<b>Milch</b>');
  assert.equal((await fetchAPI('missions', {body: payload, cookie: partner.cookie})).data.mission.id, mission.id);
  assert.equal((await fetchAPI('missions', {cookie: player.cookie})).data.missions.length, 1);

  stored.prepare('INSERT INTO households VALUES (?)').run('separate');
  const hash = stored.prepare("SELECT password_hash FROM users WHERE username='player'").get().password_hash;
  stored.prepare('INSERT INTO users (id, household_id, username, password_hash, role) VALUES (?, ?, ?, ?, ?)').run('separate-user', 'separate', 'outsider', hash, 'player');
  stored.close();
  const outsider = await fetchAPI('login', {body: {username: 'outsider', password}});
  assert.equal((await fetchAPI('missions', {cookie: outsider.cookie})).data.missions.length, 0);
  assert.equal((await fetchAPI('missions/' + mission.id, {cookie: outsider.cookie, method: 'PATCH',
    body: {status: 'active', updatedAt: mission.updated_at}})).status, 404);

  assert.equal((await fetchAPI('missions', {cookie: robin.cookie})).data.missions.length, 0);
  assert.equal((await fetchAPI('missions/' + mission.id, {cookie: sam.cookie, method: 'PATCH',
    body: {status: 'active', updatedAt: mission.updated_at}})).status, 404);
  const switched = await fetchAPI('role', {cookie: player.cookie, method: 'PATCH', body: {role: 'partner'}});
  assert.equal(switched.data.user.admin, true);
  assert.equal((await fetchAPI('missions', {cookie: player.cookie})).data.missions[0].id, mission.id);
  assert.equal((await fetchAPI('missions', {body: {...payload, requestId: '0123456789abcdef01234568'}, cookie: partner.cookie})).status, 409);
  assert.equal((await fetchAPI('role', {cookie: player.cookie, method: 'PATCH', body: {role: 'player'}})).data.user.role, 'player');
  const active = await fetchAPI('missions/' + mission.id, {cookie: player.cookie, method: 'PATCH',
    body: {status: 'active', updatedAt: mission.updated_at}});
  const done = await fetchAPI('missions/' + mission.id, {cookie: player.cookie, method: 'PATCH',
    body: {status: 'done', updatedAt: active.data.mission.updated_at}});
  assert.equal(done.data.mission.status, 'done');
  assert.equal((await fetchAPI('missions', {cookie: partner.cookie})).data.missions[0].status, 'done');
  const inbox = await fetchAPI('notifications', {cookie: partner.cookie});
  assert.equal(inbox.data.unread, 2);
  assert.deepEqual(inbox.data.items.map(item => item.kind), ['completed', 'accepted']);
  assert.ok(inbox.data.items.every(item => item.mission_id === mission.id && item.actor_name === 'player'));
  assert.equal((await fetchAPI('notifications', {cookie: outsider.cookie})).data.items.length, 0);
  assert.equal((await fetchAPI('notifications', {cookie: player.cookie})).data.items.length, 0);
  assert.equal((await fetchAPI('notifications/read', {cookie: partner.cookie, body: {through: inbox.data.items[0].id}})).data.unread, 0);
  assert.ok((await fetchAPI('notifications', {cookie: partner.cookie})).data.items.every(item => item.read_at));
  assert.match((await fetchAPI('push', {cookie: partner.cookie})).data.publicKey, /^[A-Za-z0-9_-]{80,90}$/);
  assert.equal((await fetchAPI('push', {cookie: partner.cookie, body: {
    endpoint: 'https://localhost/push', keys: {auth: 'invalid', p256dh: 'invalid'},
  }})).status, 400);
  assert.equal((await fetchAPI('missions/' + mission.id, {cookie: player.cookie, method: 'PATCH',
    body: {status: 'open', updatedAt: mission.updated_at}})).status, 409);

  const search = 'search?q=SPAR&lat=48.21&lon=15.62';
  const found = (await fetchAPI(search, {cookie: partner.cookie})).data.places[0];
  assert.equal(found.cat, 'supermarket');
  assert.equal(found.locality, 'Kilb');
  const places = 'places?bbox=48.2,15.61,48.22,15.63';
  for (let i = 0; i < 2; i++) {
    assert.deepEqual((await fetchAPI(places, {cookie: partner.cookie})).data.places.map(place => place.cat), ['school']);
  }
  assert.equal((await fetchAPI('places?bbox=0,0,85,179', {cookie: partner.cookie})).status, 400);
  assert.equal(providersCalled, 2);
  providerFailure = true;
  await delay(1250);
  const failed = search.replace('SPAR', 'Billa');
  assert.equal((await fetchAPI(failed, {cookie: partner.cookie})).status, 429);
  assert.equal((await fetchAPI(failed, {cookie: partner.cookie})).status, 429);
  assert.equal(providersCalled, 3);

  await stop();
  await start();
  assert.equal((await fetchAPI('missions', {cookie: player.cookie})).data.missions[0].status, 'done');
  assert.equal((await fetchAPI('notifications', {cookie: partner.cookie})).data.items.length, 2);
  const route = await fetchAPI('route', {cookie: player.cookie, body: {
    from: {lat: 48.20, lng: 15.60}, to: {lat: 48.21, lng: 15.62},
  }});
  assert.equal(route.status, 200);
  assert.equal(route.data.meters, 1620);
  assert.equal(route.data.seconds, 183);
  assert.equal(route.data.points.length, 3);

  const recurrence = {...payload, requestId: '0123456789daily00000000', title: 'Täglicher Einkauf',
    daily: true, date: '2024-01-02', time: '08:00', windowEnd: '10:00',
    checklist: [{label: 'Milch besorgen'}, {label: 'Brot besorgen'}]};
  const dailyRootResult = await fetchAPI('missions', {body: recurrence, cookie: partner.cookie});
  assert.equal(dailyRootResult.status, 201);
  const dailyRoot = dailyRootResult.data.mission;
  assert.equal(dailyRoot.daily_enabled, true);
  assert.equal(dailyRoot.window_start_at, '2024-01-02T07:00:00.000Z');
  assert.equal(dailyRoot.window_end_at, '2024-01-02T09:00:00.000Z');

  const missions = async (cookie) => (await fetchAPI('missions', {cookie})).data.missions;
  const nowDaily = (await missions(player.cookie)).find(item => item.daily_root === dailyRoot.id && item.id !== dailyRoot.id);
  assert.ok(nowDaily);
  assert.equal(nowDaily.date, new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit', day: '2-digit'}).format(new Date()));
  assert.deepEqual(nowDaily.checklist.map(item => item.checked), [0, 0]);
  assert.equal((await missions(player.cookie)).filter(item => item.daily_root === dailyRoot.id).length, 2);

  const dailyPath = 'missions/' + nowDaily.id;
  const acceptDaily = await fetchAPI(dailyPath, {method: 'PATCH', cookie: player.cookie,
    body: {status: 'active', updatedAt: nowDaily.updated_at}});
  const path = dailyPath + '/steps/' + nowDaily.checklist[0].id;
  const step = {method: 'PATCH', cookie: player.cookie, body: {checked: true, updatedAt: acceptDaily.data.mission.updated_at}};
  assert.equal((await fetchAPI(path, {...step, cookie: outsider.cookie})).status, 404);
  assert.equal((await fetchAPI(path, {...step, cookie: partner.cookie})).status, 403);
  const checked = await fetchAPI(path, step);
  assert.equal(checked.status, 200);
  assert.equal(checked.data.mission.checklist[0].checked, 1);
  assert.equal((await fetchAPI(path, step)).status, 200);
  assert.equal((await fetchAPI(dailyPath, {method: 'PATCH', cookie: player.cookie,
    body: {status: 'done', updatedAt: checked.data.mission.updated_at}})).status, 409);
  const logged = (await fetchAPI('notifications', {cookie: partner.cookie})).data.items;
  assert.equal(logged.filter(event => event.kind === 'step_checked' && event.detail === 'Milch besorgen').length, 1);
  assert.deepEqual((await missions(partner.cookie)).find(item => item.id === dailyRoot.id).checklist.map(item => item.checked), [0, 0]);
  assert.equal((await fetchAPI(dailyPath, {method: 'DELETE', cookie: partner.cookie})).status, 200);
  assert.equal((await missions(player.cookie)).filter(item => item.daily_root === dailyRoot.id).length, 1);
  assert.equal((await fetchAPI('missions/' + dailyRoot.id + '/daily', {method: 'DELETE', cookie: partner.cookie})).data.mission.daily_enabled, false);
  const changed = await fetchAPI('password', {cookie: player.cookie, body: {currentPassword: password, password: password + '!'}});
  assert.equal(changed.status, 200);
  assert.equal((await fetchAPI('missions', {cookie: player.cookie})).status, 401);
  assert.equal((await fetchAPI('logout', {cookie: changed.cookie, method: 'POST'})).status, 200);
  for (let i = 0; i < 9; i++) {
    const login = await fetchAPI('login', {body: {username: 'invalid', password}});
    assert.equal(login.status, i >= 8 ? 429 : 401);
  }
  assert.equal((await fetchAPI('missions', {cookie: changed.cookie})).status, 401);
});
