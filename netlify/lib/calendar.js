const { createHash } = require("node:crypto");

function unfoldICS(text) {
  return text.replace(/\r?\n[ \t]/g, "");
}

function unescapeICS(value) {
  return String(value || "")
    .replace(/\\n/g, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function extractICSDateInfo(rawValue) {
  const value = String(rawValue || "").trim();
  const m = value.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2}))?(Z)?$/);

  if (!m) return null;

  const [, y, mo, d, h = "00", mi = "00", s = "00", z] = m;

  return {
    year: +y,
    month: +mo,
    day: +d,
    hour: +h,
    minute: +mi,
    second: +s,
    isUTC: !!z
  };
}

function getOffsetMinutesForTimeZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
    hour: "2-digit",
    minute: "2-digit"
  }).formatToParts(date);

  const tzName = parts.find((p) => p.type === "timeZoneName")?.value || "GMT+0";
  const match = tzName.match(/^GMT([+-])(\d{1,2})(?::?(\d{2}))?$/);

  if (!match) return 0;

  const sign = match[1] === "-" ? -1 : 1;
  const hours = parseInt(match[2], 10);
  const minutes = parseInt(match[3] || "0", 10);

  return sign * (hours * 60 + minutes);
}

function floatingTimeInZoneToUtcISOString(parts, timeZone = "America/New_York") {
  if (!parts) return null;

  if (parts.isUTC) {
    return new Date(
      Date.UTC(
        parts.year,
        parts.month - 1,
        parts.day,
        parts.hour,
        parts.minute,
        parts.second
      )
    ).toISOString();
  }

  const wallClockMs = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second
  );

  let offsetMinutes = getOffsetMinutesForTimeZone(new Date(wallClockMs), timeZone);
  let realUtcMs = wallClockMs - offsetMinutes * 60 * 1000;

  for (let i = 0; i < 3; i++) {
    const actualOffsetMinutes = getOffsetMinutesForTimeZone(new Date(realUtcMs), timeZone);
    if (actualOffsetMinutes === offsetMinutes) break;

    offsetMinutes = actualOffsetMinutes;
    realUtcMs = wallClockMs - offsetMinutes * 60 * 1000;
  }

  return new Date(realUtcMs).toISOString();
}

function parseEventsFromICS(rawText) {
  const unfolded = unfoldICS(rawText);
  const lines = unfolded.split(/\r?\n/);

  const events = [];
  let current = null;

  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      current = {};
      continue;
    }

    if (line === "END:VEVENT") {
      if (current) events.push(current);
      current = null;
      continue;
    }

    if (!current) continue;

    const colonIndex = line.indexOf(":");
    if (colonIndex === -1) continue;

    const left = line.slice(0, colonIndex);
    const value = line.slice(colonIndex + 1);

    const [propName, ...paramParts] = left.split(";");
    const params = {};

    for (const part of paramParts) {
      const eqIndex = part.indexOf("=");
      if (eqIndex !== -1) {
        const key = part.slice(0, eqIndex).toUpperCase();
        const val = part.slice(eqIndex + 1);
        params[key] = val;
      }
    }

    const field = propName.toUpperCase();
    if (["UID", "CLASS", "STATUS", "RECURRENCE-ID"].includes(field)) current[field] = unescapeICS(value);
    if (field === "CATEGORIES") (current.categories ||= []).push(...unescapeICS(value).split(","));
    if (field === "SUMMARY") current.summary = unescapeICS(value);
    if (field === "LOCATION") current.location = unescapeICS(value);
    if (field === "DESCRIPTION") current.description = unescapeICS(value);

    if (field === "DTSTART") {
      current.dtstart = value.trim();
      current.dtstartParams = params;
    }

    if (field === "DTEND") {
      current.dtend = value.trim();
      current.dtendParams = params;
    }
  }

  return events;
}

function formatEventDateText(isoString, timeZone = "America/New_York") {
  const d = new Date(isoString);
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone
  });
}

function formatEventTimeText(isoString, timeZone = "America/New_York") {
  const d = new Date(isoString);
  return d.toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone
  });
}

