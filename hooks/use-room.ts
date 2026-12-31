"use client";
import { useCallback, useEffect, useState } from "react";
import { fetchRoom, errorText, RoomError } from "@/lib/rooms";
import type { Room } from "@/constants/settings.constant";

export function useRoom(id: string) {
  const [room, setRoom] = useState<Room | null>(null);
  const [notice, setNotice] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [refresh, bump] = useState(0);
  const full = room?.remaining === 0;
  // Counts only decrease. An older poll must never restore a claimed slot.
  const sync = useCallback(({ id, remaining, limit }: Room) => {
    setRoom((prev) => (prev && prev.remaining <= remaining ? prev : { id, remaining, limit }));
    setNotice("");
  }, []);
  useEffect(() => {
    if (!id || full) return;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController | undefined;
    let disposed = false;
    const poll = async () => {
      clearTimeout(timer);
      controller?.abort();
      if (document.hidden) return;
      const current = new AbortController();
      controller = current;
      const timeout = setTimeout(() => current.abort("timeout"), 8000);
      try {
        const data = await fetchRoom(id, current.signal);
        if (disposed || current.signal.aborted) return;
        sync(data);
        if (!data.remaining) return;
      } catch (error) {
        if (disposed || (current.signal.aborted && current.signal.reason !== "timeout")) return;
        setNotice(errorText(error));
        if (error instanceof RoomError && error.status === 404) {
          setNotFound(true);
          return;
        }
      } finally {
        clearTimeout(timeout);
      }
      timer = setTimeout(poll, 4000);
    };
    void poll();
    document.addEventListener("visibilitychange", poll);
    return () => {
      disposed = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", poll);
    };
  }, [id, refresh, sync, full]);
  return { room, notice, notFound, full, retry: () => bump((r) => r + 1), sync };
}
