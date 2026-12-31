"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { Hand } from "lucide-react";

export function ScratchToReveal({
  onComplete,
  children,
}: {
  onComplete: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number; id: number } | null>(null);
  const checked = useRef(0);
  const sample = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const c = ref.current;
    const ctx = c?.getContext("2d", { willReadFrequently: true });
    if (!c || !ctx) return;
    const gold = ctx.createLinearGradient(0, 0, c.width, c.height);
    ["#e69b2f", "#ffe598", "#fff2ba", "#f0b23f", "#feda74"].forEach((v, i) =>
      gold.addColorStop(i / 4, v),
    );
    ctx.fillStyle = gold;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = "rgba(143,67,0,.13)";
    ctx.lineWidth = 1.5;
    for (let y = 0; y < c.height + 24; y += 20) {
      for (let x = y % 40 ? 0 : -20; x < c.width + 20; x += 40) {
        ctx.beginPath();
        ctx.arc(x, y, 20, Math.PI, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineWidth = 87;
    ctx.lineCap = "round";
    ctx.strokeStyle = "black";
  }, []);
  function check(c: HTMLCanvasElement) {
    if (!sample.current) {
      sample.current = document.createElement("canvas");
      sample.current.width = 60;
      sample.current.height = 26;
    }
    const ctx = sample.current.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    ctx.clearRect(0, 0, 60, 26);
    ctx.drawImage(c, 0, 0, 60, 26);
    const pixels = ctx.getImageData(0, 0, 60, 26).data;
    let empty = 0;
    for (let i = 3; i < pixels.length; i += 4) if (pixels[i] < 128) empty++;
    if (empty > 60 * 26 * 0.42) onComplete();
  }
  function draw(e: PointerEvent<HTMLCanvasElement>) {
    const c = e.currentTarget;
    const ctx = c.getContext("2d");
    const prev = last.current;
    if (!ctx || (prev && prev.id !== e.pointerId)) return;
    const r = c.getBoundingClientRect();
    const x = ((e.clientX - r.left) * c.width) / r.width;
    const y = ((e.clientY - r.top) * c.height) / r.height;
    ctx.beginPath();
    ctx.moveTo(prev?.x ?? x, prev?.y ?? y);
    ctx.lineTo(x, y + 0.01);
    ctx.stroke();
    last.current = { x, y, id: e.pointerId };
    if (e.timeStamp - checked.current > 100) {
      checked.current = e.timeStamp;
      check(c);
    }
  }
  return (
    <>
      <div className="scratch" aria-hidden>
        {children}
        <canvas
          width="600"
          height="260"
          ref={ref}
          onPointerDown={(e) => {
            if (!e.isPrimary) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.parentElement?.classList.add("scratching");
            draw(e);
          }}
          onPointerMove={(e) => {
            if (last.current) draw(e);
          }}
          onLostPointerCapture={(e) => {
            last.current = null;
            check(e.currentTarget);
          }}
        />
        <span>
          <Hand size={27} />
          Cào tại đây
        </span>
      </div>
      <button className="text-action" onClick={onComplete}>
        Mở ngay, bỏ qua bước cào
      </button>
    </>
  );
}
