import assert from "node:assert/strict";
import test from "node:test";
import { quickLink, readAccount, banks } from "../lib/recipient";
import { DEFAULTS, settingsError } from "../constants/settings.constant";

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
  assert.equal(settingsError({ min: 10000, max: 500000, limit: 1 }), "");
  assert.ok(settingsError({ ...DEFAULTS, min: 15500 }));
  assert.ok(settingsError({ ...DEFAULTS, limit: 0 }));
});
