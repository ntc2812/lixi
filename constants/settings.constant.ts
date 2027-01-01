import type { Schedule } from "../lib/schedule";

export const KEY_SETTING = "acc";
export const SEPARATE_SETTINGS = ";";
export const ROOM_SETTINGS = "li-xi:settings";
export const ADMIN_KEY_MIN_LENGTH = 8;
export const ADMIN_KEY_MAX_LENGTH = 256;
export const validAdminKey = (key: unknown): key is string =>
  typeof key === "string" && key.length >= ADMIN_KEY_MIN_LENGTH && key.length <= ADMIN_KEY_MAX_LENGTH;

// VietQR Quick Link accepts positive amounts up to 13 decimal digits.
export const MAX_VND = 9_999_999_999_999;
export const DEFAULTS = { min: 10000, max: 50000, step: 1000, limit: 10 };
export type Settings = typeof DEFAULTS;

export const ROOMS_PER_PAGE = 10;
export type Room = Schedule & { id: string; limit: number; remaining: number; serverTime: number };
export type AdminRoom = Room & Settings & { createdAt: number };
export type RoomList = { rooms: AdminRoom[]; hasMore: boolean };
export type Claim = Room & { money: number; replay: boolean };

export const validRoomId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9]{24}$/.test(id);
export const validAccount = (n: unknown): n is string =>
  typeof n === "string" && /^[a-zA-Z0-9]{1,19}$/.test(n);

export function rangeError({ min, max }: Pick<Settings, "min" | "max">) {
  if (![min, max].every((n) => Number.isSafeInteger(n) && n > 0 && n <= MAX_VND))
    return "Nhập số tiền nguyên dương, tối đa 13 chữ số.";
  if (min > max) return "Số tiền tối thiểu phải nhỏ hơn hoặc bằng mức tối đa.";
  return "";
}

// Keep the last edited field authoritative when either endpoint changes.
export function prizeSteps({ min, max, step }: Settings, count: number | null) {
  if (max === min) return { step: 1, count: 0 };
  const divisor = count ?? step;
  const span = max - min;
  const other = span > 0 && divisor > 0 && span % divisor === 0 ? span / divisor : 0;
  return count === null ? { step, count: other } : { step: other, count };
}

export function settingsError(settings: Settings) {
  const { min, max, step, limit } = settings;
  const invalid = rangeError(settings);
  if (invalid) return invalid;
  if (!Number.isSafeInteger(step) || step < 1 || step > MAX_VND)
    return "Bước tiền phải là số nguyên dương, tối đa 13 chữ số.";
  if ((max - min) % step !== 0)
    return "Khoảng tiền phải chia hết cho bước tiền để có thể nhận cả mức tối đa.";
  if (!Number.isInteger(limit) || limit < 1 || limit > 10000)
    return "Mỗi phòng có từ 1 đến 10.000 lượt mở.";
  return "";
}
