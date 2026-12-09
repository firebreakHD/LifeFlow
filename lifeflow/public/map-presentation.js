const imagery = 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
const elevation = 'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png';
const rain = [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99];
const snow = [71, 73, 75, 77, 85, 86];

export function driveTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '';
  const whole = Math.round(seconds);
  if (whole < 60) return whole + ' Sek.';
  const rounded = Math.round(seconds / 60);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;
  return hours ? hours + ' Std.' + (mins ? ' ' + mins + ' Min.' : '') : rounded + ' Min.';
}

export function weatherKind(code) {
  return snow.includes(code) ? 'snow' : rain.includes(code) ? 'rain' : 'clear';
}

export function resolveLighting(preference, conditions, date = new Date()) {
  if (preference === 'day' || preference === 'night') return preference;
  const seconds = date.valueOf() / 1000;
  if (conditions?.sunrise && conditions?.sunset &&
      Math.abs(seconds - (conditions.sunrise + conditions.sunset) / 2) < 86400) {
    return seconds >= conditions.sunrise && seconds < conditions.sunset ? 'day' : 'night';
  }
  if (conditions) return conditions.isDay ? 'day' : 'night';
  return date.getHours() >= 6 && date.getHours() < 20 ? 'day' : 'night';
}

function monochrome(value, context) {
  if (Array.isArray(value)) return value.map(node => monochrome(node, context));
  if (typeof value !== 'string' || !/^(?:#|rgba?\(|hsla?\(|white$|black$)/i.test(value)) return value;
  context.clearRect(0, 0, 1, 1);
  context.fillStyle = '#000000';
  context.fillStyle = value;
  context.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
  const gray = Math.round(r * 0.2126 + g * 0.7152 + b * 0.0722);
  return `rgba(${gray},${gray},${gray},${a / 255})`;
}

export function configureBasemap(map, {mode, light}) {
  const layers = map.getStyle().layers;
  const context = mode === '2d' ? document.createElement('canvas').getContext('2d', {willReadFrequently:true}) : null;
  for (const layer of layers) {
    const source = layer['source-layer'];
    if (['poi', 'park'].includes(source) || (mode === '3d' && !['place', 'transportation_name'].includes(source))) {
      map.setLayoutProperty(layer.id, 'visibility', 'none');
    } else if (mode === '3d' && layer.type === 'symbol') {
      map.setPaintProperty(layer.id, 'text-color', '#fdf9f4');
      map.setPaintProperty(layer.id, 'text-halo-color', '#192329');
      map.setPaintProperty(layer.id, 'text-halo-width', 1.4);
    } else if (context) {
      for (const [property, value] of Object.entries(layer.paint || {})) {
        if (property.endsWith('color')) map.setPaintProperty(layer.id, property, monochrome(value, context));
      }
    }
  }
  if (mode !== '3d') return;
  map.addSource('lifeflow-imagery', {type:'raster', tiles:[imagery], tileSize:256, maxzoom:19,
    attribution:'Imagery © Esri, Vantor, Earthstar Geographics and the GIS User Community'});
  map.addLayer({id:'lifeflow-imagery', type:'raster', source:'lifeflow-imagery',
    paint:{'raster-brightness-max': light === 'night' ? 0.56 : 1, 'raster-saturation': light === 'night' ? -0.32 : 0}}, layers[0]?.id);
  map.addSource('lifeflow-elevation', {type:'raster-dem', tiles:[elevation], encoding:'terrarium', tileSize:256,
    maxzoom:15, attribution:'Elevation © Mapzen Terrain Tiles'});
  map.setTerrain({source:'lifeflow-elevation', exaggeration:1.15});
}
