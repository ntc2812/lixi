import assert from "node:assert/strict";
import test from "node:test";
import { onRequestGet, onRequestPost } from "../functions/api/admin";
import type { Env } from "../lib/storage";

const url = "https://example.test/api/admin";

function login(secret: string, key = secret) {
  const request = new Request(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key }),
  });
  return onRequestPost({ request, env: { ROOM_ADMIN_KEY: secret } as Env });
}

test("admin login and session accept the 8 and 256 character limits", async () => {
  for (const length of [8, 256]) {
    const secret = "x".repeat(length);
    const response = await login(secret);
    assert.equal(response.status, 200);
    const cookie = response.headers.get("set-cookie")?.split(";")[0];
    assert.ok(cookie);
    const request = new Request(url, { headers: { cookie } });
    const session = await onRequestGet({ request, env: { ROOM_ADMIN_KEY: secret } as Env });
    assert.deepEqual(await session.json(), { owner: true });
  }
});

test("invalid admin key lengths and wrong passwords do not issue a session", async () => {
  for (const length of [7, 257]) {
    const response = await login("x".repeat(length));
    assert.equal(response.status, 503);
    assert.equal(response.headers.has("set-cookie"), false);
  }
  const wrong = await login("x".repeat(8), "y".repeat(8));
  assert.equal(wrong.status, 401);
  assert.equal(wrong.headers.has("set-cookie"), false);
});
