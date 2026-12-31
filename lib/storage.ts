import type { D1Database } from "@cloudflare/workers-types";
import type { Room, Settings } from "../constants/settings.constant";

export type Env = { DB: D1Database; ROOM_ADMIN_KEY?: string };

export function reply(body: object, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export function missingRoom() {
  return reply({ message: "Không tìm thấy phòng. Hãy kiểm tra lại đường dẫn." }, 404);
}

export async function readBody(request: Request) {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return null;
  return request.json().catch(() => null);
}

export async function createRoom(db: D1Database, { min, max, step, limit }: Settings): Promise<Room> {
  const id = crypto.randomUUID().replaceAll("-", "").slice(0, 24);
  await db
    .prepare("INSERT INTO rooms (id,min_vnd,max_vnd,step_vnd,capacity) VALUES (?,?,?,?,?)")
    .bind(id, min, max, step, limit)
    .run();
  return { id, limit, remaining: limit };
}

const roomColumns = `SELECT id, capacity AS "limit",
  capacity - (SELECT COUNT(*) FROM claims WHERE room_id = rooms.id) AS remaining
  FROM rooms`;
const statusSql = roomColumns + " WHERE id = ?";

export async function readRoom(db: D1Database, id: string) {
  const query = id.length === 8 ? roomColumns + " WHERE substr(id,1,8) = ?" : statusSql;
  return db.prepare(query).bind(id).first<Room>();
}

// Run the capacity check, insertion and read-back in one D1 transaction.
// Repeated submissions can still retrieve their original claim in a full room.
const claimSql = `INSERT INTO claims (room_id, account_key, money)
  SELECT id, ?, min_vnd + abs(random() % ((max_vnd - min_vnd) / step_vnd + 1)) * step_vnd
  FROM rooms
  WHERE id = ? AND (SELECT COUNT(*) FROM claims WHERE room_id = rooms.id) < capacity
  ON CONFLICT(room_id, account_key) DO NOTHING`;

export async function claimLixi(db: D1Database, id: string, accountId: string) {
  const input = new TextEncoder().encode(id + ":" + accountId.toUpperCase());
  const digest = await crypto.subtle.digest("SHA-256", input);
  const key = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("");
  const [insert, status, stored] = await db.batch([
    db.prepare(claimSql).bind(key, id),
    db.prepare(statusSql).bind(id),
    db.prepare("SELECT money FROM claims WHERE room_id = ? AND account_key = ?").bind(id, key),
  ]);
  const room = status.results[0] as Room | undefined;
  if (!room) return missingRoom();
  const claim = stored.results[0] as { money: number } | undefined;
  if (!claim) return reply({ ...room, message: "Phòng đã hết lượt mở." }, 409);
  return reply({ ...room, money: claim.money, replay: insert.meta.changes === 0 });
}
export type Context = { request: Request; env: Env };
