import { createServer } from 'node:http';
import { createServer as createSecureServer } from 'node:https';
import { realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute, sep } from 'node:path';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { config } from './settings.js';
import { authLimit, changePassword, changeRole, createSession, hasUsers, HttpError, invite, login, logout,
  publicUser, rateLimit, redeem, renewSession, sessionUser, setup, teamMembers } from './auth.js';
import { createMission, generateDailyMissions, listMissions, removeMission, setMissionStep, stopDailyMission, updateMission } from './missions.js';
import { approximateRoute, geocode, mapWeather, visiblePlaces } from './providers.js';
import { notificationPage, readNotifications, unreadCount } from './notifications.js';
import { getPushKey, hasDevice, removeDevice, saveDevice, startPushDelivery } from './push.js';

const {version} = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const staticFiles = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/api-client.js', ['api-client.js', 'text/javascript; charset=utf-8']],
  ['/map-presentation.js', ['map-presentation.js', 'text/javascript; charset=utf-8']],
  ['/categories.js', ['categories.js', 'text/javascript; charset=utf-8']],
  ['/app.css', ['app.css', 'text/css; charset=utf-8']],
  ['/desktop.css', ['desktop.css', 'text/css; charset=utf-8']],
  ['/maplibre.css', ['vendor/maplibre-gl.css', 'text/css']],
  ['/maplibre.js', ['vendor/maplibre-gl.js', 'text/javascript']],
  ['/manifest.webmanifest', ['manifest.webmanifest', 'application/manifest+json']],
  ['/sw.js', ['sw.js', 'text/javascript; charset=utf-8']],
  ...[192, 512].map(size => ['/icon-' + size + '.png', ['icon-' + size + '.png', 'image/png']]),
]);
const fileCache = new Map();
const log = (level, message) => {
  const ranks = {info: 0, warn: 1, error: 2};
  if (ranks[level] >= ranks[config.logLevel]) console[level]('[LifeFlow] ' + message);
};

function json(res, body, status = 200) {
  res.writeHead(status, {'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store'});
  res.end(JSON.stringify(body));
}

async function body(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) {
    throw new HttpError(415, 'JSON-Anfrage erforderlich.');
  }
  if (Number(req.headers['content-length'] || 0) > 8192) throw new HttpError(413, 'Die Anfrage ist zu groß.');
  const chunks = [];
  let size = 0;
  for await (const chunk of req.iterator({destroyOnReturn: false})) {
    if ((size += chunk.length) > 8192) throw new HttpError(413, 'Die Anfrage ist zu groß.');
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error();
    return data;
  } catch {
    throw new HttpError(400, 'Ungültige JSON-Anfrage.');
  }
}

