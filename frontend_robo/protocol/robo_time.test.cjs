const {test} = require("node:test");
const assert = require("node:assert/strict");
const {roboLocalTime} = require("./robo_time.js");

test("ローカル日時は UTC のミリ秒と東を正にした分数で送る", () => {
  const unixMs = Date.parse("2026-12-25T18:15:00+09:00");
  for (const offsetMinutes of [540, 345, 0, -210, -720, 840]) {
    const clock = {getTime: () => unixMs, getTimezoneOffset: () => -offsetMinutes};
    const payload = JSON.parse(JSON.stringify(roboLocalTime(clock)));
    assert.deepEqual(payload, {unixMs: 1798190100000, offsetMinutes});
  }
});
