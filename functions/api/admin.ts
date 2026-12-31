import { authenticate, isOwner, sessionCookie } from "../../lib/admin";
import { type Context, readBody, reply } from "../../lib/storage";

export const onRequestGet = async (context: Context) => reply({ owner: await isOwner(context) });

export const onRequestPost = async ({ request, env }: Context) => {
  const body = await readBody(request);
  if (body?.logout === true) {
    const response = reply({ owner: false });
    response.headers.set("Set-Cookie", await sessionCookie(request));
    return response;
  }
  const key = env.ROOM_ADMIN_KEY;
  if (!key || key.length < 24)
    return reply({ message: "Chưa thiết lập khóa quản trị trên máy chủ." }, 503);
  if (!(await authenticate(key, body?.key)))
    return reply({ message: "Khóa quản trị không đúng." }, 401);
  const response = reply({ owner: true });
  response.headers.set("Set-Cookie", await sessionCookie(request, key));
  return response;
};
