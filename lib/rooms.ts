import {
  DEFAULTS,
  ROOM_SETTINGS,
  settingsError,
  type Settings,
  type Claim,
  type Room,
} from "@/constants/settings.constant";
import { getItem } from "./localStorage.helper";

export class RoomError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(path: string, data?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    cache: "no-store",
    signal: signal ?? AbortSignal.timeout(12000),
    ...(data && { headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result)
    throw new RoomError(
      result?.message ?? "Phòng tạm thời chưa kết nối được. Hãy thử lại.",
      response.status,
    );
  return result;
}

export function savedSettings() {
  const saved = getItem<Settings>(ROOM_SETTINGS);
  if (!saved) return DEFAULTS;
  const settings = { ...saved, step: saved.step ?? DEFAULTS.step };
  return settingsError(settings) ? DEFAULTS : settings;
}

export const checkOwner = (credentials?: { key: string } | { logout: true }) =>
  request<{ owner: boolean }>("admin", credentials);

export const newRoom = ({ min, max, step, limit }: Settings) =>
  request<Room>("room", { min, max, step, limit });

export const fetchRoom = (id: string, signal: AbortSignal) =>
  request<Room>("room?id=" + encodeURIComponent(id), undefined, signal);
export const claimRoom = (id: string, accountId: string) =>
  request<Claim>("get-lixi", { id, accountId });
export const roomPath = (id: string) => "/?room=" + id;
export const errorText = (error: unknown) =>
  error instanceof RoomError ? error.message : "Chưa kết nối được. Kiểm tra mạng rồi thử lại nhé.";
