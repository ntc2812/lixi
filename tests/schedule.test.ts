import assert from "node:assert/strict";
import test from "node:test";
import {
  countdown,
  displayTime,
  fromVietnamInput,
  roomPhase,
  scheduleError,
  toVietnamInput,
} from "../lib/schedule";

test("calendar uses Vietnam time for every device timezone", () => {
  const viet = "2027-02-06T00:00";
  const instant = Date.UTC(2027, 1, 5, 17) / 1000;
  assert.equal(fromVietnamInput(viet), instant);
  assert.equal(toVietnamInput(instant), viet);
  assert.equal(displayTime(instant), "00:00 · 06/02/2027");
  assert.equal(countdown(90061), "1 ngày 01:01:01");
  assert.equal(fromVietnamInput(""), null);
  assert.equal(toVietnamInput(null), "");
});

test("opening is inclusive and closing is exclusive", () => {
  const room = { opensAt: 100, closesAt: 200, remaining: 1 };
  assert.equal(roomPhase(room, 99), "waiting");
  assert.equal(roomPhase(room, 100), "open");
  assert.equal(roomPhase(room, 199), "open");
  assert.equal(roomPhase(room, 200), "closed");
  assert.equal(roomPhase({ ...room, remaining: 0 }, 150), "full");
  assert.ok(scheduleError(room, 120));
  assert.equal(scheduleError(room, 120, true), "");
});
