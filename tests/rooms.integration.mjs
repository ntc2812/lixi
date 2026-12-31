// Run against a local Pages emulator with npm run test:rooms.
import assert from "node:assert/strict";
import test, { before } from "node:test";
import { readFileSync } from "node:fs";
const api = "http://127.0.0.1:" + (process.env.TEST_PORT || 8788) + "/api/";
let session = "";
before(async () => {
  const key = readFileSync(".dev.vars", "utf8")
    .match(/^ROOM_ADMIN_KEY=(.+)$/m)[1]
    .trim();
  const login = await fetch(api + "admin", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key }),
  });
  assert.equal(login.status, 200);
  session = login.headers.get("set-cookie").split(";")[0];
});

async function post(path, body, cookie = "") {
  const res = await fetch(api + path, {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()) };
}
const create = (amount, limit) => post("room", { amount, limit }, session);
test("only the signed-in owner may create rooms", async () => {
  assert.equal((await post("room", { amount: [10, 50], limit: 5 })).status, 401);
  assert.equal(
    (await post("room", { amount: [10, 50], limit: 5 }, "lixi_admin=9999999999." + "0".repeat(64)))
      .status,
    401,
  );
  assert.equal((await post("admin", { key: "invalid" })).status, 401);
  const room = await create([10, 20], 2);
  assert.equal(room.status, 201);
  assert.equal((await read(room.id.slice(0, 8))).id, room.id);
});
const claim = (id, accountId) => post("get-lixi", { id, accountId });
const read = async (id) => (await fetch(api + "room?id=" + id)).json();

test("reject invalid room and account settings", async () => {
  for (const amount of [[9, 10], [10, 501], [18, 15], [10.5, 20], ["12", 24], [10]]) {
    assert.equal((await create(amount, 1)).status, 400);
  }
  for (const limit of [0, 1.5, 10001, "3", null])
    assert.equal((await create([10, 100], limit)).status, 400);
  const { id } = await create([10, 50], 1);
  for (const bad of ["", "x-y", "12345678901234567890", null, 123])
    assert.equal((await claim(id, bad)).status, 400);
  assert.equal((await read(id)).remaining, 1);
  assert.equal((await claim("invalid", "123")).status, 404);
  assert.equal((await claim("a".repeat(24), "123")).status, 404);
});

test("competing accounts, last slot and replay after capacity", async () => {
  const { id } = await create([12, 35], 5);
  const results = await Promise.all(Array.from({ length: 30 }, (_, i) => claim(id, "000" + i)));
  assert.equal(results.filter((r) => r.status === 200).length, 5);
  assert.equal(results.filter((r) => r.status === 409).length, 25);
  assert.deepEqual(await read(id), { id, limit: 5, remaining: 0 });
  const index = results.findIndex((r) => r.status === 200);
  const repeat = await claim(id, "000" + index);
  assert.equal(repeat.money, results[index].money);
  assert.equal(repeat.replay, true);
  assert.ok(repeat.money >= 12000 && repeat.money <= 35000 && repeat.money % 1000 === 0);
});

test("identical simultaneous submissions reserve once, independent rooms", async () => {
  const { id } = await create([20, 20], 2);
  const results = await Promise.all(Array.from({ length: 12 }, () => claim(id, "00A123")));
  assert.equal(results.filter((r) => r.replay === false).length, 1);
  assert.ok(results.every((r) => r.money === 20000));
  assert.equal((await claim(id, "00a123")).remaining, 1);
  assert.equal((await claim(id, "12345678")).remaining, 0);
  const other = await create([500, 500], 1);
  assert.equal((await claim(other.id, "00A123")).money, 500000);
});
