import assert from "node:assert/strict";
import test from "node:test";
import { quickLink, readAccount, banks } from "../lib/recipient";
import { DEFAULTS, MAX_VND, prizeSteps, settingsError } from "../constants/settings.constant";

test("local bank data and VietQR Quick Link", () => {
  assert.ok(banks.every((b) => /^\d{6}$/.test(b.bin)));
  const account = readAccount("VCB;00112233");
  assert.ok(account);
  const qr = new URL(quickLink(account, 42000));
  assert.equal(qr.origin, "https://img.vietqr.io");
  assert.equal(qr.pathname, "/image/970436-00112233-qr_only.svg");
  assert.equal(qr.searchParams.get("amount"), "42000");
  assert.equal(qr.searchParams.get("addInfo"), "CHUC MUNG NAM MOI 2027");
  assert.equal(readAccount("VCB;a-b"), null);
  assert.equal(readAccount("bad;0001"), null);
});
test("settings in VND", () => {
  assert.equal(settingsError(DEFAULTS), "");
  assert.equal(settingsError({ min: 1, max: MAX_VND, step: 1, limit: 10000 }), "");
  assert.equal(settingsError({ ...DEFAULTS, min: 15500, step: 500 }), "");
  assert.ok(settingsError({ ...DEFAULTS, min: 15500, step: 1000 }));
  assert.ok(settingsError({ ...DEFAULTS, min: 0 }));
  assert.ok(settingsError({ ...DEFAULTS, max: MAX_VND + 1 }));
  assert.ok(settingsError({ ...DEFAULTS, step: 0 }));
  assert.ok(settingsError({ ...DEFAULTS, limit: 0 }));
});

test("money increment and interval count describe the same inclusive range", () => {
  const expected = { step: 5000, count: 8 };
  assert.deepEqual(prizeSteps({ ...DEFAULTS, step: 5000 }, null), expected);
  assert.deepEqual(prizeSteps(DEFAULTS, 8), expected);
  assert.deepEqual(prizeSteps({ ...DEFAULTS, max: 90000 }, 8), { step: 10000, count: 8 });
  assert.equal(prizeSteps(DEFAULTS, 3).step, 0);
  assert.equal(prizeSteps(DEFAULTS, 0).step, 0);
  assert.deepEqual(prizeSteps({ ...DEFAULTS, min: DEFAULTS.max }, 0), { step: 1, count: 0 });
});
