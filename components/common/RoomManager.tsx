"use client";

import { useEffect, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Clock3,
  LoaderCircle,
  RefreshCw,
  Share2,
  Trash2,
} from "lucide-react";
import type { AdminRoom, RoomList } from "@/constants/settings.constant";
import {
  adminRooms,
  errorText,
  removeRooms,
  roomPath,
  RoomError,
  updateSchedule,
} from "@/lib/rooms";
import { displayTime, nowSeconds, roomPhase, scheduleError, type Schedule } from "@/lib/schedule";
import { formatCurrency } from "@/lib/price.helper";
import { Sheet } from "../ui/dialog";
import { ShareRoom } from "./ShareRoom";
import { RoomSchedule, ScheduleSummary } from "./RoomSchedule";

const labels = { waiting: "Chờ mở", open: "Đang mở", full: "Hết lượt", closed: "Hết giờ" };
const code = (room: AdminRoom) => room.id.slice(0, 8).toUpperCase();
type Action = { kind: "delete"; rooms: AdminRoom[] } | { kind: "share" | "edit"; room: AdminRoom };

export function RoomManager({ expired }: { expired: () => void }) {
  const [page, setPage] = useState(1);
  const [version, reload] = useState(0);
  const [data, setData] = useState<RoomList | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [action, setAction] = useState<Action | null>(null);
  const [schedule, setSchedule] = useState<Schedule>({ opensAt: null, closesAt: null });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [now, setNow] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort("timeout"), 12000);
    let mounted = true;
    let timer: ReturnType<typeof setInterval> | undefined;
    adminRooms(page, controller.signal)
      .then((result) => {
        if (!mounted) return;
        if (!result.rooms.length && page > 1) {
          setPage(page - 1);
          return;
        }
        setData(result);
        const start = result.rooms[0]?.serverTime ?? nowSeconds();
        const localStart = nowSeconds();
        setNow(start);
        timer = setInterval(() => setNow(start + nowSeconds() - localStart), 1000);
      })
      .catch((e) => {
        if (!mounted) return;
        if (e instanceof RoomError && e.status === 401) expired();
        else setError(errorText(e));
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      mounted = false;
      controller.abort();
      clearTimeout(timeout);
      clearInterval(timer);
    };
  }, [page, version, expired]);

  function refresh(nextPage = page, message = "") {
    setSelected([]);
    setNotice(message);
    setError("");
    setData(null);
    setPage(nextPage);
    reload((i) => i + 1);
  }

  function close() {
    setAction(null);
    setError("");
  }

  async function confirm() {
    if (!action || busy || action.kind === "share") return;
    setError("");
    setBusy(true);
    try {
      let message;
      if (action.kind === "delete") {
        const result = await removeRooms(action.rooms.map((r) => r.id));
        message = result.deleted.length
          ? "Đã xoá " + result.deleted.length + " phòng."
          : "Phòng đã được xoá trước đó.";
      } else {
        const invalid = scheduleError(schedule, nowSeconds(), true);
        if (invalid) {
          setError(invalid);
          return;
        }
        await updateSchedule(action.room.id, schedule);
        message = "Đã cập nhật lịch phòng " + code(action.room) + ".";
      }
      close();
      refresh(page, message);
    } catch (e) {
      if (e instanceof RoomError && e.status === 401) expired();
      else setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="room-manager">
      <h1>Phòng đã tạo</h1>
      <div className="manage-tools">
        <button type="button" onClick={() => refresh()}>
          <RefreshCw size={15} /> Làm mới
        </button>
        {!!selected.length && data && (
          <button
            type="button"
            className="danger"
            onClick={() =>
              setAction({
                kind: "delete",
                rooms: data.rooms.filter((r) => selected.includes(r.id)),
              })
            }
          >
            <Trash2 size={16} /> Xoá {selected.length} phòng
          </button>
        )}
      </div>
      {notice && (
        <p className="hint" role="status">
          {notice}
        </p>
      )}
      {!action && error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!data && !error && (
        <div className="checking" role="status">
          <LoaderCircle className="spin" /> Đang tải…
        </div>
      )}
      {data?.rooms.length === 0 && <p className="desc">Bạn chưa tạo phòng nào.</p>}
      <ul className="managed-rooms">
        {data?.rooms.map((r) => {
          const phase = roomPhase(r, now);
          return (
            <li key={r.id}>
              <div className="managed-title">
                <label>
                  <input
                    type="checkbox"
                    checked={selected.includes(r.id)}
                    aria-label={"Chọn phòng " + code(r)}
                    onChange={(e) =>
                      setSelected(
                        e.target.checked
                          ? [...selected, r.id]
                          : selected.filter((id) => id !== r.id),
                      )
                    }
                  />
                  {code(r)}
                </label>
                <span data-phase={phase}>{labels[phase]}</span>
              </div>
              <p className="room-stats">
                Đã nhận {r.limit - r.remaining}/{r.limit} · {formatCurrency(r.min)}
                {r.max !== r.min && " – " + formatCurrency(r.max)}
              </p>
              <p className="room-date">Tạo lúc {displayTime(r.createdAt)}</p>
              <ScheduleSummary schedule={r} />
              <div className="room-controls">
                <a href={roomPath(r.id)}>Vào phòng</a>
                <button
                  aria-label={"Chia sẻ phòng " + code(r)}
                  onClick={() => setAction({ kind: "share", room: r })}
                >
                  <Share2 size={17} />
                </button>
                <button
                  aria-label={"Hẹn giờ phòng " + code(r)}
                  onClick={() => {
                    setSchedule({ opensAt: r.opensAt, closesAt: r.closesAt });
                    setAction({ kind: "edit", room: r });
                  }}
                >
                  <Clock3 size={16} /> Hẹn giờ
                </button>
                <button
                  className="danger"
                  aria-label={"Xoá phòng " + code(r)}
                  onClick={() => setAction({ kind: "delete", rooms: [r] })}
                >
                  <Trash2 size={17} />
                </button>
              </div>
            </li>
          );
        })}
      </ul>
      {data && (page > 1 || data.hasMore) && (
        <div className="manage-tools pagination">
          <button disabled={page === 1} onClick={() => refresh(page - 1)}>
            <ChevronLeft size={16} /> Trước
          </button>
          Trang {page}
          <button disabled={!data.hasMore} onClick={() => refresh(page + 1)}>
            Sau <ChevronRight size={16} />
          </button>
        </div>
      )}
      {action?.kind === "share" && (
        <Sheet
          title="Chia sẻ phòng"
          description="Gửi mã hoặc liên kết cho người nhận."
          onClose={close}
        >
          <ShareRoom id={action.room.id} />
        </Sheet>
      )}
      {action && action.kind !== "share" && (
        <Sheet
          title={action.kind === "delete" ? "Xoá " + action.rooms.length + " phòng?" : "Hẹn giờ"}
          description={
            action.kind === "delete"
              ? "Liên kết sẽ ngừng hoạt động. Tất cả lượt nhận trong các phòng này sẽ bị xoá vĩnh viễn."
              : "Phòng " + code(action.room)
          }
          onClose={close}
          busy={busy}
        >
          {action.kind === "delete" ? (
            <p className="delete-codes">{action.rooms.map(code).join(" · ")}</p>
          ) : (
            <fieldset disabled={busy}>
              <RoomSchedule
                editing
                value={schedule}
                change={(s) => {
                  setSchedule(s);
                  setError("");
                }}
              />
            </fieldset>
          )}
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <button disabled={busy} className="red-button" onClick={confirm}>
            {busy ? "Đang xử lý…" : action.kind === "delete" ? "Xoá vĩnh viễn" : "Lưu lịch"}
          </button>
          <button disabled={busy} className="text-action" onClick={close}>
            Huỷ
          </button>
        </Sheet>
      )}
    </div>
  );
}
