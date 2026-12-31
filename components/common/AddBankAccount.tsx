"use client";
import { useState } from "react";
import { Landmark, ChevronDown, LoaderCircle } from "lucide-react";
import { banks, type Account } from "@/lib/recipient";
import { validAccount } from "@/constants/settings.constant";

const common = ["VCB", "MB", "BIDV", "TCB", "ACB", "ICB", "VBA", "VPB", "TPB", "STB"];
const favorites = common.map((code) => banks.find((b) => b.code === code)!);

export default function AddBankAccount({
  account,
  submit,
  forget,
  busy,
  full,
  inRoom,
  error,
}: {
  account: Account | null;
  submit: (a: Account) => void;
  forget: () => void;
  busy: boolean;
  full: boolean;
  inRoom: boolean;
  error: string;
}) {
  const [code, setCode] = useState(account?.code ?? "");
  const [number, setNumber] = useState(account?.number ?? "");
  const [dirty, setDirty] = useState(false);
  const valid = !!code && validAccount(number);
  const options = (list: typeof banks) =>
    list.map((b) => (
      <option key={b.code} value={b.code}>
        {b.shortName}
        {b.code.toLowerCase() !== b.shortName.toLowerCase() ? " · " + b.code : ""}
      </option>
    ));
  return (
    <form
      className="bank-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (valid && !busy) submit({ code, number });
      }}
    >
      <label>
        Ngân hàng
        <span className="select-wrap">
          <Landmark size={19} />
          <select required value={code} disabled={busy} onChange={(e) => setCode(e.target.value)}>
            <option value="" disabled>
              Chọn ngân hàng
            </option>
            <optgroup label="Thường dùng">{options(favorites)}</optgroup>
            <optgroup label="Ngân hàng và ví khác">
              {options(banks.filter((b) => !common.includes(b.code)))}
            </optgroup>
          </select>
          <ChevronDown size={18} />
        </span>
      </label>
      <label>
        Số tài khoản
        <input
          name="accountNumber"
          autoComplete="off"
          required
          type="text"
          inputMode="numeric"
          spellCheck={false}
          placeholder="Nhập số tài khoản"
          value={number}
          disabled={busy}
          onChange={(e) => {
            setNumber(e.target.value.replace(/\s/g, ""));
            setDirty(true);
          }}
        />
      </label>
      {dirty && number && !validAccount(number) && (
        <p className="error" role="alert">
          Chỉ dùng chữ không dấu hoặc số, tối đa 19 ký tự.
        </p>
      )}
      <p className="hint">
        {inRoom
          ? "Máy này sẽ lưu tài khoản. VietQR nhận thông tin khi bạn xem mã chuyển tiền."
          : "Khi nhận lì xì, bạn vẫn có thể đổi tài khoản."}
      </p>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="red-button" disabled={!valid || busy}>
        {busy ? (
          <>
            <LoaderCircle className="spin" size={20} /> Đang kiểm tra…
          </>
        ) : !inRoom ? (
          "Lưu tài khoản"
        ) : full ? (
          "Xem lại lì xì"
        ) : (
          "Giữ lượt và mở bao"
        )}
      </button>
      {account && (
        <button
          className="text-action"
          disabled={busy}
          type="button"
          onClick={() => {
            forget();
            setCode("");
            setNumber("");
          }}
        >
          Xóa tài khoản đã lưu
        </button>
      )}
    </form>
  );
}
