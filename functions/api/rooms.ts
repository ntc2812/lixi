import { ROOMS_PER_PAGE, validRoomId } from "../../constants/settings.constant";
import { isOwner } from "../../lib/admin";
import { nowSeconds, scheduleError } from "../../lib/schedule";
import {
  type Context,
  deleteRooms,
  listRooms,
  readBody,
  reply,
  reschedule,
} from "../../lib/storage";

export const onRequest = async (context: Context) => {
  if (!(await isOwner(context)))
    return reply({ message: "Bạn cần đăng nhập để quản lý phòng." }, 401);
  const { request, env } = context;
  if (request.method === "GET") {
    const page = Number(new URL(request.url).searchParams.get("page") ?? "1");
    if (!Number.isInteger(page) || page < 1 || !Number.isSafeInteger(page * ROOMS_PER_PAGE))
      return reply({ message: "Trang không hợp lệ." }, 400);
    return reply(await listRooms(env.DB, page));
  }
  const body = await readBody(request);
  if (request.method === "PATCH") {
    if (!validRoomId(body?.id)) return reply({ message: "Mã phòng không hợp lệ." }, 400);
    const schedule = { opensAt: body.opensAt, closesAt: body.closesAt };
    const message = scheduleError(schedule, nowSeconds(), true);
    if (message) return reply({ message }, 400);
    return reschedule(env.DB, body.id, schedule);
  }
  if (request.method === "DELETE") {
    const ids = body?.ids;
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > ROOMS_PER_PAGE ||
      !ids.every(validRoomId) ||
      new Set(ids).size !== ids.length
    )
      return reply({ message: "Danh sách phòng không hợp lệ." }, 400);
    return deleteRooms(env.DB, ids);
  }
  return reply({ message: "Thao tác không hợp lệ." }, 405);
};
