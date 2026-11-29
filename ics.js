// Minimal iCalendar (.ics) reader for Google, iCloud and Outlook feeds.
// parseIcs(text) -> list of VEVENTs; expandIcs(events, fromKey, toKey) -> occurrences in local time.
// Plain JavaScript with no imports so the same code also runs inside the Supabase function.

const WINDOWS_TZ = {
  "Eastern Standard Time": "America/New_York", "US Eastern Standard Time": "America/Indianapolis",
  "Central Standard Time": "America/Chicago", "Mountain Standard Time": "America/Denver",
  "US Mountain Standard Time": "America/Phoenix", "Pacific Standard Time": "America/Los_Angeles",
  "Alaskan Standard Time": "America/Anchorage", "Hawaiian Standard Time": "Pacific/Honolulu",
  "Atlantic Standard Time": "America/Halifax", "SA Pacific Standard Time": "America/Bogota",
  "Greenwich Standard Time": "Atlantic/Reykjavik", "GMT Standard Time": "Europe/London",
  "W. Europe Standard Time": "Europe/Berlin", "Romance Standard Time": "Europe/Paris",
  "Central Europe Standard Time": "Europe/Budapest", "E. Europe Standard Time": "Europe/Chisinau",
  "UTC": "UTC", "Coordinated Universal Time": "UTC", "India Standard Time": "Asia/Kolkata",
  "China Standard Time": "Asia/Shanghai", "Tokyo Standard Time": "Asia/Tokyo",
  "AUS Eastern Standard Time": "Australia/Sydney", "Haiti Standard Time": "America/Port-au-Prince"
};

function unfold(text) {
  return String(text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

function unescapeText(v) {
  return String(v || "").replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
}

function parseLine(line) {
  const colon = line.indexOf(":");
  if (colon < 0) return null;
  const head = line.slice(0, colon);
  const value = line.slice(colon + 1);
  const parts = head.split(";");
  const name = parts.shift().toUpperCase();
  const params = {};
  parts.forEach(p => { const i = p.indexOf("="); if (i > 0) params[p.slice(0, i).toUpperCase()] = p.slice(i + 1).replace(/^"|"$/g, ""); });
  return { name, params, value };
}

function zoneName(tzid) {
  if (!tzid) return "";
  const clean = tzid.replace(/^\/+/, "").replace(/^.*\/(?=[A-Z][a-z]+\/[A-Za-z_]+$)/, "");
  if (WINDOWS_TZ[tzid]) return WINDOWS_TZ[tzid];
  try { new Intl.DateTimeFormat("en-US", { timeZone: clean }); return clean; } catch (_) { return ""; }
}

// Offset (ms) of a time zone at a UTC instant.
function tzOffset(zone, utcMs) {
  const f = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" });
  const p = {}; f.formatToParts(new Date(utcMs)).forEach(x => { p[x.type] = x.value; });
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return asUtc - utcMs;
}

// Wall-clock time in a zone -> UTC ms.
function zonedToUtc(y, mo, d, h, mi, s, zone) {
  const guess = Date.UTC(y, mo - 1, d, h, mi, s);
  let utc = guess - tzOffset(zone, guess);
  const off2 = tzOffset(zone, utc);
  utc = guess - off2;
  return utc;
}

// Returns { allDay, ms (UTC instant for timed), y,m,d (for all-day), floating }
function parseDate(value, params) {
  const v = String(value || "").trim();
  const m = v.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/);
  if (!m) return null;
  const [, Y, M, D, h, mi, s, z] = m;
  if (params?.VALUE === "DATE" || h === undefined) return { allDay: true, y: +Y, m: +M, d: +D };
  if (z) return { allDay: false, ms: Date.UTC(+Y, +M - 1, +D, +h, +mi, +(s || 0)) };
  const zone = zoneName(params?.TZID);
  if (zone) return { allDay: false, ms: zonedToUtc(+Y, +M, +D, +h, +mi, +(s || 0), zone), zone };
  return { allDay: false, ms: new Date(+Y, +M - 1, +D, +h, +mi, +(s || 0)).getTime(), floating: true };
}

export function parseIcs(text) {
  const lines = unfold(text);
  const events = [];
  let cur = null;
  let depth = 0;
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line) continue;
    if (line === "BEGIN:VEVENT") { cur = { exdates: [] }; depth = 0; continue; }
    if (!cur) continue;
    if (line.startsWith("BEGIN:")) { depth++; continue; }
    if (line.startsWith("END:") && line !== "END:VEVENT") { depth = Math.max(0, depth - 1); continue; }
    if (line === "END:VEVENT") { if (cur.start) events.push(cur); cur = null; continue; }
    if (depth > 0) continue; // inside VALARM etc.
    const p = parseLine(line);
    if (!p) continue;
    switch (p.name) {
      case "UID": cur.uid = p.value; break;
      case "SUMMARY": cur.title = unescapeText(p.value); break;
      case "LOCATION": cur.location = unescapeText(p.value); break;
      case "STATUS": cur.status = p.value.toUpperCase(); break;
      case "DTSTART": cur.start = parseDate(p.value, p.params); break;
      case "DTEND": cur.end = parseDate(p.value, p.params); break;
      case "DURATION": cur.duration = p.value; break;
      case "RRULE": cur.rrule = Object.fromEntries(p.value.split(";").map(kv => kv.split("=")).filter(x => x.length === 2).map(([k, v]) => [k.toUpperCase(), v])); break;
      case "EXDATE": p.value.split(",").forEach(v => { const d = parseDate(v, p.params); if (d) cur.exdates.push(d); }); break;
      case "RECURRENCE-ID": cur.recurrenceId = parseDate(p.value, p.params); break;
      case "TRANSP": cur.transp = p.value; break;
    }
  }
  return events;
}

