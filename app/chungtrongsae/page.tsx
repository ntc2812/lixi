"use client";

import { useEffect, useState } from "react";
import { Minus, Plus, Users, LoaderCircle, LockKeyhole, LogOut } from "lucide-react";
import {
  ADMIN_KEY_MAX_LENGTH,
  ADMIN_KEY_MIN_LENGTH,
  DEFAULTS,
  ROOM_SETTINGS,
  settingsError,
  type Room,
} from "@/constants/settings.constant";
import { setItem } from "@/lib/localStorage.helper";
import { newRoom, roomPath, errorText, savedSettings, checkOwner, RoomError } from "@/lib/rooms";
import { formatCurrency } from "@/lib/price.helper";
import { Header } from "@/components/common/Header";
import { ShareRoom } from "@/components/common/ShareRoom";

function AmountInput({
  label,
  value,
  change,
}: {
  label: string;
  value: number;
  change: (n: number) => void;
}) {
  return (
    <label>
      {label}
      <span className="vnd">
        <input
          inputMode="numeric"
          autoComplete="off"
          value={value ? value.toLocaleString("vi-VN") : ""}
          onChange={(e) => change(Number(e.target.value.replace(/\D/g, "").slice(0, 7)))}
        />
        <span>đ</span>
      </span>
    </label>
  );
}

export default function Setup() {
  const [settings, setSettings] = useState(DEFAULTS);
  const [room, setRoom] = useState<Room | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { min, max, limit } = settings;
  const [owner, setOwner] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    checkOwner()
      .then(({ owner }) => {
        if (!active) return;
        setOwner(owner);
        setSettings(savedSettings());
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
      setOwner(result.owner);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  }
  function update(patch: Partial<typeof settings>) {
    setSettings((prev) => ({ ...prev, ...patch }));
    setError("");
  }
  async function create() {
    if (busy) return;
    const invalid = settingsError(settings);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    try {
      const result = await newRoom(settings);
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
                void authorize({ key: String(new FormData(e.currentTarget).get("key")).trim() });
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
              <h1>{room ? "Phòng đã sẵn sàng" : "Tạo phòng lì xì"}</h1>
              {room ? (
                <div className="created">
                  <p className="desc">
                    {room.limit} lượt mở · {formatCurrency(min)}
                    {min !== max && " – " + formatCurrency(max)}
                  </p>
                  <ShareRoom id={room.id} />
                  <a className="join" href={roomPath(room.id)}>
                    Vào phòng
                  </a>
                  <button className="text-action" onClick={() => setRoom(null)}>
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
                  <p className="desc">
                    Mỗi tài khoản nhận một bao ngẫu nhiên trong khoảng bạn chọn.
                  </p>
                  <fieldset disabled={busy}>
                    <div className="range">
                      <AmountInput
                        label="Tối thiểu"
                        value={min}
                        change={(min) => update({ min })}
                      />
                      <AmountInput label="Tối đa" value={max} change={(max) => update({ max })} />
                    </div>
                    <p className="hint">Từ 10.000 đến 500.000 đ, mỗi bước 1.000 đ.</p>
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
                            update({ limit: Number(e.target.value.replace(/\D/g, "").slice(0, 5)) })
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
                    {!settingsError(settings) && (
                      <div className="budget" aria-live="polite">
                        Tổng tiền nếu mở hết
                        <b>
                          {formatCurrency(min * limit)}
                          {min !== max && " – " + formatCurrency(max * limit)}
                        </b>
                      </div>
                    )}
                  </fieldset>
                  {error && (
                    <p className="error" role="alert">
                      {error}
                    </p>
                  )}
                  <button className="red-button" disabled={busy}>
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
