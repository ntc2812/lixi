"use client";

import { useState } from "react";
import Image from "next/image";
import { Check, Copy, LoaderCircle, RotateCw } from "lucide-react";
import { type Account, banks, quickLink } from "@/lib/recipient";
import { formatCurrency } from "@/lib/price.helper";
import { ScratchToReveal } from "../ui/scratch-to-reveal";
import { Sheet } from "../ui/dialog";
import type { Claim } from "@/constants/settings.constant";

export function Prize({
  claim,
  account,
  onClose,
}: {
  claim: Claim;
  account: Account;
  onClose: () => void;
}) {
  const [shown, setShown] = useState(claim.replay);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [attempt, retry] = useState(0);
  const [copy, setCopy] = useState("");
  const bank = banks.find((b) => b.code === account.code)!;
  const amount = (
    <strong className={claim.money >= 10000000 ? "prize-value long-amount" : "prize-value"}>
      {formatCurrency(claim.money)}
    </strong>
  );
  async function copyAccount() {
    try {
      await navigator.clipboard.writeText(account.number);
      setCopy("Đã sao chép số tài khoản");
    } catch {
      setCopy("Nhấn giữ số tài khoản để sao chép.");
    }
  }
  return (
    <Sheet
      title={shown ? "Lộc đầu năm" : "Đã giữ lượt cho bạn!"}
      description={
        shown
          ? "Chúc bạn năm mới an khang, vạn sự như ý!"
          : "Cào lớp nhũ vàng để xem số tiền lì xì."
      }
      onClose={onClose}
    >
      {!shown ? (
        <ScratchToReveal onComplete={() => setShown(true)}>{amount}</ScratchToReveal>
      ) : (
        <div className="prize">
          <div aria-live="polite">{amount}</div>
          {!claim.replay && (
            <div aria-hidden className="confetti">
              {Array.from({ length: 24 }, (_, i) => (
                <i key={i} style={{ transform: `rotate(${i * 15}deg)` }} />
              ))}
            </div>
          )}
          <div className="qr">
            {status === "loading" && <LoaderCircle className="spin" aria-label="Đang tải VietQR" />}
            {status === "error" ? (
              <button
                className="retry"
                onClick={() => {
                  retry(attempt + 1);
                  setStatus("loading");
                }}
              >
                <RotateCw size={19} /> Tải lại mã QR
              </button>
            ) : (
              <Image
                key={attempt}
                unoptimized
                width={228}
                height={228}
                alt="Mã VietQR nhận lì xì"
                src={quickLink(account, claim.money)}
                loading="eager"
                referrerPolicy="no-referrer"
                onLoad={() => setStatus("ready")}
                onError={() => setStatus("error")}
              />
            )}
          </div>
          <p className="bank-name">{bank.shortName}</p>
          <div className="number-line">
            <span>{account.number}</span>
            <button aria-label="Sao chép số tài khoản" onClick={copyAccount}>
              {copy.startsWith("Đã") ? <Check size={18} /> : <Copy size={18} />}
            </button>
          </div>
          <p role="status" className="hint">
            {copy ||
              (status === "error"
                ? "Chưa tải được VietQR. Bạn có thể sao chép số tài khoản."
                : "Đưa mã này cho người lì xì quét để chuyển tiền.")}
          </p>
          <button className="red-button" onClick={onClose}>
            Xong
          </button>
        </div>
      )}
    </Sheet>
  );
}
