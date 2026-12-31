import { isOwner } from "../../lib/admin";
import { validRoomId, settingsError } from "../../constants/settings.constant";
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
  if (
    !Array.isArray(body?.amount) ||
    body.amount.length !== 2 ||
    !body.amount.every(Number.isInteger)
  )
    return reply({ message: "Khoảng tiền không hợp lệ." }, 400);
  const settings = { min: body.amount[0] * 1000, max: body.amount[1] * 1000, limit: body.limit };
  const message = settingsError(settings);
  if (message) return reply({ message }, 400);
  return reply(await createRoom(env.DB, settings), 201);
};
