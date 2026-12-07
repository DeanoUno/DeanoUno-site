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

test("confirmed performances are included regardless of contract type or venue", () => {
  for (const [title, type] of [
    ["Bellini's: Other (Confirmed)", "Other"], ["DiamondHead", "Other"],
    ["The Terraces at Bonita Springs", "Assisted Living Gig"],
    ["Country Club", "Private Gig"], ["Open Stage", ""]
  ]) {
    const [event] = candidates(booking(title, type, ["CATEGORIES:Members Only"]), archiveDate);
    assert.equal(event.included, true);
    assert.equal(event.start, "2099-07-01T22:00:00.000Z");
    assert.equal(event.companionNote, "With Marvilla Marzan");
  }
});

test("excluded bookings never become newsletter selection candidates", () => {
  for (const raw of [
    booking("Band rehearsal"), booking("Date hold","Blackout"), booking("Open Stage","Other",["CATEGORIES:Rehearsal"]),
    booking("Open Stage","Other",["CLASS:PRIVATE"]), booking("Open Stage","Other",["CLASS:CONFIDENTIAL"]),
    booking().replace("STATUS:CONFIRMED","STATUS:CANCELLED"), booking().replace("STATUS:CONFIRMED","STATUS:TENTATIVE"),
    booking().replace("STATUS:CONFIRMED","")
  ]) assert.deepEqual(candidates(raw,archiveDate),[]);
  assert.deepEqual(candidates(booking(), new Date("2099-07-02Z")), []);
});

test("calendar retrieval and both public endpoints omit booking details, explicitly confidential shows", async t => {
  const original = process.env.WTG_ICAL_URL;
  process.env.WTG_ICAL_URL = "https://example.invalid/calendar";
  t.after(() => original === undefined ? delete process.env.WTG_ICAL_URL : process.env.WTG_ICAL_URL = original);
  const feed = ["BEGIN:VCALENDAR", booking(), booking("Confidential event", "Other", ["CLASS:CONFIDENTIAL"]),
    booking("DiamondHead", "Other"), "END:VCALENDAR"].join("\r\n");
  t.mock.method(globalThis, "fetch", async url => {
    assert.equal(url, process.env.WTG_ICAL_URL);
    return new Response(feed);
  });
  assert.equal((await loadCalendar()).length, 2);
  for (const result of [await publicCalendar(), await legacyEmail({ queryStringParameters: { format: "json", days: 100000 } })]) {
    assert.equal(result.statusCode, 200);
    assert.equal(JSON.parse(result.body).events.length, 2);
    assert.match(result.body, /Open Stage/);
    assert.match(result.body, /DiamondHead/);
    assert.doesNotMatch(result.body, /secret-roster|credential|example.invalid|Confidential event/);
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
