import test from 'node:test';
import assert from 'node:assert/strict';
import {categoryForPlace, categoryFromName, missionCategory} from '../public/categories.js';
import {driveTime, resolveLighting, weatherKind} from '../public/map-presentation.js';
import {routeURL} from '../public/api-client.js';

test('Ortsnamen und Titel (inklusive verbreiteter Schreibvarianten)', () => {
  const cases = {
    'Polytechnische Schule St. Pölten': 'school', 'Poly holen': 'school',
    'Polytehnscihe': 'school', 'Polytehnische': 'school', 'Volksschule Dr. Körner': 'school',
    'SPAR Express': 'supermarket', 'Billa Plus': 'supermarket', 'Zum Hofer': 'supermarket',
    'Lidl': 'supermarket', 'EUROSPAR': 'supermarket',
    'Dr. Mayer': 'doctor', 'Doktor Berger': 'doctor', 'Ro ktor': 'other',
    'Roktor Berger': 'doctor', 'Stadt-Apotheke': 'pharmacy', 'Aptokege': 'pharmacy',
    'Fußballplatz': 'sport', 'fusbla platz': 'sport', 'Freizeitzentrum': 'sport',
    'Kino': 'fun', 'Bäckerei': 'coffee', 'Raiffeisenbank': 'bank',
    'Spargelstraße 9': 'other', 'Polymere GmbH': 'other', 'Andreas': 'other',
    'Hoferstraße 2': 'other', 'Fußballerweg 2': 'other', 'Kartenpunkt': 'other',
  };
  for (const [name, expected] of Object.entries(cases)) assert.equal(categoryFromName(name), expected, name);
});

test('OSM, Photon und Vektorkacheln teilen sich die Kategorien', () => {
  const cases = [
    [{amenity: 'school', name: 'Dr. Karl'}, 'school'],
    [{amenity: 'pharmacy'}, 'pharmacy'],
    [{healthcare: 'doctor'}, 'doctor'],
    [{amenity: 'fuel', name: 'SPAR Express'}, 'fuel'],
    [{shop: 'convenience'}, 'supermarket'],
    [{shop: 'clothes', name: 'Modehaus'}, 'shop'],
    [{name: 'Spar', class: 'shop'}, 'supermarket'],
    [{class: 'school'}, 'school'],
    [{class: 'sport', subclass: 'pitch'}, 'sport'],
    [{class: 'healthcare', subclass: 'pharmacy'}, 'pharmacy'],
    [{class: 'grocery'}, 'supermarket'],
    [{leisure: 'stadium'}, 'sport'],
    [{leisure: 'park', name: 'Fußballplatz'}, 'park'],
  ];
  for (const [tags, expected] of cases) assert.equal(categoryForPlace(tags), expected);
  assert.equal(missionCategory('pharmacy', 'Billa'), 'pharmacy');
  assert.equal(missionCategory('other', 'Zum Billa'), 'supermarket');
  assert.equal(missionCategory('other', 'Hol mich ab'), 'other');
});

test('Navigation überträgt das Ziel ohne Startpunkt', () => {
  const p = {lat: 48, lng: 15};
  assert.match(routeURL(p, 'auto', 'iPhone', '', 5), /maps\.apple\.com\/\?daddr=48%2C15&dirflg=d$/);
  assert.match(routeURL(p, 'auto', 'Safari', 'MacIntel', 5), /maps\.apple\.com/);
  assert.match(routeURL(p, 'auto', 'Android', '', 5), /google\.com/);
  assert.match(routeURL(p, 'auto', 'Desktop', 'MacIntel', 0), /google\.com/);
  assert.match(routeURL(p, 'google', 'iPad', '', 5), /google\.com/);
  assert.match(routeURL(p, 'apple', 'Desktop', '', 0), /maps\.apple\.com/);
});


test('Autofahrzeit wird ohne Teilminuten angegeben', () => {
  assert.equal(driveTime(50), '50 Sek.');
  assert.equal(driveTime(306), '5 Min.');
  assert.equal(driveTime(2710), '45 Min.');
  assert.equal(driveTime(3930), '1 Std. 6 Min.');
});

test('Automatische Beleuchtung und Niederschlag folgen dem Kartenwetter', () => {
  const sunrise = Date.parse('2026-12-09T06:24:00Z') / 1000;
  const sunset = Date.parse('2026-12-09T15:10:00Z') / 1000;
  const weather = {sunrise, sunset, isDay:true};
  assert.equal(resolveLighting('auto', weather, new Date('2026-12-09T12:00:00Z')), 'day');
  assert.equal(resolveLighting('auto', weather, new Date('2026-12-09T16:00:00Z')), 'night');
  assert.equal(resolveLighting('night', weather), 'night');
  assert.equal(weatherKind(65), 'rain');
  assert.equal(weatherKind(73), 'snow');
});
