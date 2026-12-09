import { api, requestId, routeURL } from "./api-client.js";
import {
  categoryLabels as cats,
  categoryForPlace,
  missionCategory,
  poiLabels,
  displayCategory,
} from "./categories.js";
const $ = (id) => document.getElementById(id),
  E = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
const paths = {
  school: '<path d="m2 9 10-5 10 5-10 5L2 9Zm4 2v5c3 2 9 2 12 0v-5m3-1v6"/>',
  doctor:
    '<path d="M5 3v6a4 4 0 0 0 8 0V3m-10 0h4m4 0h4M9 13v2a4 4 0 0 0 8 0v-1"/><circle cx="18" cy="12" r="2"/>',
  pharmacy:
    '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 7v10M7 12h10"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',
  bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-2 7-2 9h16c0-2-2-2-2-9m-8 12a2 2 0 0 0 4 0"/>',
  filter:
    '<path d="M4 6h16M7 12h10M10 18h4"/><circle cx="8" cy="6" r="2" fill="currentColor"/><circle cx="16" cy="12" r="2" fill="currentColor"/>',
  gps: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16"/>',
  list: '<path d="m3 6 2 2 3-4m3 3h10M3 13l2 2 3-4m3 3h10M3 20l2 2 3-4m3 3h10"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  nav: '<path d="m3 11 18-8-8 18-2-8-8-2Z"/>',
  play: '<path d="m8 5 12 7-12 7Z" fill="currentColor"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  food: '<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M17 3c-3 3-4 7-1 10h3V3m0 10v8"/>',
  coffee:
    '<path d="M3 8h14v6a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8Zm14 1h2a3 3 0 0 1 0 6h-2M2 21h19M7 2v3m5-3v3"/>',
  supermarket:
    '<path d="M2 3h3l3 13h11l3-10H6M9 10h10"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/>',
  shop: '<path d="M4 8h16l1 13H3L4 8Zm4 1V6a4 4 0 0 1 8 0v3"/>',
  hair: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="m8 8 13 13M8 16 21 3m-9 9 2-2"/>',
  fun: '<path d="m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1 3-6Z"/>',
  sport: '<path d="m5 7 12 12M3 9l6-6 3 3-6 6-3-3Zm9 9 6-6 3 3-6 6-3-3Z"/>',
  fuel: '<path d="M4 21V3h10v18M3 21h12M6 6h6v6H6M14 14h2l2 4h2V8l-3-3"/>',
  health: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6V3Z"/>',
  transport:
    '<rect x="5" y="3" width="14" height="16" rx="3"/><path d="M5 12h14M9 3v9m6-9v9M7 19l-2 3m12-3 2 3M8 16h1m6 0h1"/>',
  bank: '<path d="m3 9 9-6 9 6H3Zm2 2v7m5-7v7m4-7v7m5-7v7M3 21h18"/>',
  home: '<path d="m3 10 9-7 9 7v11h-7v-7h-4v7H3Z"/>',
  heart: '<path d="M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5Z"/>',
  gift: '<rect x="3" y="8" width="18" height="4"/><path d="M5 12v9h14v-9M12 8v13M12 8C1 8 6-2 12 8c6-10 11 0 0 0Z"/>',
  park: '<path d="m12 2 7 9h-4l5 6H4l5-6H5l7-9Zm0 15v5"/>',
  other: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 4h.01"/>',
};
const ico = (k) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[k] || paths.other}</svg>`;

const poiCats = Object.keys(poiLabels).filter((cat) => cat !== "park" && displayCategory(cat) === cat),
  center = [48.2058, 15.6232], minPoiZoom = 13.5;

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("lifeflow-" + key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function store(key, value) {
  try {
    localStorage.setItem("lifeflow-" + key, JSON.stringify(value));
  } catch {}
}

let quests = [],
  account = null,
  members = [],
  appConfig = null,
  role = null,
  tab = "map";
let selection = null,
  draft = null,
  focusPlace = null,
  livePlaces = [];
let visibleCats = new Set(
  load("visibleCats", poiCats).map(displayCategory).filter((cat) => poiCats.includes(cat)),
);
let settings = load("settings", { showAddress: false, routeProvider: "auto" });
let showPOIs = load("showPOIs", true),
  liveLoaded = false,
  userPos = null,
  cameraTouched = false;
let mapCenter = [...center],
  zoom = 15,
  searchOpen = false,
  filterOpen = false;
let toastTimer,
  tilesOk = false,
  searchEpoch = 0,
  geoEpoch = 0,
  syncFailed = false,
  ingressUnavailable = false;
let unread = 0;
function toast(t) {
  $("toast").textContent = t;
  $("toast").classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $("toast").classList.add("hidden"), 3500);
}
function statusText() {
  const placeState =
    zoom < minPoiZoom
      ? "Orte beim Hineinzoomen"
      : liveLoaded
        ? (shownPlaces ? shownPlaces + " Orte auf der Karte" : livePlaces.length
          ? "Keine Orte für diesen Filter" : "Hier sind keine Orte in den Kartendaten")
        : poiError
          ? "Ortsdaten nicht erreichbar"
          : !appConfig?.overpassEnabled && !vectorReady && !vectorLoading
            ? "Ortsdaten nicht erreichbar"
            : "Orte werden automatisch geladen";
  $("mapstatus").textContent =
    ingressUnavailable ? "Home-Assistant-Zugang unterbrochen" : syncFailed || !navigator.onLine
      ? "Offline · Synchronisierung unterbrochen"
      : !tilesOk
        ? vectorLoading
          ? "Karte lädt …"
          : "Basiskarte nicht erreichbar · Koordinaten verfügbar"
        : !showPOIs
          ? "Kartenorte ausgeblendet"
          : placeState;
  $("mapstatus").classList.toggle(
    "map-notice",
    !tilesOk || poiError || syncFailed || !navigator.onLine,
  );
}
function project(lat, lng, z = zoom) {
  let n = 256 * 2 ** z,
    l = (Math.max(-85.05112878, Math.min(85.05112878, lat)) * Math.PI) / 180;
  return [
    ((lng + 180) / 360) * n,
    ((1 - Math.asinh(Math.tan(l)) / Math.PI) / 2) * n,
  ];
}
function unproject(x, y, z = zoom) {
  let n = 256 * 2 ** z;
  return [
    (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n))) * 180) / Math.PI,
    (((((x / n) * 360 + 180) % 360) + 360) % 360) - 180,
  ];
}
function pointToScreen(lat, lng) {
  if (vectorReady && vector) {
    let p = vector.project([lng, lat]);
    return [p.x, p.y];
  }
  let c = project(...mapCenter),
    p = project(lat, lng),
    r = $("map").getBoundingClientRect();
  return [p[0] - c[0] + r.width / 2, p[1] - c[1] + r.height / 2];
}
function screenToPoint(x, y) {
  if (vectorReady && vector) {
    let p = vector.unproject([x, y]);
    return [p.lat, p.lng];
  }
  let c = project(...mapCenter),
    r = $("map").getBoundingClientRect();
  return unproject(c[0] + x - r.width / 2, c[1] + y - r.height / 2);
}
let vector = null,
  vectorReady = false,
  vectorLoading = true,
  vectorTimeout;
let mapFrame = 0,
  vectorSize = "",
  poiError = false;
let markerDensityZoom = zoom;
let tileReadTimer;
function queueTileRead() {
  if (tileReadTimer) return;
  tileReadTimer = setTimeout(() => {
    tileReadTimer = undefined;
    readTilePlaces();
  }, 100);
}
function syncCamera() {
  if (!vectorReady) return;
  let c = vector.getCenter();
  mapCenter = [c.lat, c.lng];
  zoom = vector.getZoom() + 1;
}
function scheduleMarkers() {
  if (!mapFrame)
    mapFrame = requestAnimationFrame(() => {
      mapFrame = 0;
      drawMarkers();
    });
}
function drawTiles() {
  if (tab !== "map") return;
  if (vectorReady) {
    let r = $("map").getBoundingClientRect(),
      size = r.width + "x" + r.height;
    if (r.width && r.height && size !== vectorSize) {
      vectorSize = size;
      vector.resize();
      schedulePlaces();
    }
    scheduleMarkers();
    return;
  }
  if (vectorLoading) {
    scheduleMarkers();
    return;
  }
  scheduleMarkers();
}
function fallbackMap() {
  if (vectorReady) return;
  clearTimeout(vectorTimeout);
  vector?.remove();
  vector = null;
  vectorLoading = false;
  $("vectorMap").style.display = "none";
  $("provider").textContent = "Karte offline";
  drawTiles();
  schedulePlaces();
  statusText();
}
function startVector(style = appConfig.mapStyle, useFallback = true) {
  if (!window.maplibregl) return fallbackMap();
  function failed() {
    if (vectorReady) return;
    if (useFallback && appConfig.fallbackStyle !== style) {
      clearTimeout(vectorTimeout);
      vector?.remove();
      vector = null;
      startVector(appConfig.fallbackStyle, false);
    } else fallbackMap();
  }
  try {
    vector = new maplibregl.Map({
      container: "vectorMap",
      style,
      center: [mapCenter[1], mapCenter[0]],
      zoom: zoom - 1,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      minZoom: 2,
      maxZoom: 18,
      attributionControl: false,
      fadeDuration: 0,
      trackResize: false,
    });
    vector.touchZoomRotate?.disableRotation();
    vectorTimeout = setTimeout(failed, 10000);
    vector.on("load", () => {
      clearTimeout(vectorTimeout);
      vectorReady = true;
      // Markers stay clickable and share MapLibre's touch and wheel surface.
      vector.getCanvasContainer().append($("markers"));
      for (const layer of vector.getStyle().layers) {
        if (["poi", "park"].includes(layer["source-layer"])) {
          vector.setLayoutProperty(layer.id, "visibility", "none");
        }
      }
      vectorLoading = false;
      tilesOk = true;
      $("vectorMap").style.opacity = "1";
      $("map").classList.add("vector-native");
      $("provider").innerHTML =
        new URL(style).hostname === "tiles.openfreemap.org"
          ? '<a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · © OpenMapTiles'
          : "Konfigurierter Kartenanbieter";
      vector.addControl(new maplibregl.AttributionControl({ compact: true }));
      if (vector.getSource("openmaptiles") && !vector.getLayer("lifeflow-poi-source")) {
        vector.addLayer({ id: "lifeflow-poi-source", type: "circle",
          source: "openmaptiles", "source-layer": "poi", paint: { "circle-opacity": 0 } });
      }
      syncCamera();
      markerDensityZoom = zoom;
      drawTiles();
      schedulePlaces();
      scheduleLocality();
      statusText();
    });
    vector.on("move", () => {
      if (vectorReady) {
        syncCamera();
        scheduleMarkers();
        queueTileRead();
      }
    });
    vector.on("sourcedata", (event) => {
      if (vectorReady && event.sourceDataType === "content" &&
          vector.getSource(event.sourceId)?.type === "vector") queueTileRead();
    });
    vector.on("moveend", () => {
      if (vectorReady) {
        syncCamera();
        markerDensityZoom = zoom;
        schedulePlaces();
        scheduleLocality();
        statusText();
      }
    });
    vector.on("idle", () => {
      if (vectorReady && tab === "map") {
        readTilePlaces();
        scheduleLocality();
      }
    });
    vector.on("click", (event) => {
      if (vectorReady) mapClick(event.lngLat.lat, event.lngLat.lng);
    });
    vector.on("error", () => {
      if (!vectorReady) statusText();
    });
  } catch {
    failed();
  }
}

const markerNodes = new Map();
let markerUsed = new Set();
let shownPlaces = 0;
function addMarker(p, type, selected, cb, position) {
  const [x, y] = position || pointToScreen(p.lat, p.lng);
  if (!position) {
    const { width, height } = $("map").getBoundingClientRect();
    if (x < -30 || y < -30 || x > width + 30 || y > height + 30) return;
  }
  let key = type + ":" + (p.id || type),
    b = markerNodes.get(key);
  markerUsed.add(key);
  if (!b) {
    b = document.createElement(type === "user" ? "div" : "button");
    if (type === "user") b.setAttribute("role", "img");
    else b.type = "button";
    b.dataset.marker = p.id || type;
    b.addEventListener("pointerdown", (e) => {
      if (!vectorReady) e.stopPropagation();
    });
    b.onclick = (e) => {
      e.stopPropagation();
      b._select?.();
    };
    markerNodes.set(key, b);
    $("markers").append(b);
  }
  b._select = cb;
  const className =
    "map-pin " +
    type +
    (selected ? " selected" : "") +
    (p.status === "active" ? " active" : "");
  if (b.className !== className) b.className = className;
  b.style.translate = `${x}px ${y}px`;
  const label = p.title || p.name || "Standort";
  if (b.title !== label) {
    b.title = label;
    b.setAttribute("aria-label", label);
  }
  if (type === "user") {
    const hasHeading = Number.isFinite(p.heading);
    b.style.setProperty("--player-heading", hasHeading ? p.heading + "deg" : "0deg");
    const symbol = hasHeading ? "nav" : "pin";
    if (b.dataset.symbol !== symbol) {
      b.innerHTML = ico(symbol);
      b.dataset.symbol = symbol;
    }
    return;
  }
  let symbol = placeIcon(p.cat);
  if (b.dataset.symbol !== symbol) {
    b.innerHTML = ico(symbol);
    b.dataset.symbol = symbol;
  }
}
function drawMarkers() {
  if (tab !== "map") return;
  markerUsed = new Set();
  let count = 0;
  $("markers").classList.toggle("choosing", !!draft && role === "partner");
  if (showPOIs && zoom >= minPoiZoom) {
    const used = new Set();
    const r = $("map").getBoundingClientRect();
    for (const p of livePlaces) {
      if (!visibleCats.has(displayCategory(p.cat))) continue;
      let [x, y] = pointToScreen(p.lat, p.lng);
      if (
        !Number.isFinite(x + y) ||
        x < 0 ||
        y < 0 ||
        x > r.width ||
        y > r.height
      )
        continue;
      const [worldX, worldY] = project(p.lat, p.lng, markerDensityZoom);
      const cell = Math.floor(worldX / 38) + ":" + Math.floor(worldY / 38);
      if (used.has(cell) && focusPlace?.id !== p.id) continue;
      used.add(cell);
      addMarker(p, "poi", focusPlace?.id === p.id, () => selectPlace(p), [x, y]);
      count++;
    }
  }
  if (shownPlaces !== count) {
    shownPlaces = count;
    statusText();
  }
  for (let q of quests.filter((q) => q.status !== "done"))
    addMarker(q, "quest", selection === q.id, () => {
      draft = null;
      focusPlace = null;
      selection = q.id;
      renderSheet();
      drawMarkers();
    });
  if (focusPlace && !markerUsed.has("poi:" + focusPlace.id))
    addMarker(focusPlace, "target", true, () => {});
  if (draft?.lat != null && !focusPlace?.id)
    addMarker({ ...draft, id: "draft" }, "target", true, () => {});
  if (userPos)
    addMarker(
      { ...userPos, name: "Dein Standort" },
      "user",
      false,
      () => {},
    );
  for (let [k, b] of markerNodes)
    if (!markerUsed.has(k)) {
      b.remove();
      markerNodes.delete(k);
    }
}
function setView(lat, lng, z = zoom) {
  cameraTouched = true;
  mapCenter = [lat, lng];
  zoom = Math.max(3, Math.min(19, z));
  if (vector) {
    const camera = { center: [lng, lat], zoom: zoom - 1 };
    if (vectorReady) vector.easeTo({ ...camera, duration: 280 });
    else vector.jumpTo(camera);
    return;
  }
  drawTiles();
  schedulePlaces();
  scheduleLocality();
}
function selectPlace(p) {
  selection = null;
  focusPlace = p;
  if (draft && role === "partner") {
    draft.lat = p.lat;
    draft.lng = p.lng;
    draft.address = p.name;
    draft.cat = p.cat || "other";
    geoEpoch++;
    renderSheet();
  } else renderSheet();
  drawMarkers();
}
function eligiblePlayers() {
  return members.filter((member) => member.role === "player" && member.id !== account?.id);
}

function newDraft() {
  return {
    title: "",
    description: "",
    cat: "other",
    date: "",
    time: "",
    lat: null,
    lng: null,
    address: "",
    requestId: requestId(),
    recipientId: eligiblePlayers().length === 1 ? eligiblePlayers()[0].id : "",
  };
}
function placeIcon(cat) {
  cat = displayCategory(cat);
  return cat === "other" || !Object.hasOwn(cats, cat) ? "pin" : cat;
}
function draftIcon() {
  return placeIcon(missionCategory(draft.cat, draft.title));
}
function editMission(q) {
  selection = null;
  focusPlace = null;
  draft = { ...q, cat: q.place_category, requestId: requestId() };
  renderSheet();
  drawMarkers();
}
function openDraft(place) {
  if (!eligiblePlayers().length) return toast("Ein anderes Konto muss zuerst Spieler auswählen.");
  selection = null;
  focusPlace = null;
  draft = newDraft();
  if (place) {
    selectPlace(place);
    return;
  }
  renderSheet();
  drawMarkers();
  toast("Ort auf Karte antippen oder oben suchen");
}
function pickPoint(lat, lng, name) {
  if (!draft) draft = newDraft();
  selection = null;
  focusPlace = null;
  draft.lat = lat;
  draft.lng = lng;
  draft.cat = "other";
  draft.address = name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
  let epoch = ++geoEpoch;
  renderSheet();
  drawMarkers();
  if (!name) {
    reverseLookup(lat, lng)
      .then((a) => {
        if (
          a &&
          epoch === geoEpoch &&
          draft &&
          draft.lat === lat &&
          draft.lng === lng
        ) {
          draft.address = a;
          refreshAddress();
        }
      })
      .catch(() => {});
  }
}
function refreshAddress() {
  let p = $("addressPreview");
  if (p) p.textContent = draft.address;
  let input = $("addressField");
  if (input) input.value = draft.address;
}
const map = $("map");
// Only the map processes wheel input. Touch outside the map uses taps and panel buttons.
document.addEventListener("wheel", (event) => {
  if (!map.contains(event.target) || !vectorReady && vectorLoading) event.preventDefault();
}, { capture: true, passive: false });
for (const type of ["gesturestart", "gesturechange"]) {
  document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
}
document.addEventListener("touchmove", (event) => {
  if (!map.contains(event.target) && event.touches.length > 1) event.preventDefault();
}, { passive: false });
map.addEventListener("pointerdown", () => { cameraTouched = true; }, true);
map.addEventListener("wheel", () => { cameraTouched = true; }, { capture: true, passive: true });
let pointers = new Map(),
  gesture = null;
function mapClick(lat, lng) {
  if (role === "partner" && (draft || eligiblePlayers().length)) pickPoint(lat, lng);
  else {
    selection = null;
    focusPlace = null;
    renderSheet();
    drawMarkers();
  }
}
map.addEventListener("pointerdown", (e) => {
  if (vectorReady || vectorLoading) return;
  if (e.button !== 0 && e.pointerType === "mouse") return;
  map.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 1) {
    gesture = {
      start: [e.clientX, e.clientY],
      center: project(...mapCenter),
      moved: false,
      zoom,
    };
    map.classList.add("dragging");
  } else if (pointers.size === 2) {
    let a = [...pointers.values()];
    gesture = {
      pinch: Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]),
      zoom,
      moved: true,
    };
  }
});
map.addEventListener("pointermove", (e) => {
  if (vectorReady || !pointers.has(e.pointerId) || !gesture) return;
  pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 2 && gesture.pinch) {
    let a = [...pointers.values()],
      d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
    let z = Math.max(
      3,
      Math.min(19, gesture.zoom + Math.round(Math.log2(d / gesture.pinch))),
    );
    if (z !== zoom) {
      zoom = z;
      drawTiles();
    }
    return;
  }
  if (!gesture.start) return;
  let dx = e.clientX - gesture.start[0],
    dy = e.clientY - gesture.start[1];
  if (Math.hypot(dx, dy) > 6) gesture.moved = true;
  if (gesture.moved) {
    mapCenter = unproject(gesture.center[0] - dx, gesture.center[1] - dy);
    drawTiles();
  }
});
function endPointer(e, cancel = false) {
  if (vectorReady || !pointers.has(e.pointerId)) return;
  let g = gesture;
  pointers.delete(e.pointerId);
  if (pointers.size === 0) {
    map.classList.remove("dragging");
    gesture = null;
    if (!cancel && g && !g.moved && !g.pinch) {
      let r = map.getBoundingClientRect(),
        p = screenToPoint(e.clientX - r.left, e.clientY - r.top);
      if (role === "partner" && (draft || eligiblePlayers().length)) pickPoint(...p);
      else {
        selection = null;
        focusPlace = null;
        renderSheet();
        drawMarkers();
      }
    }
  } else gesture = { moved: true };
  if (pointers.size === 0) {
    markerDensityZoom = zoom;
    schedulePlaces();
  }
}
map.addEventListener("pointerup", (e) => endPointer(e));
map.addEventListener("pointercancel", (e) => endPointer(e, true));
map.addEventListener(
  "wheel",
  (e) => {
    if (vectorReady || vectorLoading) return;
    e.preventDefault();
    let z = Math.max(3, Math.min(19, zoom + (e.deltaY < 0 ? 1 : -1)));
    if (z === zoom) return;
    let r = map.getBoundingClientRect(),
      x = e.clientX - r.left,
      y = e.clientY - r.top,
      p = screenToPoint(x, y);
    zoom = z;
    markerDensityZoom = zoom;
    let a = project(...p);
    mapCenter = unproject(a[0] - x + r.width / 2, a[1] - y + r.height / 2);
    drawTiles();
    schedulePlaces();
  },
  { passive: false },
);
new ResizeObserver(() => {
  drawTiles();
  schedulePlaces();
}).observe($("mapwrap"));
window.addEventListener("resize", () => {
  if (tab === "list") renderPage();
  positionPicker();
});
function openRoute(p) {
  window.open(
    routeURL(p, settings.routeProvider || "auto"),
    "_blank",
    "noopener,noreferrer",
  );
}
function fmt(q) {
  return [q.date, q.time].filter(Boolean).join(" · ");
}
function status(q) {
  return q.status === "active"
    ? "Aktiv"
    : q.status === "done"
      ? "Abgeschlossen"
      : "Neue Mission";
}
function renderSheet() {
  renderSheetContent();
  if ($("sheet").firstElementChild) paginatePanel($("sheet"));
}
function renderSheetContent() {
  closePicker();
  let s = $("sheet");
  if (tab !== "map") {
    s.innerHTML = "";
    return;
  }
  let q = quests.find((q) => q.id === selection);
  if (draft && role === "partner") {
    const recipient = draft.id
      ? `<div class="recipient-fixed">Für <strong>${E(draft.recipient_name || "zugewiesenes Konto")}</strong></div>`
      : `<div class="recipient-field"><label for="recipientId">Für Spieler</label><select id="recipientId" name="recipientId" required>${recipientOptions()}</select></div>`;
    s.innerHTML = `<div class="handle"></div><div class="sheet-head"><h2>${draft.id ? "Mission bearbeiten" : "Neue Mission"}</h2><button class="x" id="closeSheet" aria-label="Abbrechen">${ico("close")}</button></div><form class="form" id="missionForm">${recipient}<div class="selection"><span id="draftSymbol">${ico(draftIcon())}</span><span id="addressPreview">${draft.lat === null ? "Ort auf Karte wählen oder Adresse suchen" : E(settings.showAddress ? "Standort ausgewählt" : draft.address)}</span></div>${settings.showAddress ? `<input id="addressField" disabled aria-label="Ausgewählter Ort" value="${E(draft.address)}" placeholder="Noch kein Ort ausgewählt">` : ""}<div><label for="title">Was soll erledigt werden? *</label><input id="title" name="title" required maxlength="80" placeholder="z. B. Kaffee holen" value="${E(draft.title)}"></div><div class="split"><div class="picker-field"><label for="date">Datum <span class="optional">optional</span></label><div class="fieldwrap"><input id="date" name="date" type="text" inputmode="numeric" placeholder="TT.MM.JJJJ" maxlength="10" autocomplete="off" value="${E(dateDisplay(draft.date))}"><span class="fieldicon" id="dateIcon">${calendarIcon}</span></div></div><div class="picker-field"><label for="time">Uhrzeit <span class="optional">optional</span></label><div class="fieldwrap"><input id="time" name="time" type="text" inputmode="numeric" placeholder="HH:MM" maxlength="5" autocomplete="off" value="${E(draft.time)}"><span class="fieldicon" id="timeIcon">${clockIcon}</span></div></div></div><div><label for="description">Beschreibung <span class="optional">optional</span></label><textarea id="description" name="description" maxlength="500" rows="1" placeholder="Zusätzliche Infos …">${E(draft.description)}</textarea></div><button class="primary" type="submit">${ico("plus")} ${draft.id ? "Änderungen speichern" : "Mission hinzufügen"}</button></form>`;
    if ($("recipientId")) $("recipientId").value = draft.recipientId;
    $("closeSheet").onclick = () => {
      draft = null;
      focusPlace = null;
      geoEpoch++;
      renderSheet();
      drawMarkers();
    };
    bindPickers();
    $("missionForm").oninput = (e) => {
      if (e.target.name === "date") {
        draft.date = e.target.value;
        return;
      }
      if (e.target.name) draft[e.target.name] = e.target.value;
      if (e.target.name === "description") sizeDescription();
      if (e.target.name === "title")
        $("draftSymbol").innerHTML = ico(draftIcon());
    };
    sizeDescription();
    $("missionForm").onsubmit = (e) => {
      e.preventDefault();
      if (!draft.title.trim()) return toast("Bitte einen Auftrag eingeben.");
      if (draft.lat === null) return toast("Bitte zuerst einen Ort auswählen.");
      let d = parseDate($("date").value),
        t = parseTime($("time").value);
      if (d === null) return toast("Datum bitte als TT.MM.JJJJ eingeben.");
      if (t === null) return toast("Uhrzeit bitte als HH:MM eingeben.");
      draft.date = d;
      draft.time = t;
      closePicker();
      saveDraft(e.currentTarget);
    };
    return;
  }
  if (q) {
    const canPlay = role === "player" && q.recipient_id === account.id;
    const canEdit = role === "partner" && q.creator_id === account.id;
    const actions = canPlay
      ? `<button class="primary" id="progress">${ico(q.status === "open" ? "play" : q.status === "active" ? "check" : "plus")} ${q.status === "open" ? "Mission annehmen" : q.status === "active" ? "Abschließen" : "Wieder öffnen"}</button>`
      : canEdit ? `<button class="primary" id="editMission">${ico("list")} Bearbeiten</button><button class="secondary" id="deleteMission">Löschen</button>` : "";
    s.innerHTML = `<div class="handle"></div><div class="missionline"><div class="missionico">${ico(placeIcon(q.cat))}</div><div class="copy"><div class="reward">${status(q).toUpperCase()} · ${E(cats[displayCategory(q.cat)] || "Mission")}</div><h2>${E(q.title)}</h2></div><button class="x" id="closeSheet" aria-label="Schließen">${ico("close")}</button></div><p class="sub">${ico("pin")} ${E(q.address || "Kartenpunkt")}${fmt(q) ? " · " + E(fmt(q)) : ""}</p>${q.description ? `<p class="sub">${E(q.description)}</p>` : ""}<div class="actions">${actions}<button class="secondary" id="route">${ico("nav")} Route</button></div>`;
    $("closeSheet").onclick = () => {
      selection = null;
      renderSheet();
      drawMarkers();
    };
    if ($("progress"))
      $("progress").onclick = () => progressMission(q, $("progress"));
    if ($("route")) $("route").onclick = () => openRoute(q);
    if ($("editMission")) $("editMission").onclick = () => editMission(q);
    if ($("deleteMission"))
      $("deleteMission").onclick = () => {
        if (confirm("Mission löschen?")) deleteMission(q, $("deleteMission"));
      };
    return;
  }
  if (focusPlace) {
    let p = focusPlace;
    s.innerHTML = `<div class="handle"></div><div class="missionline"><div class="missionico">${ico(placeIcon(p.cat))}</div><div class="copy"><div class="reward">${E(cats[displayCategory(p.cat)] || "Ort")}</div><h2>${E(p.name)}</h2></div><button class="x" id="closeSheet" aria-label="Schließen">${ico("close")}</button></div><div class="actions">${role === "partner" && eligiblePlayers().length ? `<button class="primary" id="missionForPlace">${ico("plus")} Mission hier</button>` : ""}<button class="secondary" id="placeRoute">${ico("nav")} Route zum Ort</button></div>`;
    $("closeSheet").onclick = () => {
      focusPlace = null;
      renderSheet();
      drawMarkers();
    };
    $("placeRoute").onclick = () => openRoute(p);
    if ($("missionForPlace")) $("missionForPlace").onclick = () => openDraft(p);
    return;
  }
  s.innerHTML =
    role === "partner"
      ? `<div class="quick"><div><h2>Mission Control</h2><p>${eligiblePlayers().length ? "Ort antippen oder suchen" : "Ein anderes Konto muss als Spieler aktiv sein."}</p></div>${eligiblePlayers().length ? `<button class="primary" id="newMission">${ico("plus")} Neue Mission</button>` : ""}</div>`
      : `<div class="quick"><div><h2>Freie Erkundung</h2><p>Mission oder Ort auf der Karte antippen</p></div><span class="reward">${quests.filter((q) => q.status !== "done").length} OFFEN</span></div>`;
  if ($("newMission")) $("newMission").onclick = () => openDraft();
}
let listPage = 0;
function renderPage() {
  let p = $("page");
  p.panelPaging?.disconnect();
  p.classList.remove("paged-panel");
  if (tab === "notifications") {
    renderInbox(p);
    return;
  }
  if (tab === "list") {
    let size = Math.max(1, Math.floor((p.clientHeight - 105) / 87)),
      pages = Math.max(1, Math.ceil(quests.length / size));
    listPage = Math.min(listPage, pages - 1);
    p.innerHTML = `<h2>Missionen</h2>${
      quests.length
        ? quests
            .slice(listPage * size, (listPage + 1) * size)
            .map(
              (q) => {
                const state = q.status;
                const badge = state === "done" ? "Erledigt" : state === "active" ? "Angenommen" : "Offen";
                const forPlayer = q.recipient_name ? `Für ${E(q.recipient_name)}` : "";
                return `<button class="item mission-card mission-${state}" data-q="${E(q.id)}">
                  <span class="missionico">${ico(placeIcon(q.cat))}</span>
                  <span class="mission-copy"><strong>${E(q.title)}</strong>
                  <small>${ico("pin")} ${E(q.address || "Ort auf der Karte")}</small>
                  ${forPlayer ? `<small>${forPlayer}</small>` : ""}</span>
                  <span class="mission-badge">${ico(state === "done" ? "check" : state === "active" ? "play" : "list")}${badge}</span>
                </button>`;
              },
            )
            .join("")
        : '<p class="note">Keine Missionen.</p>'
    }${pages > 1 ? pager(listPage, pages, "list") : ""}`;
    p.querySelectorAll("[data-step]").forEach(
      (b) =>
        (b.onclick = () => {
          listPage += Number(b.dataset.step);
          renderPage();
        }),
    );
    p.querySelectorAll("[data-q]").forEach(
      (b) =>
        (b.onclick = () => {
          selection = b.dataset.q;
          draft = null;
          focusPlace = null;
          let q = quests.find((x) => x.id === selection);
          tab = "map";
          render();
          requestAnimationFrame(() => setView(q.lat, q.lng, 16));
        }),
    );
    return;
  }
  renderSettings(p);
  paginatePanel(p);
}
function render() {
  closePicker();
  const isMap = tab === "map";
  $("heading").innerHTML =
    `<b>${role === "player" ? "Spieler" : "Partner"}</b> / ${tab === "map" ? (role === "player" ? "Deine Missionen" : "Mission Control") : tab === "list" ? "Missionen" : tab === "notifications" ? "Meldungen" : "Einstellungen"}`;
  $("headingInfo").textContent =
    quests.filter((q) => q.status !== "done").length + " OFFEN";
  $("mapwrap").classList.toggle("hidden", !isMap);
  $("sheet").classList.toggle("hidden", !isMap);
  $("page").classList.toggle("hidden", isMap);
  $("nav").innerHTML = [
    ["map", "map", "Karte"],
    ["list", "list", "Missionen"],
    ["settings", "user", "Einstellungen"],
  ]
    .map(
      ([k, i, l]) =>
        `<button data-tab="${k}" class="${tab === k ? "on" : ""}">${ico(i)}<span>${l}${k === "list" ? '<span id="missionCount" class="mission-count"></span>' : ""}</span></button>`,
    )
    .join("");
  updateMissionCount();
  renderBell();
  $("nav")
    .querySelectorAll("[data-tab]")
    .forEach(
      (b) =>
        (b.onclick = () => {
          tab = b.dataset.tab;
          closeSearch();
          closeFilter();
          render();
        }),
    );
  if (isMap) {
    renderSheet();
    requestAnimationFrame(() => {
      drawTiles();
      schedulePlaces();
    });
  } else {
    cancelPlaces();
    renderPage();
  }
}

for (let [id, i] of [
  ["searchToggle", "search"],
  ["filterToggle", "filter"],
  ["gps", "gps"],
])
  $(id).innerHTML = ico(i);
$("plus").onclick = () => setView(...mapCenter, zoom + 1);
$("minus").onclick = () => setView(...mapCenter, zoom - 1);
let locationRequest = 0;
function locatePlayer(manual = false) {
  const button = $("gps");
  if (!window.isSecureContext || !navigator.geolocation) {
    const message = "Standort ist über HTTPS mit Standortfreigabe verfügbar.";
    button.title = message;
    if (manual) toast(message);
    return;
  }
  const request = ++locationRequest;
  button.classList.add("locating");
  button.setAttribute("aria-busy", "true");
  function finish() {
    button.classList.remove("locating");
    button.removeAttribute("aria-busy");
  }
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      if (request !== locationRequest) return;
      finish();
      userPos = { lat: coords.latitude, lng: coords.longitude, heading: coords.heading };
      button.title = "Zum eigenen Standort";
      button.classList.add("located");
      if (manual || !cameraTouched) setView(userPos.lat, userPos.lng, 16);
      scheduleMarkers();
    },
    (error) => {
      if (request !== locationRequest) return;
      finish();
      const message = error.code === 1
        ? "Standortzugriff in den Browser- oder App-Berechtigungen freigeben."
        : "Standort gerade nicht verfügbar. Tippe auf das Standort-Symbol, um es erneut zu versuchen.";
      button.title = message;
      if (manual) toast(message);
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 },
  );
}
$("gps").onclick = () => locatePlayer(true);
let searchTimer = 0;
function closeSearch() {
  searchOpen = false;
  searchEpoch++;
  clearTimeout(searchTimer);
  clearSearchRequest();
  $("searchForm").classList.add("hidden");
  $("results").classList.add("hidden");
  $("searchToggle").classList.remove("on");
}
function closeFilter() {
  filterOpen = false;
  $("filterbox").classList.add("hidden");
  $("filterToggle").classList.remove("on");
  $("filterToggle").setAttribute("aria-expanded", "false");
}
$("searchToggle").onclick = () => {
  if (searchOpen) return closeSearch();
  closeFilter();
  searchOpen = true;
  $("searchInput").value = "";
  $("searchForm").classList.remove("hidden");
  $("searchToggle").classList.add("on");
  $("searchInput").focus();
};
function paginatePanel(root) {
  root.panelPaging?.disconnect();
  const viewport = document.createElement("div");
  viewport.className = "panel-viewport";
  const content = document.createElement("div");
  content.append(...root.childNodes);
  viewport.append(content);
  const controls = document.createElement("div");
  controls.className = "panel-pager hidden";
  controls.innerHTML = '<button type="button" aria-label="Vorheriger Abschnitt">↑</button><button type="button" aria-label="Nächster Abschnitt">↓</button>';
  const [previous, next] = controls.children;
  root.classList.add("paged-panel");
  root.replaceChildren(viewport, controls);

  function update() {
    const style = getComputedStyle(root);
    const available = root.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    controls.classList.toggle("hidden", content.getBoundingClientRect().height <= available + 1);
    previous.disabled = viewport.scrollTop < 1;
    next.disabled = viewport.scrollTop + viewport.clientHeight >= viewport.scrollHeight - 1;
  }

  previous.onclick = () => {
    viewport.scrollTop -= Math.max(1, viewport.clientHeight - 20);
  };
  next.onclick = () => {
    viewport.scrollTop += Math.max(1, viewport.clientHeight - 20);
  };
  viewport.addEventListener("scroll", update, { passive: true });
  const observer = new ResizeObserver(update);
  observer.observe(root);
  observer.observe(content);
  root.panelPaging = observer;
  update();
}

function renderPlaceFilters() {
  $("filters").innerHTML = poiCats.map((category) => `
    <button class="filter-chip" type="button" data-filter="${category}" aria-pressed="${visibleCats.has(category)}">
      ${ico(category)}<span>${E(cats[category])}</span><span class="filter-check">${ico("check")}</span>
    </button>`).join("");
}

function applyPlaceFilters() {
  store("visibleCats", [...visibleCats]);
  if (!showPOIs && visibleCats.size) {
    showPOIs = true;
    store("showPOIs", true);
    schedulePlaces();
  }
  drawMarkers();
  statusText();
}

$("filters").onclick = (event) => {
  const button = event.target.closest("[data-filter]");
  if (!button) return;
  const category = button.dataset.filter;
  if (visibleCats.has(category)) visibleCats.delete(category);
  else visibleCats.add(category);
  button.setAttribute("aria-pressed", visibleCats.has(category));
  applyPlaceFilters();
};
$("filterAll").onclick = () => {
  visibleCats = new Set(poiCats);
  renderPlaceFilters();
  applyPlaceFilters();
};
$("filterClear").onclick = () => {
  visibleCats.clear();
  renderPlaceFilters();
  applyPlaceFilters();
};
$("filterToggle").onclick = () => {
  if (filterOpen) return closeFilter();
  closeSearch();
  filterOpen = true;
  $("filterbox").classList.remove("hidden");
  $("filterToggle").classList.add("on");
  $("filterToggle").setAttribute("aria-expanded", "true");
  renderPlaceFilters();
};
paginatePanel($("filterbox"));

let searchAbort;
function clearSearchRequest() {
  searchAbort?.abort();
  searchAbort = null;
}
async function reverseLookup(lat, lng) {
  const params = new URLSearchParams({ lat, lon: lng });
  const result = await api("reverse?" + params);
  return result.places[0]?.name || "";
}

let localityTimer;
let localityKey = "";
let resolvedLocalityKey = "";
const localityCache = new Map();

function localityFromTiles() {
  if (!vectorReady || resolvedLocalityKey === localityKey || zoom < 10) return;
  const {width, height} = $("map").getBoundingClientRect();
  const [lat, lng] = mapCenter;
  const longitudeMeters = 111_000 * Math.cos(lat * Math.PI / 180);
  const edgeLng = vector.unproject([width, height / 2]).lng;
  let label = "";
  let nearest = Math.max(1000, Math.abs(edgeLng - lng) * longitudeMeters);
  for (const [sourceId, source] of Object.entries(vector.getStyle()?.sources || {})) {
    if (source.type !== "vector") continue;
    for (const place of vector.querySourceFeatures(sourceId, {sourceLayer: "place"})) {
      const props = place.properties || {};
      const name = props["name:de"] || props.name;
      if (!name || !["city", "town", "village", "hamlet"].includes(props.class) ||
          place.geometry?.type !== "Point") continue;
      const [placeLng, placeLat] = place.geometry.coordinates;
      const longitudeDelta = ((placeLng - lng + 540) % 360) - 180;
      const distance = Math.hypot(longitudeDelta * longitudeMeters, (placeLat - lat) * 111_000);
      if (distance < nearest) {
        nearest = distance;
        label = name;
      }
    }
  }
  $("mapstate").textContent = label;
}

function scheduleLocality() {
  if (tab !== "map") return;
  const [lat, lon] = mapCenter;
  const key = lat.toFixed(3) + "," + lon.toFixed(3);
  if (zoom < 10) {
    localityKey = "";
    clearTimeout(localityTimer);
    $("mapstate").textContent = "";
    return;
  }
  if (key === localityKey) {
    localityFromTiles();
    return;
  }
  localityKey = key;
  clearTimeout(localityTimer);
  const known = localityCache.get(key);
  if (known) {
    resolvedLocalityKey = key;
    $("mapstate").textContent = known;
    return;
  }
  $("mapstate").textContent = "";
  localityFromTiles();
  localityTimer = setTimeout(async () => {
    try {
      const result = await api("reverse?" + new URLSearchParams({
        lat: lat.toFixed(3), lon: lon.toFixed(3),
      }));
      const locality = result.places[0]?.locality;
      if (localityKey !== key || !locality) return;
      resolvedLocalityKey = key;
      $("mapstate").textContent = locality;
      localityCache.set(key, locality);
      if (localityCache.size > 60) localityCache.delete(localityCache.keys().next().value);
    } catch {
      if (localityKey === key) localityFromTiles();
    }
  }, 420);
}

function displayResults(items, notice = "", pg = 0) {
  let r = $("results"),
    size = window.innerHeight < 650 ? 2 : 3,
    n = Math.max(1, Math.ceil(items.length / size));
  pg = Math.min(pg, n - 1);
  r.classList.remove("hidden");
  r.innerHTML =
    (notice ? `<div class="note resultnote">${E(notice)}</div>` : "") +
    items
      .slice(pg * size, (pg + 1) * size)
      .map(
        (p, i) =>
          `<button type="button" data-result="${pg * size + i}">${ico(placeIcon(p.cat))} <span>${E(p.name)}</span><small>${E(p.cat === "other" ? "Adresse" : cats[displayCategory(p.cat)])}</small></button>`,
      )
      .join("") +
    (n > 1 ? pager(pg, n, "result") : "");
  r.querySelectorAll("[data-result]").forEach(
    (b) =>
      (b.onclick = () => {
        let p = items[Number(b.dataset.result)];
        closeSearch();
        setView(p.lat, p.lng, 16);
        if (role === "partner") selectPlace(p);
        else {
          selection = null;
          draft = null;
          focusPlace = p;
          renderSheet();
          drawMarkers();
        }
      }),
  );
  r.querySelectorAll("[data-step]").forEach(
    (b) =>
      (b.onclick = () =>
        displayResults(items, notice, pg + Number(b.dataset.step))),
  );
}
async function runSearch(epoch) {
  const q = $("searchInput").value.trim();
  if (q.length < 3 || epoch !== searchEpoch || !searchOpen) return;
  const local = livePlaces
    .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
    .slice(0, 6);
  displayResults(local, "Suche nach Adressen und Orten …");
  searchAbort = new AbortController();
  try {
    const params = new URLSearchParams({
      q,
      lat: mapCenter[0],
      lon: mapCenter[1],
    });
    const result = await api("search?" + params, {
      signal: AbortSignal.any([
        searchAbort.signal,
        AbortSignal.timeout(18_000),
      ]),
    });
    if (epoch !== searchEpoch || !searchOpen) return;
    displayResults(
      result.places.length ? result.places : local,
      result.places.length
        ? ""
        : local.length
          ? "Orte im Kartenausschnitt"
          : "Keine Adresse gefunden.",
    );
  } catch {
    if (epoch !== searchEpoch || !searchOpen) return;
    displayResults(
      local,
      "Live-Suche nicht erreichbar. " +
        (local.length ? "Kartenorte verfügbar." : "Ort auf der Karte wählen."),
    );
  }
}
function queueSearch(delay = 650) {
  clearTimeout(searchTimer);
  clearSearchRequest();
  let epoch = ++searchEpoch,
    q = $("searchInput").value.trim();
  if (q.length < 3) {
    $("results").classList.add("hidden");
    return;
  }
  displayResults([], "Suche …");
  searchTimer = setTimeout(() => runSearch(epoch), delay);
}
$("searchInput").addEventListener("input", () => queueSearch());
$("searchForm").onsubmit = (e) => {
  e.preventDefault();
  queueSearch(0);
};

let placesTimer = 0,
  placesAbort = null,
  lastLive = 0,
  activeBox = "",
  tilePlaces = [],
  osmPlaces = [],
  osmBox = "",
  poiGeneration = 0;
const liveCache = new Map();
function viewport(buffer = 0) {
  const r = map.getBoundingClientRect();
  const nw = screenToPoint(-r.width * buffer, -r.height * buffer);
  const se = screenToPoint(r.width * (1 + buffer), r.height * (1 + buffer));
  return {
    south: Math.min(nw[0], se[0]),
    west: nw[1],
    north: Math.max(nw[0], se[0]),
    east: se[1],
    width: r.width,
    height: r.height,
  };
}
function inside(p, b) {
  return (
    Number.isFinite(p.lat) &&
    Number.isFinite(p.lng) &&
    p.lat >= b.south &&
    p.lat <= b.north &&
    (b.west <= b.east
      ? p.lng >= b.west && p.lng <= b.east
      : p.lng >= b.west || p.lng <= b.east)
  );
}

function placeRank(place) {
  return (place.cat === "transport" ? 4 : 0) + (place.name === cats[place.cat] ? 1 : 0);
}

function mergePlaces() {
  if (tab !== "map") return;
  let b = viewport(0.35),
    out = [],
    keys = new Set();
  for (let p of [...osmPlaces, ...tilePlaces]) {
    if (!poiCats.includes(displayCategory(p.cat)) || !inside(p, b)) continue;
    let key = p.cat + ":" + p.lat.toFixed(4) + ":" + p.lng.toFixed(4);
    if (keys.has(key)) continue;
    keys.add(key);
    out.push(p);
  }
  livePlaces = out.sort((a, b) => placeRank(a) - placeRank(b) || a.id.localeCompare(b.id));
  liveLoaded =
    out.length > 0 ||
    osmBox === activeBox ||
    (!appConfig.overpassEnabled && vectorReady && vector.loaded());
  drawMarkers();
  statusText();
}
function readTilePlaces() {
  if (!vectorReady || zoom < minPoiZoom || tab !== "map") return;
  let b = viewport(0.35),
    out = [],
    seen = new Set();
  try {
    for (let [id, source] of Object.entries(vector.getStyle()?.sources || {})) {
      if (source.type !== "vector") continue;
      for (let f of vector.querySourceFeatures(id, { sourceLayer: "poi" })) {
        let p = f.properties || {},
          coords = f.geometry?.coordinates;
        if (f.geometry?.type !== "Point" || !coords) continue;
        let [lng, lat] = coords,
          cat = categoryForPlace(p),
          name = p["name:de"] || p.name || cats[cat];
        if (!poiCats.includes(displayCategory(cat)) || !inside({ lat, lng }, b)) continue;
        let key = cat + ":" + lat.toFixed(5) + ":" + lng.toFixed(5);
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ id: "tile:" + key, name, cat, lat, lng });
      }
    }
    const loaded = new Set(out.map((place) => place.id));
    tilePlaces = [
      ...out,
      ...tilePlaces.filter((place) => inside(place, b) && !loaded.has(place.id)),
    ];
    mergePlaces();
  } catch {}
}
function cancelPlaces() {
  clearTimeout(placesTimer);
  poiGeneration++;
  if (placesAbort) {
    placesAbort.abort();
    placesAbort = null;
  }
}
function schedulePlaces() {
  if (
    !appConfig ||
    tab !== "map" ||
    vectorLoading ||
    (vectorReady && vector.isMoving())
  )
    return;
  cancelPlaces();
  let b = viewport();
  if (zoom < minPoiZoom || !showPOIs || !b.width || !b.height) {
    livePlaces = [];
    tilePlaces = [];
    osmPlaces = [];
    activeBox = "";
    osmBox = "";
    liveLoaded = false;
    drawMarkers();
    statusText();
    return;
  }
  if (b.west > b.east || b.north - b.south > 0.18 || b.east - b.west > 0.25) {
    return;
  }
  let box = [b.south, b.west, b.north, b.east]
    .map((x) => x.toFixed(5))
    .join(",");
  activeBox = box;
  readTilePlaces();
  if (!appConfig.overpassEnabled || osmBox === box) {
    mergePlaces();
    return;
  }
  let cached = liveCache.get(box);
  if (cached && Date.now() - cached.at < 300000) {
    osmPlaces = cached.places;
    osmBox = box;
    poiError = false;
    mergePlaces();
    return;
  }
  let generation = poiGeneration;
  placesTimer = setTimeout(
    () => loadPlaces(box, generation),
    Math.max(900, lastLive + 10000 - Date.now()),
  );
}
async function loadPlaces(box, generation) {
  if (generation !== poiGeneration || tab !== "map" || zoom < minPoiZoom || !showPOIs)
    return;
  lastLive = Date.now();
  const controller = new AbortController();
  placesAbort = controller;
  try {
    const result = await api("places?" + new URLSearchParams({ bbox: box }), {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(19_000)]),
    });
    if (generation !== poiGeneration || box !== activeBox) return;
    const bounds = viewport();
    osmPlaces = result.places.filter((place) => inside(place, bounds));
    osmBox = box;
    liveCache.set(box, { at: Date.now(), places: osmPlaces });
    if (liveCache.size > 25) liveCache.delete(liveCache.keys().next().value);
    poiError = false;
    mergePlaces();
  } catch (error) {
    if (generation !== poiGeneration) return;
    if (error.status === 429) lastLive = Date.now() + 50_000;
    poiError = true;
    statusText();
  } finally {
    if (placesAbort === controller) placesAbort = null;
  }
}

const calendarIcon =
    '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>',
  clockIcon =
    '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
let picker = null,
  pickerType = "",
  pickerMonth = null;
const pad = (n) => String(n).padStart(2, "0");
function parseDate(v) {
  v = v.trim();
  if (!v) return "";
  let m = v.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/),
    iso = v.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m && !iso) return null;
  let y = +(m ? m[3] : iso[1]),
    mo = +(m ? m[2] : iso[2]),
    d = +(m ? m[1] : iso[3]),
    dt = new Date(y, mo - 1, d);
  return y >= 1000 &&
    dt.getFullYear() === y &&
    dt.getMonth() === mo - 1 &&
    dt.getDate() === d
    ? `${y}-${pad(mo)}-${pad(d)}`
    : null;
}
function dateDisplay(v) {
  let d = parseDate(v || "");
  if (d === null) return v;
  if (!d) return "";
  return d.split("-").reverse().join(".");
}
function parseTime(v) {
  v = v.trim();
  if (!v) return "";
  let m = v.match(/^(\d{1,2}):?(\d{2})$/);
  return m && +m[1] < 24 && +m[2] < 60 ? `${pad(+m[1])}:${m[2]}` : null;
}
function pager(pg, n, id) {
  return `<div class="pager" aria-label="Seiten"><button type="button" data-step="-1" ${pg === 0 ? "disabled" : ""} aria-label="Vorherige Seite">‹</button><span>${pg + 1} / ${n}</span><button type="button" data-step="1" ${pg >= n - 1 ? "disabled" : ""} aria-label="Nächste Seite">›</button></div>`;
}
function closePicker() {
  if (picker) {
    picker.remove();
    picker = null;
    pickerType = "";
  }
}
function positionPicker() {
  if (!picker) return;
  let field = $(pickerType),
    shell = document.querySelector(".shell");
  if (!field || !shell) return closePicker();
  let r = field.getBoundingClientRect(),
    b = shell.getBoundingClientRect(),
    w = Math.min(pickerType === "date" ? 292 : 230, b.width - 16);
  picker.style.width = w + "px";
  picker.style.left =
    Math.max(8, Math.min(r.left - b.left, b.width - w - 8)) + "px";
  let h = picker.offsetHeight,
    up = r.top - b.top - h - 5,
    down = r.bottom - b.top + 5;
  picker.style.top =
    Math.max(5, Math.min(up >= 5 ? up : down, b.height - h - 5)) + "px";
}
function bindPickers() {
  for (let k of ["date", "time"]) {
    let el = $(k);
    el.addEventListener("click", () => {
      if (pickerType !== k) openPicker(k);
    });
    el.addEventListener("focus", () => {
      if (pickerType !== k) openPicker(k);
    });
    $(k + "Icon").onclick = (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (pickerType === k) closePicker();
      else openPicker(k);
    };
    el.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closePicker();
      if (e.key === "Enter") {
        e.preventDefault();
        closePicker();
        el.blur();
      }
    });
    el.addEventListener("input", () => {
      if (k === "time" && /^\d{4}$/.test(el.value))
        el.value = el.value.slice(0, 2) + ":" + el.value.slice(2);
      if (k === "date" && /^\d{8}$/.test(el.value))
        el.value =
          el.value.slice(0, 2) +
          "." +
          el.value.slice(2, 4) +
          "." +
          el.value.slice(4);
      draft[k] = el.value;
    });
  }
}
function openPicker(k) {
  closePicker();
  pickerType = k;
  picker = document.createElement("div");
  picker.className = "inline-picker " + k + "-picker";
  picker.setAttribute("role", "dialog");
  picker.setAttribute(
    "aria-label",
    k === "date" ? "Kalender" : "Uhrzeit wählen",
  );
  document.querySelector(".shell").append(picker);
  if (k === "date") {
    let v = parseDate($("date").value),
      n = v ? new Date(v + "T12:00:00") : new Date();
    pickerMonth = new Date(n.getFullYear(), n.getMonth(), 1);
    renderCalendar();
  } else renderClock();
  positionPicker();
}
function renderCalendar() {
  let y = pickerMonth.getFullYear(),
    m = pickerMonth.getMonth(),
    n = new Date(y, m + 1, 0).getDate(),
    offset = (pickerMonth.getDay() + 6) % 7,
    sel = parseDate($("date").value),
    today = new Date();
  picker.innerHTML = `<div class="picker-head"><button type="button" data-month="-1" aria-label="Voriger Monat">‹</button><strong>${pickerMonth.toLocaleDateString("de-AT", { month: "long", year: "numeric" })}</strong><button type="button" data-month="1" aria-label="Nächster Monat">›</button></div><div class="calendar-grid">${["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"].map((x) => `<span>${x}</span>`).join("")}${Array.from({ length: offset }, () => "<i></i>").join("")}${Array.from(
    { length: n },
    (_, i) => {
      let v = `${y}-${pad(m + 1)}-${pad(i + 1)}`;
      return `<button type="button" data-day="${v}" class="${v === sel ? "chosen" : ""} ${today.getFullYear() === y && today.getMonth() === m && today.getDate() === i + 1 ? "today" : ""}">${i + 1}</button>`;
    },
  ).join("")}</div>`;
  picker.querySelectorAll("[data-month]").forEach(
    (b) =>
      (b.onclick = () => {
        pickerMonth = new Date(y, m + Number(b.dataset.month), 1);
        renderCalendar();
        positionPicker();
      }),
  );
  picker.querySelectorAll("[data-day]").forEach(
    (b) =>
      (b.onclick = () => {
        draft.date = b.dataset.day;
        $("date").value = dateDisplay(draft.date);
        closePicker();
        $("date").blur();
      }),
  );
}
function renderClock() {
  const now = new Date();
  const values = (parseTime($("time").value) ||
    `${pad(now.getHours())}:${pad(now.getMinutes())}`).split(":").map(Number);
  picker.innerHTML = `<div class="clock-picker">${["Stunde", "Minute"].map((label, index) => `
    <div><span>${label}</span>
    <button type="button" class="secondary" data-unit="${index}" data-delta="1" aria-label="${label} erhöhen">+</button>
    <output>${pad(values[index])}</output>
    <button type="button" class="secondary" data-unit="${index}" data-delta="-1" aria-label="${label} verringern">−</button>
    </div>`).join("")}</div>`;
  const outputs = picker.querySelectorAll("output");
  picker.querySelectorAll("[data-unit]").forEach((button) => {
    button.onclick = () => {
      const index = Number(button.dataset.unit);
      const limit = index === 0 ? 24 : 60;
      values[index] = (values[index] + Number(button.dataset.delta) + limit) % limit;
      outputs[index].textContent = pad(values[index]);
      draft.time = values.map(pad).join(":");
      $("time").value = draft.time;
    };
  });
}
function sizeDescription() {
  let el = $("description");
  if (!el) return;
  el.style.height = "auto";
  let cap = Math.max(36, Math.min(145, window.innerHeight - 510));
  el.style.height = Math.min(cap, Math.max(36, el.scrollHeight + 2)) + "px";
}
document.addEventListener(
  "pointerdown",
  (e) => {
    if (
      picker &&
      !picker.contains(e.target) &&
      !e.target.closest(".picker-field")
    )
      closePicker();
  },
  true,
);

let syncTimer;
let syncDelay = 3000;
let changeGeneration = 0;
let missionWritePending = false;

function feedback(error) {
  if (error.code === "LIFEFLOW_AUTH_REQUIRED") return showExpiredSession();
  toast(error.message || "Die Anfrage ist fehlgeschlagen.");
}

function updateMissionCount() {
  const count = $("missionCount");
  if (count) count.textContent = quests.length ? ` (${quests.length})` : "";
}

function updateMissionList(changed = false) {
  updateMissionCount();
  if (selection && !quests.some((q) => q.id === selection)) selection = null;
  $("headingInfo").textContent =
    quests.filter((q) => q.status !== "done").length + " OFFEN";
  if (tab === "map") {
    if (!draft && (selection || changed)) renderSheet();
    drawMarkers();
  } else if (tab === "list") renderPage();
}

function recipientOptions() {
  return '<option value="">Spieler auswählen</option>' + eligiblePlayers().map(
    (member) => `<option value="${E(member.id)}">${E(member.username)}</option>`,
  ).join("");
}

function teamRoster() {
  return members.map((member) => `<li><strong>${E(member.username)}${member.id === account.id ? " (du)" : ""}</strong>
    <span>${member.role === "player" ? "Spieler" : "Partner"}</span></li>`).join("");
}

function readTeam(data) {
  const roleChanged = data.user.role !== role;
  const membersChanged = JSON.stringify(data.members) !== JSON.stringify(members);
  account = data.user;
  role = account.role;
  members = data.members;
  if (roleChanged) {
    if (role !== "partner") draft = null;
    render();
  } else if (membersChanged) {
    if ($("teamRoster")) $("teamRoster").innerHTML = teamRoster();
    if ($("recipientId")) {
      $("recipientId").innerHTML = recipientOptions();
      if (!eligiblePlayers().some((member) => member.id === draft.recipientId)) {
        draft.recipientId = eligiblePlayers().length === 1 ? eligiblePlayers()[0].id : "";
      }
      $("recipientId").value = draft.recipientId;
    } else if (tab === "map" && !draft) renderSheet();
  }
}

async function pollMissions() {
  clearTimeout(syncTimer);
  const started = changeGeneration;
  try {
    const data = await api("missions");
    if (!account || started !== changeGeneration) return scheduleMissionPoll();
    if (!missionWritePending) {
      readTeam(data);
      if (data.unread !== unread) {
        unread = data.unread;
        renderBell();
        if (tab === "notifications" && !inboxNextRequested) loadInbox();
      }
      const changed = JSON.stringify(data.missions) !== JSON.stringify(quests);
      if (changed) {
        quests = data.missions;
        updateMissionList(true);
      }
    }
    syncDelay = 3000;
    syncFailed = false;
    ingressUnavailable = false;
  } catch (error) {
    if (!account || started !== changeGeneration) return;
    if (error.code === "LIFEFLOW_AUTH_REQUIRED") return showExpiredSession();
    ingressUnavailable = error.status === 401 && appConfig.ingress;
    syncFailed = true;
    syncDelay = Math.min(syncDelay * 2, 30_000);
  }
  statusText();
  scheduleMissionPoll();
}

function scheduleMissionPoll() {
  if (!account) return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(
    pollMissions,
    document.hidden ? Math.max(syncDelay, 15_000) : syncDelay,
  );
}

async function mutateMission(button, action) {
  if (missionWritePending) return;
  button.disabled = true;
  missionWritePending = true;
  changeGeneration++;
  try {
    await action();
    syncFailed = false;
    statusText();
    render();
  } catch (error) {
    if (!error.status) {
      syncFailed = true;
      statusText();
    }
    feedback(error);
  } finally {
    button.disabled = false;
    missionWritePending = false;
  }
}

function applyMission(mission) {
  const index = quests.findIndex((q) => q.id === mission.id);
  if (index >= 0) quests[index] = mission;
  else quests.unshift(mission);
}

function saveDraft(form) {
  const current = draft;
  const {
    id,
    title,
    description,
    address,
    lat,
    lng,
    cat,
    date,
    time,
    updated_at,
  } = current;
  return mutateMission(
    form.querySelector('button[type="submit"]'),
    async () => {
      const data = await api("missions" + (id ? "/" + id : ""), {
        method: id ? "PATCH" : "POST",
        body: {
          title,
          description,
          address,
          lat,
          lng,
          placeCategory: cat,
          date,
          time,
          updatedAt: updated_at,
          requestId: current.requestId,
          recipientId: current.recipientId,
        },
      });
      applyMission(data.mission);
      if (draft === current) {
        draft = null;
        focusPlace = null;
        selection = data.mission.id;
        geoEpoch++;
      }
      toast(id ? "Mission gespeichert" : "Mission erstellt");
    },
  );
}

function progressMission(mission, button) {
  const next = { open: "active", active: "done", done: "open" }[mission.status];
  return mutateMission(button, async () => {
    const data = await api("missions/" + mission.id, {
      method: "PATCH",
      body: { status: next, updatedAt: mission.updated_at },
    });
    applyMission(data.mission);
    toast(
      {
        done: "Mission erfüllt",
        active: "Mission gestartet",
        open: "Mission wieder geöffnet",
      }[next],
    );
  });
}

function deleteMission(mission, button) {
  return mutateMission(button, async () => {
    await api("missions/" + mission.id, { method: "DELETE" });
    quests = quests.filter((q) => q.id !== mission.id);
    if (selection === mission.id) selection = null;
    toast("Mission gelöscht");
  });
}

let inboxItems = [];
let inboxCursor = null;
let inboxRequest = 0;
let inboxNextRequested = false;
let inboxError = "";
let inboxLoading = false;
let pushRegistration;

const inboxTypes = {
  accepted: { label: "Angenommen", icon: "play" },
  completed: { label: "Abgeschlossen", icon: "check" },
  reopened: { label: "Wieder offen", icon: "list" },
};

function renderBell() {
  const button = $("notificationToggle");
  const visible = account && (role === "partner" || unread > 0 || tab === "notifications");
  button.classList.toggle("hidden", !visible);
  if (!visible) return;
  button.classList.toggle("on", tab === "notifications");
  button.setAttribute("aria-label", unread ? "Meldungen, " + unread + " ungelesen" : "Meldungen");
  button.innerHTML = ico("bell") + (unread ? "<small>" + (unread > 99 ? "99+" : unread) + "</small>" : "");
}

function openInbox() {
  if (!account) return;
  closeSearch();
  closeFilter();
  tab = "notifications";
  inboxItems = [];
  inboxCursor = null;
  inboxNextRequested = false;
  inboxError = "";
  inboxLoading = true;
  if (location.hash === "#meldungen") history.replaceState(null, "", location.pathname + location.search);
  render();
  loadInbox();
}

$("notificationToggle").onclick = () => {
  if (tab === "notifications") {
    tab = "map";
    inboxRequest++;
    render();
  } else openInbox();
};

async function loadInbox(before) {
  const requested = ++inboxRequest;
  try {
    const data = await api("notifications" + (before ? "?before=" + before : ""));
    if (tab !== "notifications" || requested !== inboxRequest) return;
    inboxItems = before ? [...inboxItems, ...data.items] : data.items;
    inboxCursor = data.nextBefore;
    inboxNextRequested = Boolean(before);
    unread = data.unread;
    inboxError = "";
    renderBell();
  } catch (error) {
    if (tab !== "notifications" || requested !== inboxRequest) return;
    inboxError = error.message;
  } finally {
    if (tab === "notifications" && requested === inboxRequest) {
      inboxLoading = false;
      renderPage();
    }
  }
}

function renderInbox(page) {
  const format = new Intl.DateTimeFormat("de-AT", {
    timeZone: appConfig.timezone, dateStyle: "medium", timeStyle: "short",
  });
  const cards = inboxItems.map((item) => {
    const kind = inboxTypes[item.kind];
    const canOpen = quests.some((mission) => mission.id === item.mission_id);
    const tag = canOpen ? "button" : "article";
    return `<${tag} class="inbox-event event-${item.kind} ${item.read_at ? "" : "event-unread"}"
      ${canOpen ? `data-inbox-mission="${E(item.mission_id)}"` : ""}>
      <span class="event-icon">${ico(kind.icon)}</span>
      <span class="event-copy"><strong>${E(item.mission_title)}</strong><small>${E(item.actor_name)} · ${kind.label}</small>
      <time datetime="${E(item.created_at)}">${E(format.format(new Date(item.created_at)))}</time></span>
    </${tag}>`;
  }).join("");
  page.innerHTML = `<div class="inbox-head"><h2>Meldungen</h2>
    ${unread && inboxItems.length ? '<button id="markInboxRead" class="secondary">Alle gelesen</button>' : ""}</div>
    <div class="inbox-list">${cards || (inboxLoading ? '<p class="note">Meldungen werden geladen …</p>' :
      '<p class="note">Sobald ein Spieler eine Mission annimmt oder abschließt, erscheint die Meldung hier.</p>')}</div>
    ${inboxError ? `<p class="note" role="status">${E(inboxError)}</p><button id="retryInbox" class="secondary">Erneut versuchen</button>` : ""}
    ${inboxCursor ? '<button id="olderInbox" class="secondary">Ältere Meldungen</button>' : ""}
    <div class="inbox-push"><button id="pushToggle" class="secondary hidden"></button><p class="note" id="pushInfo"></p></div>`;
  page.querySelectorAll("[data-inbox-mission]").forEach((button) => {
    button.onclick = () => {
      const mission = quests.find((q) => q.id === button.dataset.inboxMission);
      if (!mission) return;
      selection = mission.id;
      draft = null;
      focusPlace = null;
      tab = "map";
      render();
      requestAnimationFrame(() => setView(mission.lat, mission.lng, 16));
    };
  });
  if ($("retryInbox")) $("retryInbox").onclick = () => loadInbox();
  if ($("olderInbox")) $("olderInbox").onclick = () => loadInbox(inboxCursor);
  if ($("markInboxRead")) $("markInboxRead").onclick = async () => {
    try {
      const data = await api("notifications/read", {method: "POST", body: {through: inboxItems[0].id}});
      unread = data.unread;
      renderBell();
      if (tab === "notifications") loadInbox();
    } catch (error) { feedback(error); }
  };
  paginatePanel(page);
  updatePushControls();
}

async function updatePushControls() {
  const button = $("pushToggle");
  const message = $("pushInfo");
  if (!button || !message) return;
  if (appConfig.ingress || !window.isSecureContext || !("PushManager" in window) || !("Notification" in window)) {
    message.textContent = "Handy-Push ist in der eigenständigen, installierten HTTPS-Web-App verfügbar.";
    return;
  }
  if (!pushRegistration) {
    message.textContent = "Der Browser bereitet Handy-Push vor.";
    return;
  }
  let subscription;
  let publicKey;
  try {
    subscription = await pushRegistration.pushManager.getSubscription();
    if (subscription) {
      const status = await api("push/status", {method: "POST", body: {endpoint: subscription.endpoint}});
      if (!status.enabled) {
        await subscription.unsubscribe();
        subscription = null;
      }
    }
    if (!subscription) ({publicKey} = await api("push"));
  } catch (error) {
    message.textContent = error.message;
    return;
  }
  if (!button.isConnected) return;
  button.textContent = subscription ? "Handy-Push ausschalten" : "Handy-Push einschalten";
  button.classList.remove("hidden");
  message.textContent = subscription ? "Auf diesem Gerät eingeschaltet." : "";
  button.onclick = async () => {
    button.disabled = true;
    try {
      if (subscription) {
        await api("push", {method: "DELETE", body: {endpoint: subscription.endpoint}});
        await subscription.unsubscribe();
      } else {
        const permission = Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
        if (permission !== "granted") {
          message.textContent = "Erlaube Benachrichtigungen in den Browser-Einstellungen.";
          return;
        }
        const active = await pushRegistration.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: publicKey});
        try {
          await api("push", {method: "POST", body: active.toJSON()});
        } catch (error) {
          await active.unsubscribe().catch(() => {});
          throw error;
        }
      }
      updatePushControls();
    } catch (error) {
      message.textContent = error.message || "Handy-Push konnte nicht geändert werden.";
    } finally { button.disabled = false; }
  };
}

function setAccountMessage(text) {
  const message = $("accountMessage");
  if (message) message.textContent = text;
}

function renderSettings(page) {
  page.innerHTML = `<h2>Einstellungen</h2><div class="account-settings">
    <div class="setting"><span><strong>${E(account.username)}</strong>
    <small>${account.admin ? "Hauptkonto · " : ""}LifeFlow ${E(appConfig.version)}</small></span>
    <button class="secondary" id="logout">Abmelden</button></div>
    <section class="team-panel">
      <h3>Team</h3>
      <div class="role-options" aria-label="Deine Rolle">
        <button type="button" class="filter-chip" data-role="player" aria-pressed="${role === "player"}">${ico("user")} Spieler</button>
        <button type="button" class="filter-chip" data-role="partner" aria-pressed="${role === "partner"}">${ico("list")} Partner</button>
      </div>
      <p class="note">Partner vergeben Missionen. Spieler nehmen sie an.</p>
      <ul class="team-roster" id="teamRoster">${teamRoster()}</ul>
      ${account.admin ? '<button class="secondary" id="invite">Person einladen</button>' : ""}
      <div class="invite-panel hidden" id="invitePanel">
        <label for="inviteCode">Code zum Einlösen · 24 Stunden gültig</label>
        <input id="inviteCode" readonly>
        <button class="secondary" id="copyInvite">Code kopieren</button>
        <p class="note">Die eingeladene Person öffnet LifeFlow und wählt „Einladung einlösen“.</p>
      </div>
    </section>
    <div id="accountMessage" class="note" role="status"></div>
    <div class="setting"><label for="showAddress">Ortsfeld im Formular anzeigen</label>
    <input id="showAddress" type="checkbox" ${settings.showAddress ? "checked" : ""}></div>
    <div class="setting"><label for="showPOIs">Kartenorte anzeigen</label>
    <input id="showPOIs" type="checkbox" ${showPOIs ? "checked" : ""}></div>
    <div class="setting"><label for="providerChoice">Navigation</label><select id="providerChoice">
    <option value="auto">Automatisch</option><option value="apple">Apple Maps</option>
    <option value="google">Google Maps</option></select></div>
    <details><summary>Passwort ändern</summary><form id="changePassword" class="form">
    <label for="currentPassword">Bisheriges Passwort</label><input id="currentPassword" name="currentPassword"
      type="password" maxlength="200" autocomplete="current-password" required>
    <label for="newPassword">Neues Passwort</label><input id="newPassword" name="password"
      type="password" minlength="12" maxlength="200" autocomplete="new-password" required>
    <button class="primary" type="submit">Passwort speichern</button></form></details>
    <p class="note">Zeitzone für Termine · ${E(appConfig.timezone)}. Zur Ortssuche und Kartenanzeige
      werden Suchbegriffe und Koordinaten an die konfigurierten Kartendienste gesendet.</p></div>`;
  page.querySelectorAll("[data-role]").forEach((button) => {
    button.onclick = async () => {
      if (button.dataset.role === role || missionWritePending) return;
      missionWritePending = true;
      changeGeneration++;
      page.querySelectorAll("[data-role]").forEach((item) => { item.disabled = true; });
      try {
        const data = await api("role", {method: "PATCH", body: {role: button.dataset.role}});
        readTeam(data);
        setAccountMessage("Rolle gespeichert. Deine Missionen bleiben erhalten.");
      } catch (error) {
        setAccountMessage(error.message);
      } finally {
        missionWritePending = false;
        page.querySelectorAll("[data-role]").forEach((item) => { item.disabled = false; });
      }
    };
  });
  $("copyInvite").onclick = async () => {
    const input = $("inviteCode");
    try {
      await navigator.clipboard.writeText(input.value);
      setAccountMessage("Einladungscode kopiert");
    } catch {
      input.focus();
      input.select();
      setAccountMessage("Code markieren und kopieren.");
    }
  };
  $("showAddress").onchange = (e) => {
    settings.showAddress = e.target.checked;
    store("settings", settings);
  };
  $("showPOIs").onchange = (e) => {
    showPOIs = e.target.checked;
    store("showPOIs", showPOIs);
  };
  const nav = $("providerChoice");
  nav.value = settings.routeProvider || "auto";
  nav.onchange = () => {
    settings.routeProvider = nav.value;
    store("settings", settings);
  };
  $("logout").onclick = async () => {
    try {
      const subscription = await pushRegistration?.pushManager.getSubscription().catch(() => null);
      await api("logout", { method: "POST", body: {pushEndpoint: subscription?.endpoint} });
      await subscription?.unsubscribe().catch(() => {});
      leaveApp();
      showAuth("login");
    } catch (error) {
      feedback(error);
    }
  };
  if ($("invite"))
    $("invite").onclick = async () => {
      const button = $("invite");
      button.disabled = true;
      try {
        const data = await api("invite", { method: "POST" });
        $("inviteCode").value = data.code;
        $("invitePanel").classList.remove("hidden");
        setAccountMessage("Einladung erstellt.");
        $("inviteCode").focus();
        $("inviteCode").select();
      } catch (error) {
        setAccountMessage(error.message);
      } finally {
        button.disabled = false;
      }
    };
  $("changePassword").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      await api("password", {
        method: "POST",
        body: Object.fromEntries(new FormData(form)),
      });
      form.reset();
      setAccountMessage(
        "Passwort gespeichert. Andere Sitzungen wurden beendet.",
      );
    } catch (error) {
      setAccountMessage(error.message);
    } finally {
      button.disabled = false;
    }
  };
}

function showAuth(mode, message = "") {
  const gate = $("accountGate");
  const label = {
    setup: "Hauptkonto einrichten",
    login: "Anmelden",
    redeem: "Teamkonto anlegen",
  }[mode];
  const code = mode === "setup" ? "setupCode" : "inviteCode";
  gate.innerHTML = `<div class="brand">Life<em>Flow</em></div><h1>${label}</h1>
    <form class="form" id="authForm">
    ${
      mode === "login"
        ? ""
        : `<label for="authCode">${mode === "setup" ? "Einrichtungscode" : "Einladungscode"}</label>
      <input id="authCode" name="${code}" type="${mode === "setup" ? "password" : "text"}" required autocomplete="off">`
    }
    <label for="username">Benutzername</label>
    <input name="username" id="username" required maxlength="40" autocapitalize="off" autocomplete="username">
    <label for="password">Passwort</label>
    <input name="password" id="password" type="password" required minlength="12" maxlength="200"
      autocomplete="${mode === "login" ? "current-password" : "new-password"}">
    <button type="submit" class="primary">${label}</button>
    <p id="authMessage" class="note" role="status">${E(message)}</p></form>
    ${
      mode === "setup"
        ? ""
        : `<button id="authSwitch" class="secondary">
    ${mode === "login" ? "Einladung einlösen" : "Zur Anmeldung"}</button>`
    }`;
  paginatePanel(gate);
  if ($("authSwitch"))
    $("authSwitch").onclick = () =>
      showAuth(mode === "login" ? "redeem" : "login");
  $("authForm").onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button");
    button.disabled = true;
    try {
      if (appConfig.cookieSecure && location.protocol !== "https:" && !window.isSecureContext) {
        throw new Error("Öffne " + (appConfig.ingress ? "Home Assistant" : "LifeFlow") + " über HTTPS. Über HTTP blockiert dein Browser die sichere Anmeldung.");
      }
      const data = await api(mode, {
        method: "POST",
        body: Object.fromEntries(new FormData(form)),
      });
      const confirmed = await api("session");
      if (confirmed.user?.id !== data.user.id) {
        if (appConfig.ingress && location.protocol !== "https:") {
          throw new Error("Home Assistant konnte die Anmeldung nicht speichern. Öffne LifeFlow über HTTPS oder prüfe „ingress_secure_cookie“.");
        }
        throw new Error(appConfig.ingress
          ? "Die Anmeldung wurde in Home Assistant nicht gespeichert. Öffne LifeFlow erneut über die Seitenleiste."
          : "Der Browser konnte die Anmeldung nicht speichern. Prüfe, ob Cookies für LifeFlow erlaubt sind.");
      }
      appConfig = confirmed;
      enterApp(confirmed.user);
    } catch (error) {
      $("authMessage").textContent =
        error.message || "LifeFlow ist nicht erreichbar.";
    } finally {
      button.disabled = false;
    }
  };
}

function leaveApp() {
  account = null;
  quests = [];
  members = [];
  unread = 0;
  inboxItems = [];
  inboxRequest++;
  changeGeneration++;
  clearTimeout(syncTimer);
  cancelPlaces();
  closePicker();
  closeSearch();
  closeFilter();
  draft = null;
  selection = null;
  focusPlace = null;
  userPos = null;
  locationRequest++;
  cameraTouched = false;
  document.querySelector(".shell").classList.add("hidden");
  $("accountGate").classList.remove("hidden");
}

function showExpiredSession() {
  if (!account) return;
  leaveApp();
  showAuth("login", "Deine LifeFlow-Sitzung ist abgelaufen. Melde dich erneut an.");
}

function enterApp(user) {
  account = user;
  role = user.role;
  tab = "map";
  syncFailed = false;
  ingressUnavailable = false;
  $("accountGate").classList.add("hidden");
  document.querySelector(".shell").classList.remove("hidden");
  statusText();
  render();
  if (!vector && vectorLoading) startVector();
  locatePlayer();
  pollMissions();
  if (location.hash === "#meldungen") openInbox();
  if (!appConfig.ingress && window.isSecureContext) {
    navigator.serviceWorker?.register("sw.js").then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        pushRegistration = registration;
        if (tab === "notifications" && account) updatePushControls();
      }).catch(() => {});
  }
}

window.addEventListener("offline", statusText);
window.addEventListener("online", () => {
  statusText();
  schedulePlaces();
  localityKey = "";
  scheduleLocality();
});
navigator.serviceWorker?.addEventListener("message", (event) => {
  if (event.data?.type === "lifeflow:notifications" && account) openInbox();
});

async function initialize() {
  try {
    appConfig = await api("session");
    if (appConfig.user) enterApp(appConfig.user);
    else showAuth(appConfig.setupRequired ? "setup" : "login");
  } catch (error) {
    const gate = $("accountGate");
    gate.innerHTML =
      `<div class="brand">Life<em>Flow</em></div><p>${E(error.message || "LifeFlow ist derzeit offline.")}</p>` +
      '<button class="secondary" id="retryStartup">Erneut versuchen</button>';
    $("retryStartup").onclick = initialize;
  }
}
initialize();
