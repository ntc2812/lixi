export const KEY_SETTING = "acc";
export const SEPARATE_SETTINGS = ";";
export const ROOM_SETTINGS = "li-xi:settings";
export const ADMIN_KEY_MIN_LENGTH = 8;
export const ADMIN_KEY_MAX_LENGTH = 256;
export const validAdminKey = (key: unknown): key is string =>
  typeof key === "string" && key.length >= ADMIN_KEY_MIN_LENGTH && key.length <= ADMIN_KEY_MAX_LENGTH;

export const DEFAULTS = { min: 10000, max: 50000, limit: 10 };
export type Settings = typeof DEFAULTS;

export type Room = { id: string; limit: number; remaining: number };
export type Claim = Room & { money: number; replay: boolean };

export const validRoomId = (id: unknown): id is string =>
  typeof id === "string" && /^[a-f0-9]{24}$/.test(id);
export const validAccount = (n: unknown): n is string =>
  typeof n === "string" && /^[a-zA-Z0-9]{1,19}$/.test(n);

export function settingsError({ min, max, limit }: Settings) {
  if (![min, max].every((n) => Number.isInteger(n) && n % 1000 === 0 && n >= 10000 && n <= 500000))
    return "Chọn từ 10.000 đến 500.000 đ, theo bội số của 1.000 đ.";
  if (min > max) return "Số tiền tối thiểu phải nhỏ hơn hoặc bằng mức tối đa.";
  if (!Number.isInteger(limit) || limit < 1 || limit > 10000)
    return "Mỗi phòng có từ 1 đến 10.000 lượt mở.";
  return "";
}
