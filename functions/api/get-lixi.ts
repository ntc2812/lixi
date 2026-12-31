import { validRoomId, validAccount } from "../../constants/settings.constant";
import { type Context, claimLixi, missingRoom, readBody, reply } from "../../lib/storage";

export const onRequestPost = async ({ request, env }: Context) => {
  const body = await readBody(request);
  if (!validRoomId(body?.id)) return missingRoom();
  if (!validAccount(body.accountId)) return reply({ message: "Số tài khoản không hợp lệ." }, 400);
  return claimLixi(env.DB, body.id, body.accountId);
};
