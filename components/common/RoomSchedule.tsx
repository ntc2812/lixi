"use client";

import { Clock3, ChevronDown, X } from "lucide-react";
import { useState } from "react";
import {
  displayTime,
  fromVietnamInput,
  noSchedule,
  nowSeconds,
  toVietnamInput,
  type Schedule,
} from "@/lib/schedule";

export function ScheduleSummary({ schedule }: { schedule: Schedule }) {
  return (
    <span className="schedule-summary">
      {schedule.opensAt && <span>Mở lúc {displayTime(schedule.opensAt)}</span>}
      {schedule.closesAt && <span>Đóng lúc {displayTime(schedule.closesAt)}</span>}
    </span>
  );
}

export function RoomSchedule({
  value,
  change,
  editing = false,
}: {
  value: Schedule;
  change: (value: Schedule) => void;
  editing?: boolean;
}) {
  const active = !!(value.opensAt || value.closesAt);
  const [expanded, setExpanded] = useState(editing || active);
  return (
    <div className="schedule">
      {!editing && (
        <button
          className="schedule-toggle"
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <Clock3 size={18} /> Hẹn giờ
          <span>{active ? "Đã đặt lịch" : "Mở ngay"}</span>
          <ChevronDown size={17} />
        </button>
      )}
      {expanded ? (
        <div className="schedule-fields">
          <p className="hint">
            Giờ Việt Nam (UTC+7). Bỏ trống giờ mở để mở ngay, giờ đóng để không giới hạn thời gian.
          </p>
          {(["opensAt", "closesAt"] as const).map((key) => (
            <div key={key} className="schedule-input">
              <label htmlFor={key}>{key === "opensAt" ? "Mở lúc" : "Đóng lúc"}</label>
              <input
                type="datetime-local"
                id={key}
                value={toVietnamInput(value[key])}
                onChange={(e) => change({ ...value, [key]: fromVietnamInput(e.target.value) })}
              />
              {value[key] && (
                <button
                  type="button"
                  aria-label={key === "opensAt" ? "Bỏ giờ mở" : "Bỏ giờ đóng"}
                  onClick={() => change({ ...value, [key]: null })}
                >
                  <X size={16} />
                </button>
              )}
            </div>
          ))}
          <p className="hint">Đóng sau khi mở</p>
          <div className="presets">
            {[
              [15, "15 phút"],
              [60, "1 giờ"],
              [1440, "1 ngày"],
            ].map(([minutes, label]) => (
              <button
                type="button"
                key={minutes}
                onClick={() => {
                  const start = Math.max(nowSeconds(), value.opensAt ?? 0);
                  change({ ...value, closesAt: Math.ceil(start / 60) * 60 + Number(minutes) * 60 });
                }}
              >
                +{label}
              </button>
            ))}
          </div>
          {active && (
            <button type="button" className="clear-schedule" onClick={() => change(noSchedule)}>
              Bỏ hẹn giờ
            </button>
          )}
        </div>
      ) : (
        active && <ScheduleSummary schedule={value} />
      )}
    </div>
  );
}
