"use client";
import { useCallback, useEffect, useState } from "react";
import { fetchRoom, errorText, RoomError } from "@/lib/rooms";
import type { Room } from "@/constants/settings.constant";
import { nowSeconds, roomPhase } from "@/lib/schedule";

export function useRoom(id: string) {
  const [snapshot, setSnapshot] = useState<{ room: Room; received: number } | null>(null);
  const room = snapshot?.room ?? null;
  const [clock, setClock] = useState(0);
  const [notice, setNotice] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [refresh, bump] = useState(0);
  const now = snapshot ? snapshot.room.serverTime + Math.max(0, clock - snapshot.received) : 0;
  const phase = room ? roomPhase(room, now) : null;
  const target = phase === "waiting" ? room?.opensAt : phase === "open" ? room?.closesAt : null;
  const secondsLeft = target ? Math.max(0, target - now) : null;
  useEffect(() => {
    if (!target) return;
    const timer = setInterval(() => setClock(nowSeconds()), 1000);
    return () => clearInterval(timer);
  }, [target]);
  // Counts only decrease. An older poll must never restore a claimed slot.
  const sync = useCallback(({ id, remaining, limit, opensAt, closesAt, serverTime }: Room) => {
    const received = nowSeconds();
    setSnapshot((prev) => {
      if (prev && prev.room.serverTime > serverTime) return prev;
      const left = Math.min(prev?.room.remaining ?? remaining, remaining);
      return { room: { id, remaining: left, limit, opensAt, closesAt, serverTime }, received };
    });
    setNotFound(false);
    setNotice("");
  }, []);
  const missing = useCallback(() => {
    setNotFound(true);
    setSnapshot(null);
    setNotice("");
  }, []);
  useEffect(() => {
    if (!id || notFound) return;
    let timer: ReturnType<typeof setTimeout>;
    let controller: AbortController | undefined;
    let disposed = false;
    const poll = async () => {
      clearTimeout(timer);
      controller?.abort();
      if (document.hidden) return;
      const current = new AbortController();
      let delay = 4000;
      controller = current;
      const timeout = setTimeout(() => current.abort("timeout"), 8000);
      try {
        const data = await fetchRoom(id, current.signal);
        if (disposed || current.signal.aborted) return;
        sync(data);
        if (!data.remaining) return;
        // Count down locally. Check for admin edits less often outside the claim window.
        const state = roomPhase(data, data.serverTime);
        const boundary = state === "waiting" ? data.opensAt : data.closesAt;
        if (state !== "open") delay = 30000;
        if (boundary && boundary > data.serverTime) {
          delay = Math.min(delay, (boundary - data.serverTime) * 1000);
        }
      } catch (error) {
        if (disposed || (current.signal.aborted && current.signal.reason !== "timeout")) return;
        setNotice(errorText(error));
        if (error instanceof RoomError && error.status === 404) {
          missing();
          return;
        }
      } finally {
        clearTimeout(timeout);
      }
      timer = setTimeout(poll, delay);
    };
    void poll();
    document.addEventListener("visibilitychange", poll);
    return () => {
      disposed = true;
      clearTimeout(timer);
      controller?.abort();
      document.removeEventListener("visibilitychange", poll);
    };
  }, [id, refresh, sync, missing, notFound]);
  return {
    room,
    notice,
    notFound,
    phase,
    secondsLeft,
    retry: () => bump((r) => r + 1),
    sync,
    missing,
  };
}
