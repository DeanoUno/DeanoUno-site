const test = require("node:test");
const assert = require("node:assert/strict");
const { candidates, loadCalendar } = require("../netlify/lib/calendar");
const { handler: publicCalendar } = require("../netlify/functions/get-calendar");
const { handler: legacyEmail } = require("../netlify/functions/weekly-email");

function booking(title = "Open Stage", type = "Club Gig", extra = []) {
  return [
    "BEGIN:VEVENT", "UID:" + title, "DTSTART;TZID=America/New_York:20990701T180000",
    "DTEND;TZID=America/New_York:20990701T190000", "STATUS:CONFIRMED", "SUMMARY:" + title,
    "LOCATION:12 Main Street, Fort Myers, FL", "DESCRIPTION:Gig type: " + type +
      "\\nFull Details: https://example.invalid/?credential=synthetic\\nPersonnel:\\n----\\nMarvilla Marzan; Vocalist; secret-roster-contact",
    ...extra, "END:VEVENT"
  ].join("\r\n");
}
const archiveDate = new Date("2099-07-01T22:30:00Z");

test("booking classification uses the original feed fields and explicit restrictions take precedence", () => {
  for (const [title, type, extra, classification] of [
    ["Plain venue", "Assisted Living Gig", [], "private"],
    ["Plain venue", "Private Gig", [], "private"],
    ["Plain venue", "Concert", ["CLASS:CONFIDENTIAL"], "private"],
    ["Plain venue", "Club Gig", ["CATEGORIES:Residents Only"], "private"],
    ["The Terraces at Bonita Springs", "Club Gig", [], "private"],
    ["Aviata at Santa Barbara", "Other", [], "private"],
    ["Plain venue", "Corporate Gig", [], "review"],
    ["Plain venue", "Other", [], "review"],
    ["Plain venue", "", [], "review"],
    ["Plain venue: Club Gig (Confirmed)", "Club Gig", [], "public"]
  ]) {
    const [event] = candidates(booking(title, type, extra), archiveDate);
    assert.equal(event.classification, classification);
    assert.equal(event.included, classification === "public");
    assert.equal(event.start, "2099-07-01T22:00:00.000Z");
    assert.equal(event.companionNote, "With Marvilla Marzan");
  }
  assert.deepEqual(candidates(booking(), new Date("2099-07-02Z")), []);
});

test("calendar retrieval and both public endpoints omit booking details, private shows and review candidates", async t => {
  const original = process.env.WTG_ICAL_URL;
  process.env.WTG_ICAL_URL = "https://example.invalid/calendar";
  t.after(() => original === undefined ? delete process.env.WTG_ICAL_URL : process.env.WTG_ICAL_URL = original);
  const feed = ["BEGIN:VCALENDAR", booking(), booking("Confidential event", "Private Party"),
    booking("Review candidate", "Other"), "END:VCALENDAR"].join("\r\n");
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(url, process.env.WTG_ICAL_URL);
    return new Response(feed);
  });
  assert.equal((await loadCalendar()).length, 3);
  for (const result of [await publicCalendar(), await legacyEmail({ queryStringParameters: { format: "json", days: 100000 } })]) {
    assert.equal(result.statusCode, 200);
    assert.equal(JSON.parse(result.body).events.length, 1);
    assert.match(result.body, /Open Stage/);
    assert.doesNotMatch(result.body, /secret-roster|credential|example.invalid|Confidential event|Review candidate/);
  }
});

test("calendar retrieval errors omit upstream details", async t => {
  const original = process.env.WTG_ICAL_URL;
  process.env.WTG_ICAL_URL = "invalid configuration detail";
  t.after(() => original === undefined ? delete process.env.WTG_ICAL_URL : process.env.WTG_ICAL_URL = original);
  const result = await publicCalendar();
  assert.equal(result.statusCode, 502);
  assert.doesNotMatch(result.body, /configuration detail/);
});
