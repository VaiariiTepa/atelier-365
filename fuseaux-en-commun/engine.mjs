/** Fuseaux en commun — dates grégoriennes civiles et instants UTC. */
export const TAHITI = "Pacific/Tahiti";
export const cities = {
  [TAHITI]: "Tahiti", "Pacific/Marquesas": "Marquises", "Pacific/Gambier": "Gambier",
  "Pacific/Auckland": "Auckland", "Pacific/Noumea": "Nouméa", "Pacific/Honolulu": "Honolulu",
  "America/Los_Angeles": "Los Angeles", "America/New_York": "New York",
  "America/Toronto": "Montréal", "Europe/Paris": "Paris", "Europe/London": "Londres",
  "Asia/Tokyo": "Tokyo", "Asia/Kolkata": "New Delhi", "Australia/Sydney": "Sydney"
};
const minute = 60_000;
const formatters = new Map();
export function local(instant, zone) {
  if (!formatters.has(zone)) formatters.set(zone, new Intl.DateTimeFormat("en-CA", {
    timeZone: zone, calendar:"gregory", numberingSystem:"latn", year:"numeric", month:"2-digit",
    day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23"
  }));
  const values = Object.fromEntries(formatters.get(zone).formatToParts(instant).map(({type,value}) => [type,value]));
  const {year,month,day,hour,minute: mins} = values;
  const offset=(Date.UTC(+year,+month-1,+day,+hour,+mins)-Math.floor(instant/minute)*minute)/minute;
  return { offset, date:`${year}-${month}-${day}`, time:`${hour}:${mins}`, minutes:Number(hour)*60+Number(mins) };
}
export function parseTime(s) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s) ? Number(s.slice(0,2))*60+Number(s.slice(3)) : NaN;
}
export function validDate(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || s < "2020-01-01" || s > "2100-12-31") return false;
  const t = Date.parse(s+"T00:00:00Z");
  return Number.isFinite(t) && new Date(t).toISOString().slice(0,10) === s;
}
export function slots(date, participants, duration=30) {
  if (!validDate(date)) throw Error("Choisis une date valide entre 2020 et 2100.");
  if (!participants || participants.length < 2 || participants.length > 4 ||
      participants[0].zone !== TAHITI ||
      new Set(participants.map(p=>p.zone)).size !== participants.length)
    throw Error("Choisis au moins deux lieux différents, dont Tahiti.");
  if (![30,60].includes(duration)) throw Error("Durée inconnue.");
  const windows = participants.map(({zone,start,end}) => {
    if (!Object.hasOwn(cities,zone)) throw Error("Ce lieu n’est pas disponible.");
    const a=parseTime(start), b=parseTime(end);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a >= b)
      throw Error(`À ${cities[zone]}, l’heure de fin doit être après le début.`);
    return {zone,a,b};
  });
  // Walk real instants (no local wall-clock reverse conversion). Reject a candidate
  // if an offset changes during the slot, including at its end; endpoints are then unambiguous.
  const anchor = Date.parse(date+"T00:00:00Z");
  const matches=[];
  const details=new Map();
  function at(t,zone) {
    const key = `${t}|${zone}`;
    if (!details.has(key)) details.set(key, local(t,zone));
    return details.get(key);
  }
  for (let t=anchor-16*60*minute; t<anchor+40*60*minute; t+=30*minute) {
    if (at(t,TAHITI).date !== date) continue;
    const rows = [];
    for (const {zone,a,b} of windows) {
      const s=at(t,zone), e=at(t+duration*minute,zone);
      if (s.date !== e.date || s.minutes<a || e.minutes>b || e.minutes-s.minutes!==duration) break;
      // All supported zones have at most one offset transition during any 60-minute span.
      rows.push({zone, start:s.time, end:e.time, date:s.date, offset:s.offset});
    }
    if(rows.length===windows.length) matches.push({t, rows});
  }
  return matches;
}
export const frDate = date => new Intl.DateTimeFormat("fr-FR", {
  dateStyle:"full", timeZone:"UTC"
}).format(new Date(date+"T00:00:00Z"));
