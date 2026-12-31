import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";

// Local emulator only. Never ship a default key with the static files.
if (!existsSync(".dev.vars")) {
  writeFileSync(".dev.vars", "ROOM_ADMIN_KEY=" + randomBytes(32).toString("base64url") + "\n", {
    flag: "wx",
    mode: 0o600,
  });
  console.log("Đã tạo khóa quản trị cục bộ trong .dev.vars");
}
