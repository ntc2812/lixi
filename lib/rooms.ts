import {
  DEFAULTS,
  ROOM_SETTINGS,
  settingsError,
  type Settings,
  type Claim,
  type Room,
  type RoomList,
} from "@/constants/settings.constant";
import type { Schedule } from "./schedule";
import { getItem } from "./localStorage.helper";

export class RoomError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(
  path: string,
  data?: object,
  signal?: AbortSignal,
  method?: "PATCH" | "DELETE",
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method: method ?? (data ? "POST" : "GET"),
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

export const newRoom = ({ min, max, step, limit }: Settings, schedule: Schedule) =>
  request<Room>("room", { min, max, step, limit, ...schedule });

export const adminRooms = (page: number, signal: AbortSignal) =>
  request<RoomList>("rooms?page=" + page, undefined, signal);
export const updateSchedule = (id: string, schedule: Schedule) =>
  request<Schedule>("rooms", { id, ...schedule }, undefined, "PATCH");
export const removeRooms = (ids: string[]) =>
  request<{ deleted: string[] }>("rooms", { ids }, undefined, "DELETE");

export const fetchRoom = (id: string, signal: AbortSignal) =>
  request<Room>("room?id=" + encodeURIComponent(id), undefined, signal);
export const claimRoom = (id: string, accountId: string) =>
  request<Claim>("get-lixi", { id, accountId });
export const roomPath = (id: string) => "/?room=" + id;
export const errorText = (error: unknown) =>
  error instanceof RoomError ? error.message : "Chưa kết nối được. Kiểm tra mạng rồi thử lại nhé.";