const privateLabel = /\b(?:private|confidential|assisted[\s-]+living|non[\s-]?public|residents?[\s-]+only|members?[\s-]+only|invitation[\s-]+only|invite[\s-]+only|closed to (?:the )?public|not open to (?:the )?public|staff[\s-]+only|wedding|rehearsal)\b/i;
const knownPrivateVenue = /\b(?:terraces at bonita springs|aviata at santa barbara)\b/i;
const publicType = /^(?:club gig|concert|public(?: gig| event| performance)?)$/i;

function classify(event) {
  const summary = event.summary || "";
  const description = event.description || "";
  const suffix = summary.match(/:\s*([^:()]+?)(?:\s*\([^()]*\))?\s*$/)?.[1];
  const gigType = description.match(/(?:^|\n)\s*Gig type:\s*([^\n]+)/i)?.[1];
  const labels = [gigType, suffix, ...(event.categories || [])].filter(Boolean).map(s => s.trim());
  if (privateLabel.test([event.CLASS, ...labels, summary, event.location, description].join("\n"))) {
    return ["private", "Marked private or restricted in the calendar"];
  }
  if (knownPrivateVenue.test(summary + "\n" + event.location)) return ["private", "Known private engagement"];
  if (event.STATUS && event.STATUS.toUpperCase() !== "CONFIRMED") return ["review", "Booking status needs review"];
  if (labels.some(type => !publicType.test(type))) return ["review", "Uncertain gig classification"];
  if (labels.some(type => publicType.test(type)) || /^PUBLIC$/i.test(event.CLASS || "")) {
    return ["public", "Public performance classification"];
  }
  return ["review", "No public performance classification"];
}

// Only the first line of the designated display fields can leave the parser.
// Drop suspect fields wholesale instead of attempting to clean a booking URL.
function displayField(value) {
  const firstLine = String(value || "").split(/[\n\r]/)[0].trim();
  if (/[<>]|(?:https?:|www\.|wheresthegig\.com|\bcred(?:ential)?\s*=|personnel:|\S+@\S+|(?:\d[(). -]*){10})/i.test(firstLine)) return "";
  return firstLine;
}

function candidates(rawText, now) {
  return parseEventsFromICS(rawText).flatMap(event => {
    if (/^CANCELLED$/i.test(event.STATUS || "")) return [];
    const startParts = extractICSDateInfo(event.dtstart);
    if (!startParts) return [];
    const zone = event.dtstartParams?.TZID || "America/New_York";
    const start = floatingTimeInZoneToUtcISOString(startParts, zone);
    const endParts = extractICSDateInfo(event.dtend);
    const end = endParts ? floatingTimeInZoneToUtcISOString(endParts, event.dtendParams?.TZID || zone) : null;
    if (Date.parse(end || start) < now.getTime()) return [];
    const title = displayField((event.summary || "").replace(/\s*:\s*.*$/, "").replace(/\s*\(Confirmed\)$/i, "")) || "Live Music";
    const [classification, reason] = classify(event);
    const roster = (event.description || "").split(/(?:^|\n)Personnel:\s*\n/i)[1] || "";
    const companion = /(?:^|\n)\s*Marvilla Marzan(?:\s*[;\n]|$)/i.test(roster) ||
      /\bwith\s+Marvilla(?: Marzan)?\b/i.test(event.summary || "");
    const key = [event.UID || title + "|" + event.location, event["RECURRENCE-ID"] || start];
    return [{
      id: createHash("sha256").update(JSON.stringify(key)).digest("hex"),
      title, location: displayField(event.location), start, end,
      companionNote: companion ? "With Marvilla Marzan" : null,
      dateText: formatEventDateText(start, zone), timeText: formatEventTimeText(start, zone),
      classification, reason, included: classification === "public"
    }];
  }).sort((a, b) => a.start.localeCompare(b.start));
}

async function loadCalendar({ now = new Date() } = {}) {
  const url = process.env.WTG_ICAL_URL;
  if (!url || new URL(url).protocol !== "https:") throw new Error("Calendar unavailable");
  const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error("Calendar unavailable");
  const text = await response.text();
  if (!/^BEGIN:VCALENDAR\s*$/m.test(text)) throw new Error("Invalid calendar");
  return candidates(text, now);
}

module.exports = { loadCalendar, candidates };
