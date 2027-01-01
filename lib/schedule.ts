// Persist Unix seconds. All calendar fields use Vietnam time regardless of device timezone.
export type Schedule = { opensAt: number | null; closesAt: number | null };
export const noSchedule: Schedule = { opensAt: null, closesAt: null };
export const nowSeconds = () => Math.floor(Date.now() / 1000);

export function scheduleError({ opensAt, closesAt }: Schedule, now: number, editing = false) {
  for (const time of [opensAt, closesAt]) {
    if (time !== null && (!Number.isSafeInteger(time) || time < 1 || time > 253402275599))
      return "Vui lòng kiểm tra lại ngày và giờ.";
  }
  if (opensAt !== null && closesAt !== null && closesAt <= opensAt)
    return "Giờ đóng phải sau giờ mở.";
  if (closesAt !== null && closesAt <= now) return "Hãy chọn giờ đóng trong tương lai.";
  if (!editing && opensAt !== null && opensAt <= now)
    return "Giờ mở đã qua. Để trống giờ mở nếu muốn mở ngay.";
  return "";
}

export function roomPhase(room: Schedule & { remaining: number }, now: number) {
  if (room.closesAt !== null && now >= room.closesAt) return "closed";
  if (room.remaining === 0) return "full";
  if (room.opensAt !== null && now < room.opensAt) return "waiting";
  return "open";
}

export function toVietnamInput(time: number | null) {
  return time === null ? "" : new Date((time + 7 * 3600) * 1000).toISOString().slice(0, 16);
}

export function fromVietnamInput(value: string) {
  return value ? Date.parse(value + "+07:00") / 1000 : null;
}

export function displayTime(time: number) {
  const [date, clock] = toVietnamInput(time).split("T");
  return clock + " · " + date.split("-").reverse().join("/");
}

export function countdown(seconds: number) {
  const pad = (n: number) => String(Math.floor(n)).padStart(2, "0");
  const days = Math.floor(seconds / 86400);
  return (
    (days ? days + " ngày " : "") +
    [(seconds / 3600) % 24, (seconds / 60) % 60, seconds % 60].map(pad).join(":")
  );
}