async function api(req, res, path, search, secure, ingress) {
  const method = req.method;
  if (req.headers['x-lifeflow-request'] !== '1' || req.headers['sec-fetch-site'] === 'cross-site') {
    throw new HttpError(403, 'Anfrage vom Browser verworfen.');
  }
  const user = sessionUser(req, ingress);

  if (path === '/session' && method === 'GET') {
    const renewed = user && renewSession(req, secure, ingress);
    if (renewed) res.setHeader('Set-Cookie', renewed);
    return json(res, {
      user: publicUser(user), setupRequired: !hasUsers(), version, timezone: config.timezone,
      ingress, cookieSecure: secure,
      mapStyle: config.mapStyle, fallbackStyle: config.fallbackStyle, nightStyle: config.nightStyle, overpassEnabled: Boolean(config.overpass),
    });
  }
  if (method === 'POST' && ['/setup', '/login', '/redeem'].includes(path)) {
    const input = await body(req);
    authLimit(req, path, input.username);
    const authenticated = await ({'/setup': setup, '/login': login, '/redeem': redeem})[path](input);
    res.setHeader('Set-Cookie', createSession(authenticated, secure, ingress));
    return json(res, {user: publicUser(authenticated)});
  }
  if (!user) return json(res, {error: 'Bitte melde dich erneut an.', code: 'LIFEFLOW_AUTH_REQUIRED'}, 401);
  if (path === '/logout' && method === 'POST') {
    if (req.headers['content-type']) removeDevice(user, (await body(req)).pushEndpoint);
    res.setHeader('Set-Cookie', logout(req, secure, ingress));
    return json(res, {});
  }
  if (path === '/invite' && method === 'POST') return json(res, {code: invite(user)});
  if (path === '/role' && method === 'PATCH') {
    changeRole(user, (await body(req)).role);
    const updated = sessionUser(req, ingress);
    return json(res, {user: publicUser(updated), members: teamMembers(updated)});
  }
  if (path === '/password' && method === 'POST') {
    authLimit(req, path, user.username);
    await changePassword(user, await body(req));
    res.setHeader('Set-Cookie', createSession(user, secure, ingress));
    return json(res, {});
  }
  if (path === '/missions' && method === 'GET') {
    generateDailyMissions();
    return json(res, {missions: listMissions(user), user: publicUser(user), members: teamMembers(user), unread: unreadCount(user)});
  }
  if (path === '/weather' && method === 'GET') {
    rateLimit('weather:' + user.id, 12, 60_000);
    return json(res, await mapWeather(search));
  }
  if (path === '/route' && method === 'POST') {
    rateLimit('route:' + user.id, 12, 60_000);
    return json(res, await approximateRoute(await body(req)));
  }
  const step = path.match(/^\/missions\/([0-9a-f-]{36})\/steps\/([0-9a-f-]{36})$/);
  if (step && method === 'PATCH') return json(res, {mission: setMissionStep(user, step[1], step[2], await body(req))});
  const daily = path.match(/^\/missions\/([0-9a-f-]{36})\/daily$/);
  if (daily && method === 'DELETE') return json(res, {mission: stopDailyMission(user, daily[1])});
  if (path === '/notifications' && method === 'GET') return json(res, notificationPage(user, search));
  if (path === '/notifications/read' && method === 'POST') {
    return json(res, readNotifications(user, (await body(req)).through));
  }
  if (!ingress && path === '/push' && method === 'GET') return json(res, {publicKey: getPushKey()});
  if (!ingress && path === '/push/status' && method === 'POST') {
    return json(res, {enabled: hasDevice(user, (await body(req)).endpoint)});
  }
  if (!ingress && path === '/push' && method === 'POST') {
    rateLimit('push:' + user.id, 12, 60_000);
    saveDevice(user, await body(req));
    return json(res, {});
  }
  if (!ingress && path === '/push' && method === 'DELETE') {
    removeDevice(user, (await body(req)).endpoint);
    return json(res, {});
  }
  if (path === '/missions' && method === 'POST') return json(res, {mission: createMission(user, await body(req))}, 201);
  const match = path.match(/^\/missions\/([0-9a-f-]{36})$/);
  if (match && method === 'PATCH') return json(res, {mission: updateMission(user, match[1], await body(req))});
  if (match && method === 'DELETE') {
    removeMission(user, match[1]);
    return json(res, {});
  }
  if (method === 'GET' && ['/search', '/reverse', '/places'].includes(path)) {
    rateLimit('places:' + user.id, 30, 60_000);
    const places = path === '/places' ? await visiblePlaces(search) : await geocode(search, path === '/reverse');
    return json(res, {places});
  }
  throw new HttpError(404, 'Unbekannter API-Pfad.');
}

