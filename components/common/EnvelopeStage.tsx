"use client";

import { useRef, useEffect, useState } from "react";
import type { StageState } from "./envelope-scene";

const names = ["Phúc", "Lộc", "Thọ"];

export function EnvelopeStage({
  open,
  selected,
  opening,
  disabled,
  paused,
}: {
  open: (index: number) => void;
  selected: number;
  opening: boolean;
  disabled: boolean;
  paused: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const state = useRef<StageState>({
    hover: -1,
    x: 0,
    y: 0,
    opening: false,
    selected: 1,
    paused: false,
  });
  const [ready, setReady] = useState(false);
  useEffect(() => {
    Object.assign(state.current, { opening, selected, paused });
    state.current.invalidate?.();
  }, [opening, selected, paused]);
  useEffect(() => {
    const el = canvas.current!;
    const abort = new AbortController();
    let cleanup: (() => void) | undefined;
    async function init() {
      const { createScene } = await import("./envelope-scene");
      if (abort.signal.aborted) return;
      cleanup = await createScene(el, state.current, names, abort.signal);
      if (abort.signal.aborted) cleanup?.();
      else setReady(!!cleanup);
    }
    function fallback() {
      cleanup?.();
      cleanup = undefined;
      setReady(false);
    }
    void init().catch(fallback);
    el.addEventListener("webglcontextlost", fallback);
    return () => {
      abort.abort();
      cleanup?.();
      el.removeEventListener("webglcontextlost", fallback);
    };
  }, []);
  return (
    <div
      className={`stage${ready ? " ready" : ""}${paused ? " paused" : ""}`}
      onPointerMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        state.current.x = (e.clientX - r.left) / r.width - 0.5;
        state.current.y = (e.clientY - r.top) / r.height - 0.5;
      }}
      onPointerLeave={() => Object.assign(state.current, { x: 0, y: 0, hover: -1 })}
    >
      <div className="glow" aria-hidden />
      {names.map((name, i) => (
        <button
          key={name}
          className={`packet packet-${i}`}
          disabled={disabled}
          onPointerEnter={() => {
            state.current.hover = i;
          }}
          onPointerLeave={() => {
            state.current.hover = -1;
          }}
          onFocus={() => {
            state.current.hover = i;
          }}
          onBlur={() => {
            state.current.hover = -1;
          }}
          onClick={() => open(i)}
          aria-label={`Mở bao ${name}`}
        >
          <span aria-hidden>{name}</span>
        </button>
      ))}
      <canvas aria-hidden ref={canvas} />
      <div className="dust" aria-hidden>
        {Array.from({ length: 30 }, (_, i) => (
          <i
            key={i}
            style={{
              left: ((i * 47.12) % 97) + "%",
              top: ((i * 23.77) % 96) + "%",
              animationDelay: -i * 0.27 + "s",
            }}
          />
        ))}
      </div>
    </div>
  );
}
