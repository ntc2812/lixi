"use client";

import { useCallback, useEffect, useState } from "react";
import { Minus, Plus, Users, LoaderCircle, LockKeyhole, LogOut } from "lucide-react";
import {
  ADMIN_KEY_MAX_LENGTH,
  ADMIN_KEY_MIN_LENGTH,
  DEFAULTS,
  prizeSteps,
  rangeError,
  ROOM_SETTINGS,
  settingsError,
  type Room,
} from "@/constants/settings.constant";
import { setItem } from "@/lib/localStorage.helper";
import { newRoom, roomPath, errorText, savedSettings, checkOwner, RoomError } from "@/lib/rooms";
import { formatCurrency } from "@/lib/price.helper";
import { Header } from "@/components/common/Header";
import { ShareRoom } from "@/components/common/ShareRoom";
import { RoomManager } from "@/components/common/RoomManager";
import { RoomSchedule, ScheduleSummary } from "@/components/common/RoomSchedule";
import { noSchedule, nowSeconds, scheduleError } from "@/lib/schedule";

function AmountInput({
  label,
  value,
  change,
  money = true,
}: {
  label: string;
  value: number;
  change: (n: number) => void;
  money?: boolean;
}) {
  return (
    <label className={value >= 10000000 ? "wide-amount" : undefined}>
      {label}
      <span className="vnd">
        <input
          inputMode="numeric"
          aria-label={label}
          autoComplete="off"
          onBlur={(e) => e.target.setCustomValidity("")}
          value={value ? value.toLocaleString("vi-VN") : ""}
          onChange={(e) => {
            const raw = e.target.value;
            const digits = raw.replace(/[.\s]/g, "");
            if (!/^\d{0,13}$/.test(digits)) {
              e.target.setCustomValidity("Chỉ nhập số nguyên dương, tối đa 13 chữ số.");
              e.target.reportValidity();
              return;
            }
            e.target.setCustomValidity("");
            change(Number(digits));
          }}
        />
        {money && <span aria-hidden>đ</span>}
      </span>
    </label>
  );
}

function PrizePreview({ min, step, count }: { min: number; step: number; count: number }) {
  const indexes = count <= 3 ? Array.from({ length: count + 1 }, (_, i) => i) : [0, 1, null, count];
  return (
    <p className="hint prize-preview" aria-live="polite">
      <b>{count === 0 ? "Cố định" : (count + 1).toLocaleString("vi-VN") + " mức"}</b>
      {" · "}
      {indexes
        .map((i) => (i === null ? "…" : (min + i * step).toLocaleString("vi-VN")))
        .join(", ")}{" "}
      đ
    </p>
  );
}