async function handle(req, res, ingress) {
  const url = new URL(req.url, 'http://lifeflow.invalid');
  const prefix = ingress ? '' : config.basePath;
  if (prefix && url.pathname === prefix) {
    res.writeHead(308, {Location: prefix + '/'});
    return res.end();
  }
  if (prefix && !url.pathname.startsWith(prefix + '/')) throw new HttpError(404, 'Nicht gefunden.');
  const path = url.pathname.slice(prefix.length);
  const apiPrefix = '/api/v1';
  if (path === '/health' && req.method === 'GET') return json(res, {status: 'ok', version});
  if (path.startsWith(apiPrefix + '/')) {
    const secure = ingress
      ? config.ingressSecureCookie || req.headers['x-forwarded-proto'] === 'https'
      : Boolean(config.publicBase || config.ssl);
    return api(req, res, path.slice(apiPrefix.length), url.searchParams, secure, ingress);
  }
  const file = staticFiles.get(path);
  if (!file || !['GET', 'HEAD'].includes(req.method)) throw new HttpError(404, 'Nicht gefunden.');
  if (!fileCache.has(path)) fileCache.set(path, await readFile(new URL('./public/' + file[0], import.meta.url)));
  res.writeHead(200, {
    'Content-Type': file[1],
    'Cache-Control': ['/', '/app.js', '/api-client.js', '/app.css', '/desktop.css', '/map-presentation.js', '/sw.js'].includes(path)
      ? 'no-cache' : 'public, max-age=300',
  });
  res.end(req.method === 'HEAD' ? undefined : fileCache.get(path));
}

function readCertificate(filename) {
  const root = realpathSync(config.sslDir);
  if (isAbsolute(filename)) throw new Error('Zertifikatspfad relativ zu /ssl angeben.');
  const path = realpathSync(resolve(root, filename));
  const inside = relative(root, path);
  if (!inside || inside === '..' || inside.startsWith('..' + sep) || isAbsolute(inside)) {
    throw new Error('Zertifikate müssen im Verzeichnis /ssl liegen.');
  }
  return readFileSync(path);
}

function listen(port, host, ingress) {
  const tls = !ingress && config.ssl;
  const makeServer = tls ? createSecureServer : createServer;
  const credentials = tls ? {cert: readCertificate(config.certfile), key: readCertificate(config.keyfile)} : {};
  const server = makeServer({requestTimeout: 25_000, headersTimeout: 10_000, ...credentials},
    (req, res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Referrer-Policy', 'same-origin');
      res.setHeader('Permissions-Policy', 'geolocation=(self)');
      const framePolicy = ingress ? "frame-ancestors 'self'" : "frame-ancestors 'none'";
      res.setHeader('Content-Security-Policy', [
        "default-src 'self'", "script-src 'self' 'wasm-unsafe-eval'",
        "style-src 'self' 'unsafe-inline'", "worker-src 'self' blob:",
        "img-src 'self' data: blob: https: http:", "connect-src 'self' https: http:",
        "object-src 'none'", "base-uri 'none'", "form-action 'self'", framePolicy,
      ].join('; '));
      handle(req, res, ingress).catch(error => {
        if (error.status === 429) res.setHeader('Retry-After', '60');
        if (error.status === 502) log('warn', 'Externer Ortsanbieter vorübergehend nicht verfügbar.');
        if (!error.status) log('error', error.name + ': interner Fehler.');
        if (!res.headersSent) json(res, {error: error.status ? error.message : 'Interner Fehler.'}, error.status || 500);
        else res.end();
      });
    });
  server.listen(port, host, () => log('info', (ingress ? 'Ingress' : tls ? 'HTTPS-Weboberfläche' : 'HTTP-Weboberfläche') + ' lauscht auf Port ' + port));
  server.on('error', error => {
    log('error', 'Port ' + port + ': ' + (error.code || 'Serverstart fehlgeschlagen'));
    process.exit(1);
  });
}

if (config.supervisor) listen(config.ingressPort, '0.0.0.0', true);
if (config.standalone) {
  try {
    listen(config.port, config.host, false);
  } catch (error) {
    log('error', 'Separater Zugang konnte nicht starten. Prüfe Zertifikatsdatei und Schlüssel in /ssl.');
    if (!config.supervisor) process.exitCode = 1;
  }
}

startPushDelivery();

generateDailyMissions();
setInterval(() => {
  try { generateDailyMissions(); }
  catch (error) { log('error', 'Tagesaufträge konnten nicht erzeugt werden. ' + error.name); }
}, 30_000).unref();
