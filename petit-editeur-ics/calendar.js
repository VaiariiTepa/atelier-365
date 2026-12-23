(function (root, make) {
  'use strict';
  const calendar = make();
  if (typeof module === 'object' && module.exports) module.exports = calendar;
  else root.AtlasICS = calendar;
})(globalThis, function () {
  'use strict';
  const encoder = new TextEncoder();
  const dateRE = /^(\d{4})-(\d{2})-(\d{2})$/u;
  const timeRE = /^(\d{2}):(\d{2})$/u;
  const digit = x => String(x).padStart(2, '0');
  const leap = x => x % 4 === 0 && (x % 100 !== 0 || x % 400 === 0);
  const maxDays = (y, m) => [31, leap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  function parseDate(value) {
    const r = typeof value === 'string' && dateRE.exec(value);
    if (!r) return null;
    const [year, month, day] = r.slice(1).map(Number);
    return year < 1900 || year > 9999 || month < 1 || month > 12 || day < 1 || day > maxDays(year, month)
      ? null : {year, month, day, stamp: r[1] + r[2] + r[3]};
  }
  function parseTime(value) {
    const r = typeof value === 'string' && timeRE.exec(value);
    if (!r || Number(r[1]) > 23 || Number(r[2]) > 59) return null;
    return {hours: r[1], minutes: r[2], stamp: r[1] + r[2] + '00'};
  }
  function localDateValue(now = new Date()) {
    return String(now.getFullYear()).padStart(4, '0') + '-' + digit(now.getMonth() + 1) + '-' + digit(now.getDate());
  }
  function prettyCivil(dateText, timeText) {
    const d = parseDate(dateText), h = parseTime(timeText);
    if (!d || !h) return '—';
    const utc = new Date(0);
    utc.setUTCFullYear(d.year, d.month - 1, d.day);
    return new Intl.DateTimeFormat('fr-FR', {timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric'})
      .format(utc) + ' · ' + Number(h.hours) + ' h ' + h.minutes;
  }
  function cleanText(value) {
    return String(value ?? '')
      .replace(/\r\n?|[\u2028\u2029]/gu, '\n')
      .replace(/[\ud800-\udfff]/gu, '�')
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/gu, '')
      .normalize('NFC').trim();
  }
  function escapeText(value) {
    return value.replace(/\\/gu, '\\\\').replace(/\n/gu, '\\n').replace(/;/gu, '\\;').replace(/,/gu, '\\,');
  }
  function foldLine(line) {
    const result = [];
    let part = '', size = 0;
    for (const char of line) {
      const bytes = encoder.encode(char).length;
      if (size + bytes > 75) {
        result.push(part);
        part = ' ';
        size = 1;
      }
      part += char;
      size += bytes;
    }
    result.push(part);
    return result.join('\r\n');
  }
  function validate(fields = {}) {
    const values = {
      title: cleanText(fields.title), place: cleanText(fields.place), notes: cleanText(fields.notes),
      startDate: fields.startDate, startTime: fields.startTime,
      endDate: fields.endDate, endTime: fields.endTime,
    };
    const errors = {};
    if (!values.title) errors.title = 'Écris un nom pour l’événement.';
    else if ([...values.title].length > 120) errors.title = 'Choisis un nom de 120 caractères ou moins.';
    const startDate = parseDate(values.startDate), startTime = parseTime(values.startTime);
    const endDate = parseDate(values.endDate), endTime = parseTime(values.endTime);
    if (!startDate) errors.startDate = 'Choisis une date de début valide (1900 à 9999).';
    if (!startTime) errors.startTime = 'Choisis une heure de début valide.';
    if (!endDate) errors.endDate = 'Choisis une date de fin valide (1900 à 9999).';
    if (!endTime) errors.endTime = 'Choisis une heure de fin valide.';
    const start = startDate && startTime ? startDate.stamp + 'T' + startTime.stamp : null;
    const end = endDate && endTime ? endDate.stamp + 'T' + endTime.stamp : null;
    if (start && end && end <= start) {
      if (endDate.stamp < startDate.stamp) errors.endDate = 'La date de fin ne peut pas précéder le début.';
      else errors.endTime = 'La fin doit être après le début. Après minuit, avance la date de fin.';
    }
    if ([...values.place].length > 120) errors.place = 'Choisis un lieu de 120 caractères ou moins.';
    if ([...values.notes].length > 1500) errors.notes = 'Garde les notes à 1 500 caractères ou moins.';
    return {ok: Object.keys(errors).length === 0, errors, values, start, end};
  }
  function filename(title) {
    const slug = title.normalize('NFKD').toLocaleLowerCase('fr').replace(/\p{M}/gu, '')
      .replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/gu, '');
    const name = [...slug].slice(0, 54).join('').replace(/-+$/u, '');
    const safe = /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(name) ? 'agenda-' + name : name;
    return (safe || 'evenement') + '.ics';
  }
  function newUID(source = globalThis.crypto) {
    if (!source) throw new Error('Ce navigateur ne peut pas générer l’identifiant du fichier.');
    if (typeof source.randomUUID === 'function') return source.randomUUID();
    if (typeof source.getRandomValues !== 'function') throw new Error('Ce navigateur ne peut pas générer l’identifiant du fichier.');
    const data = source.getRandomValues(new Uint8Array(16));
    data[6] = (data[6] & 0x0f) | 0x40;
    data[8] = (data[8] & 0x3f) | 0x80;
    const h = [...data].map(n => n.toString(16).padStart(2, '0')).join('');
    return h.slice(0,8) + '-' + h.slice(8,12) + '-' + h.slice(12,16) + '-' + h.slice(16,20) + '-' + h.slice(20);
  }
  function serialize(fields, options = {}) {
    const test = validate(fields);
    if (!test.ok) return test;
    const now = options.now ?? new Date();
    const uid = options.uid ?? newUID();
    const base = now.toISOString();
    if (!/^\d{4}-/u.test(base) || typeof uid !== 'string' || !/^[a-zA-Z0-9_-]{16,80}$/u.test(uid)) {
      throw new Error('Le fichier n’a pas pu être identifié.');
    }
    const dtstamp = base.replace(/[-:]/gu, '').replace(/\.\d{3}Z$/u, 'Z');
    const {title, notes, place} = test.values;
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Atlas Idea//Petit editeur ICS A026//FR', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
      'UID:' + uid, 'DTSTAMP:' + dtstamp, 'DTSTART:' + test.start, 'DTEND:' + test.end, 'SUMMARY:' + escapeText(title)];
    if (place) lines.push('LOCATION:' + escapeText(place));
    if (notes) lines.push('DESCRIPTION:' + escapeText(notes));
    lines.push('END:VEVENT', 'END:VCALENDAR');
    return {...test, filename: filename(title), content: lines.map(foldLine).join('\r\n') + '\r\n'};
  }
  return Object.freeze({parseDate, parseTime, prettyCivil, localDateValue, cleanText, escapeText, foldLine, validate, serialize, filename, newUID});
});
