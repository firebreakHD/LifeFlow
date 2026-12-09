import { readFileSync } from 'node:fs';

const dataDir = process.env.LIFEFLOW_DATA || './data';
const optionsFile = process.env.LIFEFLOW_OPTIONS;
const options = optionsFile ? JSON.parse(readFileSync(optionsFile, 'utf8')) : {};
const publicUrl = options.public_url || process.env.LIFEFLOW_PUBLIC_URL || '';
const publicBase = publicUrl ? new URL(publicUrl) : null;

if (publicBase && (publicBase.protocol !== 'https:' || publicBase.username ||
  publicBase.password || publicBase.search || publicBase.hash)) {
  throw new Error('Die öffentliche Basis-URL muss eine HTTPS-URL ohne Zugangsdaten sein.');
}

const timezone = options.timezone || process.env.LIFEFLOW_TIMEZONE || 'Europe/Vienna';
new Intl.DateTimeFormat('de-AT', {timeZone: timezone});
const logLevel = options.log_level || 'info';
if (!['info', 'warn', 'error'].includes(logLevel)) throw new Error('Ungültiger Log-Level.');

export const config = {
  dataDir,
  supervisor: Boolean(optionsFile),
  ingressPort: Number(process.env.LIFEFLOW_INGRESS_PORT || 8099),
  ingressSecureCookie: Boolean(options.ingress_secure_cookie),
  standalone: optionsFile ? options.standalone === true : true,
  ssl: optionsFile ? options.ssl === true : process.env.LIFEFLOW_SSL === 'true',
  sslDir: optionsFile ? '/ssl' : process.env.LIFEFLOW_SSL_DIR || '/ssl',
  certfile: options.certfile || process.env.LIFEFLOW_CERTFILE || 'fullchain.pem',
  keyfile: options.keyfile || process.env.LIFEFLOW_KEYFILE || 'privkey.pem',
  port: Number(process.env.LIFEFLOW_PORT || 8100),
  host: process.env.LIFEFLOW_HOST || (optionsFile ? '0.0.0.0' : '127.0.0.1'),
  publicBase,
  basePath: publicBase?.pathname.replace(/\/$/, '') || '',
  setupCode: options.setup_code || process.env.LIFEFLOW_SETUP_CODE || '',
  mapStyle: options.map_style || 'https://tiles.openfreemap.org/styles/positron',
  fallbackStyle: options.fallback_style || 'https://tiles.openfreemap.org/styles/liberty',
  nightStyle: 'https://tiles.openfreemap.org/styles/dark',
  routeService: options.route_service || process.env.LIFEFLOW_ROUTE_SERVICE || 'https://routing.openstreetmap.de/routed-car',
  geocoder: options.geocoder || 'https://photon.komoot.io',
  overpass: options.overpass || process.env.LIFEFLOW_OVERPASS || '',
  timezone,
  logLevel,
};
