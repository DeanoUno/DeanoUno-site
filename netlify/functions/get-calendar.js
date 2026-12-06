const { loadCalendar } = require("../lib/calendar");

exports.handler = async function () {
  const headers = { "Content-Type": "application/json", "Cache-Control": "no-store" };
  try {
    const now = new Date();
    const events = (await loadCalendar({ now }))
      .filter(event => event.included && Date.parse(event.start) >= now.getTime())
      .map(({ title, location, companionNote, start, end, dateText, timeText }) => ({
        title, location, companionNote, start, end, dateText, timeText
      }));
    return {
      statusCode: 200, headers: { ...headers, "Cache-Control": "public, max-age=300" },
      body: JSON.stringify({ events })
    };
  } catch {
    return { statusCode: 502, headers, body: JSON.stringify({ error: "Calendar temporarily unavailable." }) };
  }
};
