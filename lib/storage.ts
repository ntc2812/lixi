import type { D1Database } from "@cloudflare/workers-types";
import {
  ROOMS_PER_PAGE,
  type AdminRoom,
  type Room,
  type Settings,
} from "../constants/settings.constant";
import { roomPhase, type Schedule } from "./schedule";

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

export async function createRoom(
  db: D1Database,
  { min, max, step, limit }: Settings,
  schedule: Schedule,
): Promise<Room> {
  const id = crypto.randomUUID().replaceAll("-", "").slice(0, 24);
  const stored = await db
    .prepare(
      `INSERT INTO rooms (id,min_vnd,max_vnd,step_vnd,capacity,opens_at,closes_at)
      VALUES (?,?,?,?,?,?,?) RETURNING created_at AS serverTime`,
    )
    .bind(id, min, max, step, limit, schedule.opensAt, schedule.closesAt)
    .first<{ serverTime: number }>();
  if (!stored) throw new Error("Room creation failed");
  return { id, limit, remaining: limit, ...schedule, serverTime: stored.serverTime };
}

const roomColumns = `id, capacity AS "limit", opens_at AS opensAt, closes_at AS closesAt,
  unixepoch() AS serverTime,
  capacity - (SELECT COUNT(*) FROM claims WHERE room_id = rooms.id) AS remaining`;
const statusSql = `SELECT ${roomColumns} FROM rooms WHERE `;

export async function readRoom(db: D1Database, id: string) {
  const query = statusSql + (id.length === 8 ? "substr(id,1,8) = ?" : "id = ?");
  return db.prepare(query).bind(id).first<Room>();
}

export async function listRooms(db: D1Database, page: number) {
  const { results } = await db
    .prepare(
      `SELECT ${roomColumns}, created_at AS createdAt, min_vnd AS min, max_vnd AS max, step_vnd AS step
      FROM rooms ORDER BY rowid DESC LIMIT ? OFFSET ?`,
    )
    .bind(ROOMS_PER_PAGE + 1, (page - 1) * ROOMS_PER_PAGE)
    .all<AdminRoom>();
  return { rooms: results.slice(0, ROOMS_PER_PAGE), hasMore: results.length > ROOMS_PER_PAGE };
}

export async function reschedule(db: D1Database, id: string, schedule: Schedule) {
  const updated = await db
    .prepare("UPDATE rooms SET opens_at=?, closes_at=? WHERE id=? RETURNING id")
    .bind(schedule.opensAt, schedule.closesAt, id)
    .first();
  return updated ? reply({ id, ...schedule }) : missingRoom();
}

export async function deleteRooms(db: D1Database, ids: string[]) {
  // The claims foreign key cascades in this same statement.
  const marks = ids.map(() => "?").join(",");
  const { results } = await db
    .prepare(`DELETE FROM rooms WHERE id IN (${marks}) RETURNING id`)
    .bind(...ids)
    .all<{ id: string }>();
  return reply({ deleted: results.map((row) => row.id) });
}

// Run the capacity check, insertion and read-back in one D1 transaction.
// Repeated submissions can still retrieve their original claim in a full room.
const claimSql = `INSERT INTO claims (room_id, account_key, money)
  SELECT id, ?, min_vnd + abs(random() % ((max_vnd - min_vnd) / step_vnd + 1)) * step_vnd
  FROM rooms
  WHERE id = ?
    AND (opens_at IS NULL OR opens_at <= unixepoch())
    AND (closes_at IS NULL OR closes_at > unixepoch())
    AND (SELECT COUNT(*) FROM claims WHERE room_id = rooms.id) < capacity
  ON CONFLICT(room_id, account_key) DO NOTHING`;

export async function claimLixi(db: D1Database, id: string, accountId: string) {
  const input = new TextEncoder().encode(id + ":" + accountId.toUpperCase());
  const digest = await crypto.subtle.digest("SHA-256", input);
  const key = Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, "0")).join("");
  const [insert, status, stored] = await db.batch([
    db.prepare(claimSql).bind(key, id),
    db.prepare(statusSql + "id = ?").bind(id),
    db.prepare("SELECT money FROM claims WHERE room_id = ? AND account_key = ?").bind(id, key),
  ]);
  const room = status.results[0] as Room | undefined;
  if (!room) return missingRoom();
  const claim = stored.results[0] as { money: number } | undefined;
  if (!claim) {
    const phase = roomPhase(room, room.serverTime);
    if (phase === "waiting") return reply({ ...room, message: "Phòng chưa đến giờ mở." }, 403);
    if (phase === "closed") return reply({ ...room, message: "Phòng đã hết giờ nhận lì xì." }, 410);
    return reply({ ...room, message: "Phòng đã hết lượt mở." }, 409);
  }
  return reply({ ...room, money: claim.money, replay: insert.meta.changes === 0 });
}
export type Context = { request: Request; env: Env };
