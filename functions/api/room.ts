import { isOwner } from "../../lib/admin";
import { nowSeconds, scheduleError } from "../../lib/schedule";
import { DEFAULTS, validRoomId, settingsError } from "../../constants/settings.constant";
import {
  type Context,
  readBody,
  reply,
  createRoom,
  readRoom,
  missingRoom,
} from "../../lib/storage";

export const onRequestGet = async ({ request, env }: Context) => {
  const id = new URL(request.url).searchParams.get("id");
  if (!id || (!validRoomId(id) && !/^[a-f0-9]{8}$/.test(id))) return missingRoom();
  const room = await readRoom(env.DB, id);
  return room ? reply(room) : missingRoom();
};

export const onRequestPost = async ({ request, env }: Context) => {
  if (!(await isOwner({ request, env })))
    return reply({ message: "Bạn cần đăng nhập để tạo phòng." }, 401);
  const body = await readBody(request);
  if (!body || typeof body !== "object") return reply({ message: "Thiếu thông tin phòng." }, 400);
  // Older cached clients post amounts in thousands of VND without a step.
  const legacy = "amount" in body;
  if (
    legacy &&
    (!Array.isArray(body.amount) ||
      body.amount.length !== 2 ||
      !body.amount.every(Number.isInteger) ||
      "min" in body ||
      "max" in body ||
      "step" in body)
  )
    return reply({ message: "Khoảng tiền không hợp lệ." }, 400);
  const settings = legacy
    ? {
        min: body.amount[0] * 1000,
        max: body.amount[1] * 1000,
        step: DEFAULTS.step,
        limit: body.limit,
      }
    : { min: body.min, max: body.max, step: body.step, limit: body.limit };
  const schedule = { opensAt: body.opensAt ?? null, closesAt: body.closesAt ?? null };
  const message = settingsError(settings) || scheduleError(schedule, nowSeconds());
  if (message) return reply({ message }, 400);
  return reply(await createRoom(env.DB, settings, schedule), 201);
};
