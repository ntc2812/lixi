"use client";

import { Suspense, useEffect, useState, useRef } from "react";
import { useSearchParams } from "next/navigation";
import {
  CircleHelp,
  Share2,
  Ticket,
  LoaderCircle,
  Gift,
  Send,
  HandCoins,
  ScanLine,
  MailOpen,
} from "lucide-react";
import { Header } from "@/components/common/Header";
import { EnvelopeStage } from "@/components/common/EnvelopeStage";
import AddBankAccount from "@/components/common/AddBankAccount";
import { ShareRoom } from "@/components/common/ShareRoom";
import { JoinRoom } from "@/components/common/JoinRoom";
import { Prize } from "@/components/common/Prize";
import { Sheet } from "@/components/ui/dialog";
import { useRoom } from "@/hooks/use-room";
import { KEY_SETTING, SEPARATE_SETTINGS, type Claim } from "@/constants/settings.constant";
import { getItem, setItem, removeItem } from "@/lib/localStorage.helper";
import { type Account, readAccount, banks } from "@/lib/recipient";
import { claimRoom, errorText, RoomError } from "@/lib/rooms";

type Modal = "bank" | "help" | "share" | "prize" | "join" | null;
const LAST_CLAIM = "lixi:last-claim";

function Game({ id }: { id: string }) {
  const { room, notice, notFound, full, sync, retry } = useRoom(id);
  const [modal, setModal] = useState<Modal>(null);
  const [selected, select] = useState(1);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const [account, setAccount] = useState<Account | null>(null);
  const [claim, setClaim] = useState<Claim | null>(null);
  const [error, setError] = useState("");
  const [claimedHere, setClaimedHere] = useState(false);
  const inProgress = useRef(false);
  const hasPrize = !!claim || claimedHere;
  const loading = !!id && !room && !notFound;
  useEffect(() => {
    const saved = readAccount(getItem(KEY_SETTING));
    Promise.resolve().then(() => {
      setAccount(saved);
      if (saved && id) setClaimedHere(getItem(LAST_CLAIM) === id);
    });
  }, [id]);

  function close() {
    setError("");
    setModal(null);
  }
  function forget() {
    setAccount(null);
    setClaim(null);
    setClaimedHere(false);
    setError("");
    removeItem(KEY_SETTING);
    removeItem(LAST_CLAIM);
  }
  function showBank() {
    if (!busy) {
      setError("");
      setModal("bank");
    }
  }
  async function submit(a: Account) {
    if (inProgress.current) return;
    const setting = a.code + SEPARATE_SETTINGS + a.number;
    if (!room) {
      if (!setItem(KEY_SETTING, setting)) {
        setError("Trình duyệt chặn lưu tài khoản. Bạn vẫn có thể nhập khi vào phòng.");
        return;
      }
      if (account?.number !== a.number) removeItem(LAST_CLAIM);
      setAccount(a);
      close();
      return;
    }
    inProgress.current = true;
    setError("");
    setBusy(true);
    try {
      const result = await claimRoom(room.id, a.number);
      sync(result);
      setItem(KEY_SETTING, setting);
      setItem(LAST_CLAIM, room.id);
      setClaim(result);
      setAccount(a);
      setClaimedHere(true);
      setModal(null);
      if (!result.replay && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setOpening(true);
        await new Promise((resolve) => setTimeout(resolve, 680));
        setOpening(false);
      }
      setModal("prize");
    } catch (e) {
      if (e instanceof RoomError && e.status === 409) {
        sync({ ...room, remaining: 0 });
        setError(
          full
            ? "Số này chưa giữ lượt. Hãy kiểm tra lại số tài khoản đã dùng."
            : "Lượt cuối vừa có người nhận.",
        );
      } else setError(errorText(e));
      setModal("bank");
    } finally {
      inProgress.current = false;
      setBusy(false);
    }
  }
  function open(index: number) {
    if (busy || loading) return;
    select(index);
    if (!room) {
      setModal("join");
      return;
    }
    if (!account || !hasPrize) return showBank();
    void submit(account);
  }
  const recipient =
    account &&
    banks.find((bank) => bank.code === account.code)?.shortName +
      " · ••• " +
      account.number.slice(-4);
  const message = notFound
    ? "Không tìm thấy phòng. Hãy nhập lại mã."
    : !id
      ? "Nhập mã từ người tặng để đón lộc đầu năm"
      : hasPrize
        ? "Bạn đã nhận lộc trong phòng này"
        : full
          ? "Phòng đã hết lượt mở"
          : "Chọn một bao lì xì để đón lộc đầu năm";
  return (
    <main className="shell home">
      <Header onAccount={showBank} />
      <section className="hero">
        <div className="heading">
          <h1>Lì Xì Túi Mù</h1>
          <p aria-live="polite">{message}</p>
          {id && !notFound && (
            <div className="counter" role="status">
              <Gift size={16} />
              {room
                ? full
                  ? hasPrize
                    ? "Phòng đã hết lượt"
                    : "Chỉ xem lại được bao đã nhận"
                  : `Còn ${room.remaining}/${room.limit} lượt mở`
                : "Đang kiểm tra phòng…"}
            </div>
          )}
        </div>
        <EnvelopeStage
          selected={selected}
          open={open}
          opening={opening}
          disabled={busy || loading}
          paused={!!modal}
        />
        <div className="actions">
          <button className="gold-button" disabled={busy || loading} onClick={() => open(selected)}>
            {busy || loading ? (
              <LoaderCircle className="spin" size={22} />
            ) : room ? (
              <MailOpen size={22} />
            ) : (
              <Ticket size={22} />
            )}
            {busy
              ? "Đang mở…"
              : loading
                ? "Đang tải…"
                : !room
                  ? "Nhập mã phòng"
                  : hasPrize || full
                    ? "Xem lại lì xì"
                    : "Mở lì xì"}
          </button>
          {notice && !notFound && (
            <button className="connection" onClick={retry}>
              {notice} Thử lại
            </button>
          )}
          <div className="links">
            <button onClick={() => setModal("help")} disabled={busy}>
              <CircleHelp />
              Cách chơi
            </button>
            {room && (
              <button disabled={busy} onClick={() => setModal("share")}>
                <Share2 />
                Chia sẻ
              </button>
            )}
          </div>
        </div>
      </section>
      {modal === "join" && (
        <Sheet
          title="Vào phòng lì xì"
          description="Dùng mã hoặc liên kết bạn nhận được từ người tặng."
          onClose={close}
        >
          <JoinRoom />
        </Sheet>
      )}
      {modal === "bank" && (
        <Sheet
          title={full ? "Xem lại lì xì" : "Tài khoản nhận lì xì"}
          description={
            !room
              ? "Lưu trước tài khoản trên máy này để vào phòng nhanh hơn."
              : full
                ? "Nhập tài khoản đã giữ lượt để xem quà."
                : recipient
                  ? `Đã lưu ${recipient}. Kiểm tra trước khi giữ lượt.`
                  : "Ai gửi trước sẽ giữ lượt trước. Mỗi số tài khoản được nhận một lần."
          }
          busy={busy}
          onClose={close}
        >
          <AddBankAccount
            account={account}
            full={full}
            inRoom={!!room}
            submit={submit}
            forget={forget}
            busy={busy}
            error={error}
          />
        </Sheet>
      )}
      {modal === "help" && (
        <Sheet
          title="Cách chơi"
          description="Mỗi số tài khoản nhận một bao trong phòng."
          onClose={close}
        >
          <ul className="instructions">
            <li>
              <Send />
              <span>
                <b>Vào phòng</b>Mở liên kết từ người tặng hoặc nhập mã phòng gồm 8 ký tự.
              </span>
            </li>
            <li>
              <HandCoins />
              <span>
                <b>Giữ lượt</b>Chọn bao, kiểm tra ngân hàng và gửi số tài khoản. Ai gửi trước nhận
                trước.
              </span>
            </li>
            <li>
              <ScanLine />
              <span>
                <b>Cào và nhận lộc</b>Cào thẻ xem số tiền, rồi đưa mã VietQR cho người tặng quét và
                xác nhận chuyển khoản.
              </span>
            </li>
          </ul>
          <button className="red-button" onClick={close}>
            Đã hiểu
          </button>
        </Sheet>
      )}
      {modal === "share" && room && (
        <Sheet
          title="Chia sẻ phòng"
          description={full ? "Phòng này đã hết lượt mở." : `Phòng còn ${room.remaining} lượt mở.`}
          onClose={close}
        >
          <ShareRoom id={room.id} />
        </Sheet>
      )}
      {modal === "prize" && claim && account && (
        <Prize claim={claim} account={account} onClose={close} />
      )}
    </main>
  );
}

function RoomPage() {
  const id = useSearchParams().get("room") ?? "";
  return <Game key={id} id={id} />;
}
export default function Home() {
  return (
    <Suspense fallback={<Game id="" />}>
      <RoomPage />
    </Suspense>
  );
}
