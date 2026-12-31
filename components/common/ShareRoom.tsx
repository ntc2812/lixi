"use client";
import { useState } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { roomPath } from "@/lib/rooms";

export function ShareRoom({ id }: { id: string }) {
  const url = location.origin + roomPath(id);
  const [copied, setCopied] = useState(false);
  const [manual, setManual] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setManual(true);
    }
  }
  async function share() {
    if (!navigator.share) return copy();
    try {
      await navigator.share({
        title: "Lì Xì Túi Mù",
        text: "Mở lì xì đón Tết Đinh Mùi 2027!",
        url,
      });
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) await copy();
    }
  }
  return (
    <div className="share-room">
      <p className="room-code">
        Mã phòng <b>{id.slice(0, 8).toUpperCase()}</b>
      </p>
      <input
        readOnly
        aria-label="Liên kết phòng"
        value={url}
        onFocus={(e) => e.target.select()}
        onClick={(e) => e.currentTarget.select()}
      />
      <button onClick={copy} className="red-button">
        {copied ? (
          <>
            <Check size={18} />
            Đã sao chép
          </>
        ) : (
          <>
            <Copy size={18} />
            Sao chép liên kết
          </>
        )}
      </button>
      {manual && (
        <p role="status" className="hint">
          Nhấn giữ liên kết ở trên để sao chép.
        </p>
      )}
      {typeof navigator.share === "function" && (
        <button className="text-action" onClick={share}>
          <Share2 size={16} />
          Chia sẻ qua ứng dụng
        </button>
      )}
    </div>
  );
}
