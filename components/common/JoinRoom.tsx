"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { errorText, fetchRoom, roomPath } from "@/lib/rooms";
import { validRoomId } from "@/constants/settings.constant";

export function JoinRoom() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  async function join(value: string) {
    let code = value.trim();
    if (/^https?:/i.test(code)) {
      try {
        code = new URL(code).searchParams.get("room") ?? "";
      } catch {
        code = "";
      }
    }
    code = code.toLowerCase().replace(/[ -]/g, "");
    if (!validRoomId(code) && !/^[a-f0-9]{8}$/.test(code)) {
      setError("Nhập đủ 8 ký tự hoặc dán liên kết phòng.");
      return;
    }
    setBusy(true);
    try {
      const result = await fetchRoom(code, AbortSignal.timeout(10000));
      router.push(roomPath(result.id));
    } catch (error) {
      setError(errorText(error));
      setBusy(false);
    }
  }
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void join(String(new FormData(e.currentTarget).get("code")));
      }}
    >
      <label>
        Mã hoặc liên kết phòng
        <input
          name="code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          required
          onChange={() => setError("")}
          placeholder="Nhập mã gồm 8 ký tự"
        />
      </label>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="red-button" disabled={busy}>
        {busy ? "Đang vào phòng…" : "Vào phòng"}
      </button>
    </form>
  );
}
