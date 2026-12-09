import { readFileSync } from 'node:fs';
import { config } from './settings.js';
import { HttpError } from './auth.js';
import { categoryForPlace, poiLabels } from './public/categories.js';

function providerURL(value) {
  const url = new URL(value);
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) {
    throw new Error('Ungültiger Kartenanbieter.');
  }
  return url;
}

providerURL(config.mapStyle);
providerURL(config.fallbackStyle);
const router = providerURL(config.routeService);
const weatherService = 'https://api.open-meteo.com/v1/forecast';
const photon = providerURL(config.geocoder);
const overpass = config.overpass ? providerURL(config.overpass) : null;

const {version} = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const ttl = 5 * 60_000;
const caches = new Map();
const inFlight = new Map();
const serviceLimits = new Map();

async function cached(service, key, interval, operation) {
  const now = Date.now();
  const id = service + ':' + key;
  const hit = caches.get(id);
  if (hit && hit.expires > now) return hit.value;
  if (inFlight.has(id)) return inFlight.get(id);
  const limit = serviceLimits.get(service) || {next: 0, pending: 0};
  serviceLimits.set(service, limit);
  const runAt = Math.max(now, limit.next);
  if (limit.pending >= 3 || runAt - now > 3500) {
    throw new HttpError(429, 'Der Ortsdienst ist ausgelastet. Bitte kurz warten.');
  }
  if (limit.blockedUntil > now) throw new HttpError(429, 'Der Ortsdienst ist vorübergehend ausgelastet.');
  limit.next = runAt + interval;
  limit.pending++;
  const running = (async () => {
    if (runAt > now) await new Promise(resolve => setTimeout(resolve, runAt - now));
    if (limit.blockedUntil > Date.now()) throw new HttpError(503, 'Der Ortsdienst ist vorübergehend ausgelastet.');
    const value = await operation();
    caches.delete(id);
    caches.set(id, {value, expires: Date.now() + ttl});
    if (caches.size > 200) caches.delete(caches.keys().next().value);
    return value;
  })().catch(error => {
    if (error.status === 429 || error.status === 502) {
      limit.blockedUntil = Date.now() + (error.status === 429 ? 60_000 : 10_000);
    }
    throw error;
  }).finally(() => {
    inFlight.delete(id);
    limit.pending--;
  });
  inFlight.set(id, running);
  return running;
}

async function remoteJSON(url, {timeoutMs = 16_000, ...options} = {}) {
  try {
    const response = await fetch(url, {
      ...options,
      redirect: 'error',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {'User-Agent': 'LifeFlow/' + version, 'Accept': 'application/json', ...options.headers},
    });
    if (response.status === 429) throw new HttpError(429, 'Der Ortsdienst meldet zu viele Anfragen.');
    if (!response.ok) throw new Error('Provider HTTP ' + response.status);
    const reader = response.body.getReader();
    const chunks = [];
    let size = 0;
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > 4_000_000) {
        await reader.cancel();
        throw new Error('Provider-Antwort zu groß.');
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(502, 'Der Ortsdienst ist derzeit nicht erreichbar.');
  }
}

function coordinates(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 85.05113 && Math.abs(lng) <= 180;
}

function numericCoord(value) {
  return value === null || !value.trim() ? NaN : Number(value);
}

function photonFeature(feature) {
  const p = feature.properties || {};
  const [lng, lat] = feature.geometry?.type === 'Point' ? feature.geometry.coordinates || [] : [];
  if (!coordinates(lat, lng)) return null;
  const parts = [p.name, [p.street, p.housenumber].filter(Boolean).join(' '),
    p.city || p.town || p.village || p.county, p.country];
  const name = [...new Set(parts.filter(part => typeof part === 'string' && part.length))].join(', ').slice(0, 512);
  const settlement = p.city || p.town || p.village || p.municipality ||
    (p.osm_key === 'place' && ['city', 'town', 'village', 'hamlet'].includes(p.osm_value) ? p.name : '');
  return {
    locality: typeof settlement === 'string' ? settlement.slice(0, 100) : '',
    id: 'search:' + lat + ':' + lng, name: name || 'Kartenpunkt', lat, lng,
    cat: categoryForPlace({[p.osm_key]: p.osm_value, name: p.name}),
  };
}

export function geocode(params, reverse = false) {
  const lat = numericCoord(params.get('lat')), lng = numericCoord(params.get('lon'));
  const query = params.get('q')?.trim() || '';
  if (!coordinates(lat, lng) || (!reverse && (query.length < 3 || query.length > 120))) {
    throw new HttpError(400, 'Ungültige Ortsanfrage.');
  }
  const path = reverse ? 'reverse' : 'api';
  const url = new URL(photon.href.replace(/\/$/, '') + '/' + path);
  const digits = reverse ? 5 : 2;
  for (const [k, v] of Object.entries({lat: lat.toFixed(digits), lon: lng.toFixed(digits), lang: 'de', limit: reverse ? 1 : 8})) {
    url.searchParams.set(k, v);
  }
  if (!reverse) url.searchParams.set('q', query);
  return cached('geocode', url.searchParams.toString(), 1250, async () => {
    const result = await remoteJSON(url);
    if (!Array.isArray(result.features)) throw new HttpError(502, 'Ungültige Antwort vom Suchdienst.');
    return result.features.slice(0, 8).map(photonFeature).filter(Boolean);
  });
}

