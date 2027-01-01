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
  for (const amount of [[0, 10], [18, 15], [10.5, 20], ["12", 24], [10]]) {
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

test("custom amounts in whole VND, nonzero offset, exact step and fixed prizes", async () => {
  const make = (patch) =>
    post("room", { min: 123, max: 1000123, step: 250000, limit: 12, ...patch }, session);
  for (const bad of [
    { min: 0 },
    { min: -1 },
    { min: 0.5 },
    { min: 1000124 },
    { max: 1e13 },
    { step: 0 },
    { step: -1 },
    { step: 0.5 },
    { step: "1" },
    { step: null },
    { step: 3 },
    { step: 1000001 },
    { step: undefined },
    { amount: [10, 50] },
  ])
    assert.equal((await make(bad)).status, 400);
  const room = await make({});
  assert.equal(room.status, 201);
  const results = await Promise.all(
    Array.from({ length: 12 }, (_, i) => claim(room.id, "step" + i)),
  );
  for (const entry of results) {
    assert.equal(entry.status, 200);
    assert.ok([123, 250123, 500123, 750123, 1000123].includes(entry.money));
  }
  assert.equal((await claim(room.id, "extra")).status, 409);
  assert.equal((await claim(room.id, "step0")).money, results[0].money);
  for (const amount of [1, 9999999999999]) {
    const fixed = await make({ min: amount, max: amount, step: 1 });
    assert.equal((await claim(fixed.id, "fixed")).money, amount);
  }
});

test("competing accounts, last slot and replay after capacity", async () => {
  const { id } = await create([12, 35], 5);
  const results = await Promise.all(Array.from({ length: 30 }, (_, i) => claim(id, "000" + i)));
  assert.equal(results.filter((r) => r.status === 200).length, 5);
  assert.equal(results.filter((r) => r.status === 409).length, 25);
  const room = await read(id);
  assert.equal(room.id, id);
  assert.equal(room.limit, 5);
  assert.equal(room.remaining, 0);
  assert.equal(room.opensAt, null);
  assert.equal(room.closesAt, null);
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

async function manage(method, body, cookie = session, page = 1) {
  const res = await fetch(api + "rooms?page=" + page, {
    method,
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()) };
}

const now = () => Math.floor(Date.now() / 1000);
const timedRoom = (opensAt, closesAt) =>
  post("room", { min: 25000, max: 25000, step: 1, limit: 2, opensAt, closesAt }, session);

test("schedule validation, owner-only listing, editing and explicit deletion", async () => {
  const future = now() + 300;
  for (const pair of [
    [future, future],
    [future, future - 1],
    [null, now() - 1],
    [now() - 1, null],
    ["bad", future],
    [future + 0.5, null],
    [null, 1e15],
  ]) {
    assert.equal((await timedRoom(...pair)).status, 400);
  }
  const first = await timedRoom(future, future + 300);
  const second = await timedRoom(null, null);
  const { id } = first;
  const patch = { id, opensAt: null, closesAt: future };
  const ids = [id, second.id];
  assert.equal((await manage("GET", undefined, "")).status, 401);
  assert.equal((await manage("PATCH", patch, "")).status, 401);
  assert.equal((await manage("DELETE", { ids }, "")).status, 401);
  assert.equal((await manage("GET", undefined, session, 0)).status, 400);
  const list = await manage("GET");
  assert.equal(list.status, 200);
  assert.ok(list.rooms.length <= 10);
  assert.equal(list.rooms.find((r) => r.id === id).opensAt, future);
  assert.ok(list.rooms.every((r) => r.min && r.createdAt && !r.account_key));
  assert.equal("min" in (await read(id)), false);
  assert.equal((await claim(id, "first")).status, 403);
  assert.equal((await read(id)).remaining, 2);
  assert.equal((await manage("PATCH", { id, closesAt: null })).status, 400);
  assert.equal((await manage("PATCH", patch)).status, 200);
  assert.equal((await claim(id, "first")).money, 25000);
  assert.equal((await manage("PATCH", { id, opensAt: future, closesAt: null })).status, 200);
  assert.equal((await claim(id, "first")).replay, true);
  assert.equal((await claim(id, "second")).status, 403);
  for (const bad of [[], [id, id], [id, "bad"], [id.slice(0, 8)], Array(11).fill(id)]) {
    assert.equal((await manage("DELETE", { ids: bad })).status, 400);
  }
  assert.equal((await read(id)).remaining, 1);
  assert.equal((await read(second.id)).remaining, 2);
  assert.deepEqual((await manage("DELETE", { ids })).deleted.sort(), ids.sort());
  assert.equal((await claim(id, "first")).status, 404);
  assert.equal((await fetch(api + "room?id=" + id.slice(0, 8))).status, 404);
  assert.equal((await fetch(api + "room?id=" + second.id)).status, 404);
  assert.deepEqual((await manage("DELETE", { ids })).deleted, []);
});

test("server clock opens and closes the room, replay works until deletion", async () => {
  const start = now() + 2;
  const { id } = await timedRoom(start, start + 3);
  const waitUntil = (time) =>
    new Promise((resolve) => setTimeout(resolve, Math.max(0, time * 1000 - Date.now() + 160)));
  assert.equal((await claim(id, "early")).status, 403);
  await waitUntil(start);
  assert.equal((await claim(id, "winner")).status, 200);
  await waitUntil(start + 3);
  assert.equal((await claim(id, "late")).status, 410);
  assert.equal((await read(id)).remaining, 1);
  assert.equal((await claim(id, "winner")).replay, true);
  assert.equal((await manage("PATCH", { id, opensAt: null, closesAt: null })).status, 200);
  assert.equal((await claim(id, "late")).status, 200);
  assert.deepEqual((await manage("DELETE", { ids: [id] })).deleted, [id]);
});
