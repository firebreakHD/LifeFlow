import { config } from './settings.js';

const dayMs = 86_400_000;
const localClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: config.timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
});

function fields(timestamp) {
  return Object.fromEntries(localClock.formatToParts(timestamp)
    .filter(({type}) => type !== 'literal').map(({type, value}) => [type, value]));
}

export function localDay(timestamp = Date.now()) {
  const {year, month, day} = fields(timestamp);
  return [year, month, day].join('-');
}

function localOffset(timestamp) {
  const {year, month, day, hour, minute, second} = fields(timestamp);
  return Date.UTC(+year, +month - 1, +day, +hour, +minute, +second) - timestamp;
}

export function missionInstant(date, time) {
  const wall = Date.parse(date + 'T' + time + ':00Z');
  const candidates = [...new Set([localOffset(wall - dayMs), localOffset(wall + dayMs)])]
    .map(offset => wall - offset).sort((a, b) => a - b);
  // Earlier during the repeated hour; move forward by the gap during spring DST.
  const instant = candidates.find(value => value + localOffset(value) === wall) ?? candidates.at(-1);
  return new Date(instant).toISOString();
}