const pad = n => String(n).padStart(2, "0");
const keyOfLocal = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const DAY_CODES = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];

function durationMs(text) {
  const m = String(text || "").match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/);
  if (!m) return 0;
  return ((+m[2] || 0) * 7 * 864e5) + ((+m[3] || 0) * 864e5) + ((+m[4] || 0) * 36e5) + ((+m[5] || 0) * 6e4) + ((+m[6] || 0) * 1e3);
}

// Identity for matching EXDATE / RECURRENCE-ID against an occurrence.
function occId(start) {
  if (start.allDay) return `${start.y}-${pad(start.m)}-${pad(start.d)}`;
  return String(Math.round(start.ms / 60000));
}

// Generate candidate start points (as "starts" in the event's own frame) for a recurring event.
function* recurrenceStarts(ev, limitMs) {
  const r = ev.rrule;
  const freq = (r.FREQ || "").toUpperCase();
  const interval = Math.max(1, parseInt(r.INTERVAL || "1", 10));
  const count = r.COUNT ? parseInt(r.COUNT, 10) : Infinity;
  const until = r.UNTIL ? parseDate(r.UNTIL, r.UNTIL.length === 8 ? { VALUE: "DATE" } : {}) : null;
  const untilMs = until ? (until.allDay ? new Date(until.y, until.m - 1, until.d, 23, 59).getTime() : until.ms) : Infinity;
  const byDay = r.BYDAY ? r.BYDAY.split(",").map(s => s.trim().toUpperCase()) : null;
  const byMonthDay = r.BYMONTHDAY ? r.BYMONTHDAY.split(",").map(Number) : null;
  const s = ev.start;
  // Work in the event's wall clock: base date parts.
  const zone = s.zone;
  let baseParts;
  if (s.allDay) baseParts = { y: s.y, m: s.m, d: s.d, h: 0, mi: 0, sec: 0 };
  else if (zone) {
    const off = tzOffset(zone, s.ms); const w = new Date(s.ms + off);
    baseParts = { y: w.getUTCFullYear(), m: w.getUTCMonth() + 1, d: w.getUTCDate(), h: w.getUTCHours(), mi: w.getUTCMinutes(), sec: w.getUTCSeconds() };
  } else { const w = new Date(s.ms); baseParts = { y: w.getFullYear(), m: w.getMonth() + 1, d: w.getDate(), h: w.getHours(), mi: w.getMinutes(), sec: w.getSeconds() }; }
  const make = (y, m, d) => {
    if (s.allDay) { const t = new Date(y, m - 1, d, 12); return { allDay: true, y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate() }; }
    if (zone) return { allDay: false, ms: zonedToUtc(y, m, d, baseParts.h, baseParts.mi, baseParts.sec, zone), zone };
    return { allDay: false, ms: new Date(y, m - 1, d, baseParts.h, baseParts.mi, baseParts.sec).getTime() };
  };
  const msOf = st => st.allDay ? new Date(st.y, st.m - 1, st.d, 12).getTime() : st.ms;
  const startMs = msOf(s);
  let produced = 0;
  const emit = function* (st) {
    const t = msOf(st);
    if (t < startMs - 1000) return false;
    if (t > untilMs || produced >= count) return "stop";
    produced++;
    yield st;
    return t > limitMs ? "stop" : false;
  };
  let guard = 0;
  if (freq === "DAILY") {
    for (let i = 0; guard++ < 5000; i += interval) {
      const t = new Date(Date.UTC(baseParts.y, baseParts.m - 1, baseParts.d + i));
      const st = make(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
      if (byDay && !byDay.some(c => c.slice(-2) === DAY_CODES[t.getUTCDay()])) { if (msOf(st) > limitMs) return; continue; }
      const res = yield* emit(st); if (res === "stop") return;
    }
  } else if (freq === "WEEKLY") {
    const days = byDay ? byDay.map(c => DAY_CODES.indexOf(c.slice(-2))).filter(x => x >= 0) : [new Date(Date.UTC(baseParts.y, baseParts.m - 1, baseParts.d)).getUTCDay()];
    const wkst = DAY_CODES.indexOf((r.WKST || "MO").toUpperCase());
    const base = new Date(Date.UTC(baseParts.y, baseParts.m - 1, baseParts.d));
    const back = (base.getUTCDay() - wkst + 7) % 7;
    const weekStart = new Date(base.getTime() - back * 864e5);
    const order = [...days].sort((a, b) => ((a - wkst + 7) % 7) - ((b - wkst + 7) % 7));
    for (let w = 0; guard++ < 3000; w += interval) {
      for (const dow of order) {
        const t = new Date(weekStart.getTime() + (w * 7 + ((dow - wkst + 7) % 7)) * 864e5);
        const st = make(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
        const res = yield* emit(st); if (res === "stop") return;
      }
    }
  } else if (freq === "MONTHLY") {
    for (let i = 0; guard++ < 1200; i += interval) {
      const y = baseParts.y + Math.floor((baseParts.m - 1 + i) / 12);
      const m = ((baseParts.m - 1 + i) % 12) + 1;
      const dim = new Date(Date.UTC(y, m, 0)).getUTCDate();
      let dates = [];
      if (byDay) {
        byDay.forEach(code => {
          const mm = code.match(/^([+-]?\d+)?([A-Z]{2})$/); if (!mm) return;
          const dow = DAY_CODES.indexOf(mm[2]); const nth = mm[1] ? parseInt(mm[1], 10) : 0;
          const all = []; for (let d = 1; d <= dim; d++) if (new Date(Date.UTC(y, m - 1, d)).getUTCDay() === dow) all.push(d);
          if (!nth) dates.push(...all); else { const pick = nth > 0 ? all[nth - 1] : all[all.length + nth]; if (pick) dates.push(pick); }
        });
      } else if (byMonthDay) dates = byMonthDay.map(d => d < 0 ? dim + d + 1 : d).filter(d => d >= 1 && d <= dim);
      else if (baseParts.d <= dim) dates = [baseParts.d];
      dates = [...new Set(dates)].sort((a, b) => a - b);
      let past = false;
      for (const d of dates) { const st = make(y, m, d); const res = yield* emit(st); if (res === "stop") return; }
      if (new Date(y, m - 1, 1).getTime() > limitMs) past = true;
      if (past) return;
    }
  } else if (freq === "YEARLY") {
    for (let i = 0; guard++ < 200; i += interval) {
      const y = baseParts.y + i;
      const dim = new Date(Date.UTC(y, baseParts.m, 0)).getUTCDate();
      if (baseParts.d > dim) continue;
      const st = make(y, baseParts.m, baseParts.d);
      const res = yield* emit(st); if (res === "stop") return;
    }
  } else {
    yield s;
  }
}

// Expand events into occurrences between two local date keys (inclusive).
// Each occurrence: { uid, title, location, date, time ("HH:MM" or ""), endTime, allDay, startMs, endMs }
export function expandIcs(events, fromKey, toKey) {
  const from = new Date(`${fromKey}T00:00:00`).getTime();
  const to = new Date(`${toKey}T23:59:59`).getTime();
  const overrides = new Map();
  events.filter(ev => ev.recurrenceId && ev.uid).forEach(ev => overrides.set(`${ev.uid}|${occId(ev.recurrenceId)}`, ev));
  const out = [];
  const push = (ev, st) => {
    if (ev.status === "CANCELLED") return;
    let startMs, endMs;
    if (st.allDay) {
      startMs = new Date(st.y, st.m - 1, st.d).getTime();
      let days = 1;
      if (ev.end && ev.end.allDay && ev.start.allDay) days = Math.max(1, Math.round((Date.UTC(ev.end.y, ev.end.m - 1, ev.end.d) - Date.UTC(ev.start.y, ev.start.m - 1, ev.start.d)) / 864e5));
      endMs = startMs + days * 864e5 - 1;
    } else {
      startMs = st.ms;
      const len = ev.end && !ev.end.allDay ? ev.end.ms - ev.start.ms : ev.duration ? durationMs(ev.duration) : 0;
      endMs = startMs + Math.max(0, len);
    }
    if (endMs < from || startMs > to) return;
    const sd = new Date(startMs);
    const base = { uid: ev.uid || "", title: ev.title || "(No title)", location: ev.location || "", allDay: Boolean(st.allDay), startMs, endMs };
    if (st.allDay) {
      // Multi-day all-day events appear on each day.
      for (let t = startMs; t <= endMs && t <= to; t += 864e5) {
        const d = new Date(t); d.setHours(12);
        if (t + 864e5 - 1 < from) continue;
        out.push({ ...base, date: keyOfLocal(d), time: "", endTime: "" });
      }
    } else {
      const ed = new Date(endMs);
      out.push({ ...base, date: keyOfLocal(sd), time: `${pad(sd.getHours())}:${pad(sd.getMinutes())}`, endTime: endMs > startMs ? `${pad(ed.getHours())}:${pad(ed.getMinutes())}` : "" });
    }
  };
  for (const ev of events) {
    if (ev.recurrenceId) continue;
    if (!ev.rrule) { push(ev, ev.start); continue; }
    const ex = new Set(ev.exdates.map(occId));
    for (const st of recurrenceStarts(ev, to)) {
      const id = occId(st);
      if (ex.has(id)) continue;
      const ov = overrides.get(`${ev.uid}|${id}`);
      if (ov) { push(ov, ov.start); overrides.delete(`${ev.uid}|${id}`); continue; }
      push(ev, st);
    }
  }
  // Overrides whose original instance fell outside the generated range (moved into range).
  overrides.forEach(ov => push(ov, ov.start));
  const seen = new Set();
  return out.filter(o => { const k = `${o.uid}|${o.date}|${o.time}|${o.title}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
}
