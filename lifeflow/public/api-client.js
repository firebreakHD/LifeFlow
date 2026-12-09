export async function api(path, {method = 'GET', body, signal} = {}) {
  const response = await fetch('api/v1/' + path, {
    method,
    headers: {'X-LifeFlow-Request': '1', ...(body && {'Content-Type': 'application/json'})},
    ...(body && {body: JSON.stringify(body)}),
    signal: signal || AbortSignal.timeout(22_000),
    cache: 'no-store',
    credentials: 'same-origin',
  });
  const isJson = response.headers.get('content-type')?.includes('application/json');
  const result = isJson ? await response.json() : null;
  if (!response.ok || !result) {
    const unavailable = !isJson && location.pathname.includes('/api/hassio_ingress/');
    const error = new Error(result?.error || (unavailable
      ? 'Home Assistant hat den Zugriff unterbrochen. Öffne LifeFlow erneut über die Seitenleiste.'
      : 'LifeFlow ist nicht erreichbar.'));
    error.status = response.status;
    error.code = result?.code;
    throw error;
  }
  return result;
}

export function requestId() {
  const bytes = crypto.getRandomValues(new Uint8Array(20));
  return Array.from(bytes, value => value.toString(16).padStart(2, '0')).join('');
}

export function routeURL(place, preference = 'auto', ua = navigator.userAgent,
  platform = navigator.platform, touch = navigator.maxTouchPoints) {
  const destination = encodeURIComponent(place.lat + ',' + place.lng);
  const apple = /iPhone|iPad|iPod/i.test(ua) || (platform === 'MacIntel' && touch > 1);
  return preference === 'apple' || (preference === 'auto' && apple)
    ? 'https://maps.apple.com/?daddr=' + destination + '&dirflg=d'
    : 'https://www.google.com/maps/dir/?api=1&destination=' + destination + '&travelmode=driving';
}
