import { validAdminKey } from "../constants/settings.constant";
import type { Context } from "./storage";

const ttl = 8 * 60 * 60;
const encoder = new TextEncoder();
const now = () => Math.floor(Date.now() / 1000);
const hex = (data: ArrayBuffer) =>
  Array.from(new Uint8Array(data), (b) => b.toString(16).padStart(2, "0")).join("");

function hmac(secret: string) {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
}

export async function authenticate(secret: string, provided: unknown) {
  if (!validAdminKey(provided)) return false;
  const proof = encoder.encode("lixi:admin:login");
  const signature = await crypto.subtle.sign("HMAC", await hmac(secret), proof);
  return crypto.subtle.verify("HMAC", await hmac(provided), signature, proof);
}

export async function sessionCookie(request: Request, secret?: string) {
  let value = "";
  if (secret) {
    const expiry = String(now() + ttl);
    const signature = await crypto.subtle.sign(
      "HMAC",
      await hmac(secret),
      encoder.encode("lixi:session:" + expiry),
    );
    value = expiry + "." + hex(signature);
  }
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `lixi_admin=${value}; Max-Age=${secret ? ttl : 0}; HttpOnly; Path=/api; SameSite=Strict${secure}`;
}

export async function isOwner({ request, env }: Context) {
  const secret = env.ROOM_ADMIN_KEY;
  if (!validAdminKey(secret)) return false;
  const cookie = request.headers
    .get("cookie")
    ?.match(/(?:^|;\s*)lixi_admin=(\d{10})\.([a-f0-9]{64})(?:;|$)/);
  if (!cookie || Number(cookie[1]) <= now()) return false;
  const bytes = Uint8Array.from(cookie[2].match(/../g)!, (s) => parseInt(s, 16));
  return crypto.subtle.verify(
    "HMAC",
    await hmac(secret),
    bytes,
    encoder.encode("lixi:session:" + cookie[1]),
  );
}
