"use client";

import Link from "next/link";
import { Landmark, ArrowLeft } from "lucide-react";

export function Header({ onAccount }: { onAccount?: () => void }) {
  return (
    <header className="header">
      <Link href="/" aria-label="Trang chủ Tết Đinh Mùi 2027" className="brand">
        <svg width="46" height="46" viewBox="0 0 64 64" fill="none" aria-hidden>
          <circle cx="32" cy="32" r="30" stroke="currentColor" strokeWidth="1.4" />
          <g stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M30 23C25 8 7 14 10 28q3 9 10 5c5-4-3-12-4-5M34 23c5-15 23-9 20 5q-3 9-10 5c-5-4 3-12 4-5" />
            <path d="M23 28q9-11 18 0l-3 14-6 7-6-7zM25 38q-9 5-11 0l8-3m17 3q9 5 11 0l-8-3M30 43h4m-6 5 4 6 4-6" />
            <path d="M27 31l2 2m8-2-2 2" />
          </g>
        </svg>
        <span>
          Xuân Đinh Mùi<small>2027</small>
        </span>
      </Link>
      <nav aria-label="Tiện ích">
        {onAccount ? (
          <button className="glass" aria-label="Tài khoản" onClick={onAccount}>
            <Landmark size={18} /> Tài khoản
          </button>
        ) : (
          <Link className="glass" href="/">
            <ArrowLeft size={18} />
            Trang chủ
          </Link>
        )}
      </nav>
    </header>
  );
}