export default function Setup() {
  const [draft, setDraft] = useState(DEFAULTS);
  const [enteredCount, setEnteredCount] = useState<number | null>(null);
  const [room, setRoom] = useState<Room | null>(null);
  const [schedule, setSchedule] = useState(noSchedule);
  const [managing, setManaging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { min, max, limit } = draft;
  const { step, count } = prizeSteps(draft, enteredCount);
  const settings = { ...draft, step };
  const fixed = min > 0 && min === max;
  const issue =
    rangeError(settings) ||
    (enteredCount !== null && !fixed && !step
      ? "Nhập số bước dương sao cho mỗi bước là một số đồng nguyên."
      : settingsError(settings));
  const [owner, setOwner] = useState<boolean | null>(null);
  const expired = useCallback(() => {
    setOwner(false);
    setManaging(false);
    setError("Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.");
  }, []);
  useEffect(() => {
    let active = true;
    checkOwner()
      .then(({ owner }) => {
        if (!active) return;
        setOwner(owner);
        setDraft(savedSettings());
      })
      .catch((e) => {
        if (active) {
          setOwner(false);
          setError(errorText(e));
        }
      });
    return () => {
      active = false;
    };
  }, []);
  async function authorize(data: { key: string } | { logout: true }) {
    setBusy(true);
    setError("");
    try {
      const result = await checkOwner(data);
      setRoom(null);
      setManaging(false);
      setSchedule(noSchedule);
      setOwner(result.owner);
      if (result.owner) {
        setDraft(savedSettings());
        setEnteredCount(null);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function update(patch: Partial<typeof settings>) {
    if (patch.step !== undefined) setEnteredCount(null);
    setDraft((prev) => ({ ...prev, ...patch }));
    setError("");
  }
  async function create() {
    if (busy) return;
    if (issue) return;
    const invalid = scheduleError(schedule, nowSeconds());
    if (invalid) return setError(invalid);
    setError("");
    setBusy(true);
    try {
      const result = await newRoom(settings, schedule);
      setItem(ROOM_SETTINGS, settings);
      setRoom(result);
    } catch (e) {
      if (e instanceof RoomError && e.status === 401) setOwner(false);
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="shell setup">
      <Header />
      <div className="setup-body">
        <section className="panel settings">
          {owner === null ? (
            <div className="checking" role="status">
              <LoaderCircle className="spin" /> Đang kiểm tra quyền…
            </div>
          ) : !owner ? (
            <form
              className="login"
              onSubmit={(e) => {
                e.preventDefault();
                void authorize({
                  key: String(new FormData(e.currentTarget).get("key")).trim(),
                });
              }}
            >
              <LockKeyhole aria-hidden size={27} />
              <h1>Phòng của bạn</h1>
              <p className="desc">Chỉ chủ phòng mới có thể tạo phòng và đặt mức lì xì.</p>
              <label>
                Khóa quản trị
                <input
                  name="key"
                  type="password"
                  placeholder="Nhập khóa quản trị"
                  minLength={ADMIN_KEY_MIN_LENGTH}
                  maxLength={ADMIN_KEY_MAX_LENGTH}
                  autoComplete="current-password"
                  required
                />
              </label>
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
              <button className="red-button" disabled={busy}>
                {busy ? "Đang đăng nhập…" : "Đăng nhập"}
              </button>
            </form>
          ) : (
            <>
              <nav className="admin-tabs" aria-label="Quản trị phòng">
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={!managing}
                  onClick={() => {
                    setManaging(false);
                    setError("");
                  }}
                >
                  Tạo phòng
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-pressed={managing}
                  onClick={() => {
                    setManaging(true);
                    setRoom(null);
                    setError("");
                  }}
                >
                  Phòng đã tạo
                </button>
              </nav>
              {managing ? (
                <RoomManager expired={expired} />
              ) : (
                <>
                  <h1>{room ? "Phòng đã sẵn sàng" : "Tạo phòng lì xì"}</h1>
                  {room ? (
                    <div className="created">
                      <p className="desc">
                        {room.limit} lượt mở · {formatCurrency(min)}
                        {min !== max && " – " + formatCurrency(max)}
                        {!fixed && (
                          <>
                            <br />
                            {count.toLocaleString("vi-VN")} bước · {formatCurrency(step)} mỗi bước
                          </>
                        )}
                      </p>
                      <ScheduleSummary schedule={room} />
                      <ShareRoom id={room.id} />
                      <a className="join" href={roomPath(room.id)}>
                        Vào phòng
                      </a>
                      <button
                        className="text-action"
                        onClick={() => {
                          setRoom(null);
                          setSchedule(noSchedule);
                        }}
                      >
                        Tạo phòng khác
                      </button>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        create();
                      }}
                    >
                      <p className="desc">Nhập hai mức bằng nhau để tặng số tiền cố định.</p>
                      <fieldset disabled={busy}>
                        <div className="range">
                          <AmountInput
                            label="Tối thiểu"
                            value={min}
                            change={(min) => update({ min })}
                          />
                          <AmountInput
                            label="Tối đa"
                            value={max}
                            change={(max) => update({ max })}
                          />
                        </div>
                        <div className="presets">
                          {[
                            [10, 50],
                            [20, 100],
                            [50, 200],
                          ].map(([a, b]) => (
                            <button
                              type="button"
                              aria-pressed={min === a * 1000 && max === b * 1000}
                              key={a}
                              onClick={() => update({ min: a * 1000, max: b * 1000 })}
                            >
                              {a}k – {b}k
                            </button>
                          ))}
                        </div>
                        {!fixed && (
                          <div className="range">
                            <AmountInput
                              label="Bước tiền"
                              value={step}
                              change={(step) => update({ step })}
                            />
                            <AmountInput
                              label="Số bước"
                              money={false}
                              value={count}
                              change={(value) => {
                                setEnteredCount(value);
                                setError("");
                              }}
                            />
                          </div>
                        )}
                        {issue ? (
                          <p className="error prize-preview" role="status">
                            {issue}
                          </p>
                        ) : (
                          <PrizePreview min={min} step={step} count={count} />
                        )}
                        <div className="limit">
                          <label htmlFor="slots">
                            <Users size={18} /> Số lượt mở
                          </label>
                          <div className="stepper">
                            <button
                              type="button"
                              aria-label="Giảm số lượt"
                              disabled={limit <= 1}
                              onClick={() => update({ limit: limit - 1 })}
                            >
                              <Minus size={17} />
                            </button>
                            <input
                              inputMode="numeric"
                              id="slots"
                              value={limit || ""}
                              onChange={(e) =>
                                update({
                                  limit: Number(e.target.value.replace(/\D/g, "").slice(0, 5)),
                                })
                              }
                            />
                            <button
                              type="button"
                              aria-label="Tăng số lượt"
                              disabled={limit >= 10000}
                              onClick={() => update({ limit: limit + 1 })}
                            >
                              <Plus size={17} />
                            </button>
                          </div>
                        </div>
                        <p className="hint">Mỗi số tài khoản giữ một lượt, theo thứ tự gửi.</p>
                        <RoomSchedule
                          value={schedule}
                          change={(s) => {
                            setSchedule(s);
                            setError("");
                          }}
                        />
                        {!issue && (
                          <div className="budget" aria-live="polite">
                            Tổng tiền nếu mở hết
                            <b>
                              {formatCurrency(BigInt(min) * BigInt(limit))}
                              {min !== max && " – " + formatCurrency(BigInt(max) * BigInt(limit))}
                            </b>
                          </div>
                        )}
                      </fieldset>
                      {error && (
                        <p className="error" role="alert">
                          {error}
                        </p>
                      )}
                      <button className="red-button" disabled={busy || !!issue}>
                        {busy ? (
                          <>
                            <LoaderCircle className="spin" size={20} />
                            Đang tạo…
                          </>
                        ) : (
                          "Tạo phòng"
                        )}
                      </button>
                    </form>
                  )}
                </>
              )}
              <button
                className="text-action logout"
                onClick={() => authorize({ logout: true })}
                disabled={busy}
              >
                <LogOut size={16} />
                Đăng xuất
              </button>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