export function visiblePlaces(params) {
  if (!overpass) throw new HttpError(503, 'Kein zusätzlicher POI-Dienst konfiguriert.');
  const parts = (params.get('bbox') || '').split(',');
  const [south, west, north, east] = parts.map(numericCoord);
  if (parts.length !== 4 || !coordinates(south, west) || !coordinates(north, east) ||
      south >= north || west >= east || north - south > 0.18 || east - west > 0.25) {
    throw new HttpError(400, 'Ungültiger Kartenausschnitt.');
  }
  const box = [south, west, north, east].map(n => n.toFixed(5)).join(',');
  const query = `[out:json][timeout:12][bbox:${box}];
    (nwr[shop][name];
     nwr[amenity~"^(school|college|university|kindergarten|restaurant|fast_food|cafe|bar|pub|ice_cream|cinema|theatre|nightclub|arts_centre|fuel|charging_station|pharmacy|doctors|dentist|hospital|clinic|veterinary|parking|bus_station|bank|atm)$"];
     nwr[healthcare~"^(doctor|doctors|dentist|hospital|clinic|pharmacy|physiotherapist)$"];
     nwr[leisure~"^(fitness_centre|sports_centre|swimming_pool|pitch|stadium|sports_hall|recreation_ground|park|garden|playground|amusement_arcade|bowling_alley)$"];
     nwr[railway~"^(station|halt)$"];nwr[tourism=museum];);
    out center 350;`;
  return cached('places', box, 10_000, async () => {
    const result = await remoteJSON(overpass, {
      method: 'POST', body: new URLSearchParams({data: query}),
    });
    if (!Array.isArray(result.elements)) throw new HttpError(502, 'Ungültige Antwort vom POI-Dienst.');
    const places = [];
    for (const item of result.elements.slice(0, 350)) {
      const tags = item.tags || {};
      const {lat, lon: lng} = item.center || item;
      if (!coordinates(lat, lng) || lat < south || lat > north || lng < west || lng > east) continue;
      const cat = categoryForPlace(tags);
      if (!Object.hasOwn(poiLabels, cat)) continue;
      const name = typeof tags.name === 'string' ? tags.name.slice(0, 512) : poiLabels[cat];
      places.push({id: item.type + item.id, name, cat, lat, lng});
    }
    return places;
  });
}


export function approximateRoute(input) {
  const {from, to} = input;
  if (!coordinates(from?.lat, from?.lng) || !coordinates(to?.lat, to?.lng)) {
    throw new HttpError(400, 'Start oder Ziel ist ungültig.');
  }
  const points = [from, to].map(point => [point.lng.toFixed(5), point.lat.toFixed(5)].join(',')).join(';');
  const url = new URL(router.href.replace(/\/$/, '') + '/route/v1/driving/' + points);
  url.search = new URLSearchParams({overview: 'simplified', geometries: 'geojson', steps: 'false'});
  return cached('route', points, 1250, async () => {
    const data = await remoteJSON(url, {timeoutMs: 6500});
    const route = data.routes?.[0];
    const path = route?.geometry?.coordinates;
    if (data.code !== 'Ok' || !Number.isFinite(route?.distance) || route.distance < 0 ||
        !Number.isFinite(route.duration) || route.duration < 0 ||
        !Array.isArray(path) || path.length < 2 || path.length > 10_000 ||
        !path.every(point => Array.isArray(point) && coordinates(point[1], point[0]))) {
      throw new HttpError(502, 'Keine Straßenroute verfügbar.');
    }
    return {meters: route.distance, seconds: route.duration, points: path};
  });
}


export function mapWeather(params) {
  const lat = numericCoord(params.get('lat')), lng = numericCoord(params.get('lng'));
  if (!coordinates(lat, lng)) throw new HttpError(400, 'Ungültiger Kartenstandort.');
  const latitude = lat.toFixed(1), longitude = lng.toFixed(1);
  const url = new URL(weatherService);
  url.search = new URLSearchParams({latitude, longitude, current: 'weather_code,is_day',
    daily: 'sunrise,sunset', forecast_days: '1', timezone: 'auto', timeformat: 'unixtime'});
  return cached('weather', latitude + ',' + longitude, 1000, async () => {
    const data = await remoteJSON(url, {timeoutMs: 6500});
    const code = data.current?.weather_code;
    if (!Number.isInteger(code)) throw new HttpError(502, 'Wetterdaten nicht verfügbar.');
    return {code, isDay: data.current.is_day === 1,
      sunrise: data.daily?.sunrise?.[0] ?? null, sunset: data.daily?.sunset?.[0] ?? null};
  });
}
