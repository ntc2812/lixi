import banks from "../constants/banks.json";
import { SEPARATE_SETTINGS, validAccount } from "../constants/settings.constant";

export { banks };
export type Account = { code: string; number: string };
export function readAccount(setting: unknown): Account | null {
  if (typeof setting !== "string") return null;
  const [code, number] = setting.split(SEPARATE_SETTINGS);
  return banks.some((bank) => bank.code === code) && validAccount(number) ? { code, number } : null;
}

export function quickLink(account: Account, money: number) {
  const bank = banks.find((b) => b.code === account.code);
  if (!bank || !validAccount(account.number) || !Number.isSafeInteger(money) || money <= 0)
    throw new Error("Thông tin nhận tiền không hợp lệ.");
  const query = new URLSearchParams({ amount: String(money), addInfo: "CHUC MUNG NAM MOI 2027" });
  return `https://img.vietqr.io/image/${bank.bin}-${account.number}-qr_only.svg?${query}`;
}
