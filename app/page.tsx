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
  Clock3,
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
import { countdown, displayTime } from "@/lib/schedule";

type Modal = "bank" | "save" | "help" | "share" | "prize" | "join" | null;
const LAST_CLAIM = "lixi:last-claim";

function Game({ id }: { id: string }) {
  const { room, notice, notFound, phase, secondsLeft, sync, retry, missing } = useRoom(id);
  const waiting = phase === "waiting";
  const closed = phase === "closed";
  const replayOnly = closed || phase === "full";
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
      setModal(!room || waiting ? "save" : "bank");
    }
  }
  async function submit(a: Account) {
    if (inProgress.current) return;
    const setting = a.code + SEPARATE_SETTINGS + a.number;
    if (modal === "save") {
      if (!setItem(KEY_SETTING, setting)) {
        setError("Trình duyệt chặn lưu tài khoản. Bạn vẫn có thể nhập khi vào phòng.");
        return;
      }
      if (account?.number !== a.number) removeItem(LAST_CLAIM);
      setAccount(a);
      close();
      return;
    }
    if (!room) return close();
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
      if (e instanceof RoomError && e.status === 404) {
        missing();
        close();
        return;
      }
      if (e instanceof RoomError && (e.status === 403 || e.status === 410 || e.status === 409)) {
        retry();
        setError(
          replayOnly
            ? "Số này chưa giữ lượt. Hãy kiểm tra lại số tài khoản đã dùng."
            : e.status === 409
              ? "Lượt cuối vừa có người nhận."
              : e.message,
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
    if (waiting) return showBank();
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
      : waiting && room?.opensAt
        ? "Mở lúc " + displayTime(room.opensAt) + " (giờ Việt Nam)"
        : closed
          ? "Phòng đã hết giờ nhận lì xì"
          : hasPrize
            ? "Bạn đã nhận lộc trong phòng này"
            : replayOnly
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
            <div className="counter">
              {waiting || closed ? <Clock3 size={16} /> : <Gift size={16} />}
              {waiting && secondsLeft !== null
                ? "Mở sau " + countdown(secondsLeft)
                : room
                  ? replayOnly
                    ? hasPrize
                      ? "Bạn có thể xem lại bao đã nhận"
                      : "Chỉ xem lại được bao đã nhận"
                    : `Còn ${room.remaining}/${room.limit} lượt mở`
                  : "Đang kiểm tra phòng…"}
              {!waiting && secondsLeft !== null && <span>· Đóng sau {countdown(secondsLeft)}</span>}
            </div>
          )}
        </div>
        <EnvelopeStage
          selected={selected}
          open={open}
          opening={opening}
          disabled={busy || loading || waiting}
          paused={!!modal}
        />
        <div className="actions">
          <button className="gold-button" disabled={busy || loading} onClick={() => open(selected)}>
            {busy || loading ? (
              <LoaderCircle className="spin" size={22} />
            ) : waiting ? (
              <Clock3 size={22} />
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
                  : waiting
                    ? account
                      ? "Tài khoản đã lưu"
                      : "Lưu trước tài khoản"
                    : hasPrize || replayOnly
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
      {((modal === "bank" && room) || modal === "save") && (
        <Sheet
          title={replayOnly && modal === "bank" ? "Xem lại lì xì" : "Tài khoản nhận lì xì"}
          description={
            !room || modal === "save"
              ? "Lưu tài khoản trên máy này để nhập nhanh hơn. Thao tác này chưa giữ lượt."
              : replayOnly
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
            full={replayOnly}
            inRoom={!!room && modal === "bank"}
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
          description={
            closed
              ? "Phòng này đã hết giờ."
              : waiting && room.opensAt
                ? "Mở lúc " + displayTime(room.opensAt) + " (giờ Việt Nam)"
                : replayOnly
                  ? "Phòng này đã hết lượt mở."
                  : `Phòng còn ${room.remaining} lượt mở.`
          }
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
