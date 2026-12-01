"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import styles from "@/app/dashboard.module.css";

type ModernDatePickerProps = {
  dateStart: string; // YYYY-MM-DD or ""
  dateEnd: string;   // YYYY-MM-DD or ""
  onChange: (start: string, end: string) => void;
};

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const SHORT_MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

function toYMD(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function fmtDisplay(ymd: string): string {
  if (!ymd) return "Select date";
  const [y, m, d] = ymd.split("-").map(Number);
  if (!y || !m || !d) return "Select date";
  return `${String(d).padStart(2, "0")} ${SHORT_MONTHS[m - 1]} ${y}`;
}

export default function ModernDatePicker({ dateStart, dateEnd, onChange }: ModernDatePickerProps) {
  const [open, setOpen] = useState(false);
  const [activeField, setActiveField] = useState<"start" | "end">("start");
  const containerRef = useRef<HTMLDivElement>(null);

  const initialDate = useMemo(() => {
    const ref = dateStart || dateEnd;
    if (ref) {
      const [y, m] = ref.split("-").map(Number);
      if (y && m) return new Date(y, m - 1, 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  }, [dateStart, dateEnd]);

  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());

  useEffect(() => {
    if (open) {
      setViewYear(initialDate.getFullYear());
      setViewMonth(initialDate.getMonth());
    }
  }, [open, initialDate]);

  useEffect(() => {
    if (!open) return;
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (string | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
    }
    return cells;
  }, [viewYear, viewMonth]);

  const prevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleDayClick = (ymd: string) => {
    if (activeField === "start") {
      if (dateEnd && ymd > dateEnd) {
        onChange(ymd, "");
      } else {
        onChange(ymd, dateEnd);
      }
      setActiveField("end");
    } else {
      if (dateStart && ymd < dateStart) {
        onChange(ymd, dateStart);
      } else {
        onChange(dateStart, ymd);
      }
      setOpen(false);
    }
  };

  const applyPreset = (type: "today" | "7d" | "thisMonth" | "lastMonth" | "clear") => {
    const now = new Date();
    if (type === "clear") {
      onChange("", "");
      setOpen(false);
      return;
    }
    if (type === "today") {
      const t = toYMD(now);
      onChange(t, t);
      setOpen(false);
      return;
    }
    if (type === "7d") {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);
      onChange(toYMD(start), toYMD(now));
      setOpen(false);
      return;
    }
    if (type === "thisMonth") {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
      onChange(toYMD(start), toYMD(end));
      setOpen(false);
      return;
    }
    if (type === "lastMonth") {
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      onChange(toYMD(start), toYMD(end));
      setOpen(false);
    }
  };

  const openFor = (field: "start" | "end") => {
    setActiveField(field);
    setOpen(true);
  };

  return (
    <div className={styles.datePickerWrap} ref={containerRef}>
      <div className={styles.dateRangeBox}>
        <button
          type="button"
          onClick={() => openFor("start")}
          className={`${styles.dateTriggerBtn} ${open && activeField === "start" ? styles.dateTriggerActive : ""}`}
        >
          <Calendar size={13} className={styles.dateTriggerIcon} />
          <span className={styles.dateRangeLabel}>From:</span>
          <span className={dateStart ? styles.dateValueText : styles.datePlaceholderText}>
            {fmtDisplay(dateStart)}
          </span>
        </button>

        <span className={styles.dateRangeSep}>→</span>

        <button
          type="button"
          onClick={() => openFor("end")}
          className={`${styles.dateTriggerBtn} ${open && activeField === "end" ? styles.dateTriggerActive : ""}`}
        >
          <Calendar size={13} className={styles.dateTriggerIcon} />
          <span className={styles.dateRangeLabel}>To:</span>
          <span className={dateEnd ? styles.dateValueText : styles.datePlaceholderText}>
            {fmtDisplay(dateEnd)}
          </span>
        </button>

        {(dateStart || dateEnd) && (
          <button
            type="button"
            onClick={() => onChange("", "")}
            className={styles.dateClearBtn}
            title="Clear date range"
            aria-label="Clear date range"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {open && (
        <div className={styles.datePopover}>
          <div className={styles.datePopoverTabs}>
            <button
              type="button"
              onClick={() => setActiveField("start")}
              className={`${styles.dateTabBtn} ${activeField === "start" ? styles.dateTabActive : ""}`}
            >
              From: {fmtDisplay(dateStart)}
            </button>
            <button
              type="button"
              onClick={() => setActiveField("end")}
              className={`${styles.dateTabBtn} ${activeField === "end" ? styles.dateTabActive : ""}`}
            >
              To: {fmtDisplay(dateEnd)}
            </button>
          </div>

          <div className={styles.dateCalHeader}>
            <button type="button" onClick={prevMonth} className={styles.dateNavBtn} aria-label="Previous month">
              <ChevronLeft size={16} />
            </button>
            <span className={styles.dateCalTitle}>
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <button type="button" onClick={nextMonth} className={styles.dateNavBtn} aria-label="Next month">
              <ChevronRight size={16} />
            </button>
          </div>

          <div className={styles.dateWeekRow}>
            {WEEKDAYS.map((w) => (
              <div key={w} className={styles.dateWeekday}>
                {w}
              </div>
            ))}
          </div>

          <div className={styles.dateGrid}>
            {calendarDays.map((ymd, i) => {
              if (!ymd) return <div key={`empty-${i}`} className={styles.dateEmptyCell} />;
              const isStart = ymd === dateStart;
              const isEnd = ymd === dateEnd;
              const inRange = Boolean(dateStart && dateEnd && ymd > dateStart && ymd < dateEnd);
              const isToday = ymd === toYMD(new Date());

              return (
                <button
                  key={ymd}
                  type="button"
                  onClick={() => handleDayClick(ymd)}
                  className={[
                    styles.dateDayBtn,
                    isStart || isEnd ? styles.dateDaySelected : "",
                    inRange ? styles.dateDayInRange : "",
                    isToday && !isStart && !isEnd ? styles.dateDayToday : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  {parseInt(ymd.slice(8, 10), 10)}
                </button>
              );
            })}
          </div>

          <div className={styles.datePresets}>
            <button type="button" onClick={() => applyPreset("today")} className={styles.datePresetBtn}>
              Today
            </button>
            <button type="button" onClick={() => applyPreset("7d")} className={styles.datePresetBtn}>
              Last 7d
            </button>
            <button type="button" onClick={() => applyPreset("thisMonth")} className={styles.datePresetBtn}>
              This Month
            </button>
            <button type="button" onClick={() => applyPreset("lastMonth")} className={styles.datePresetBtn}>
              Last Month
            </button>
            <button type="button" onClick={() => applyPreset("clear")} className={styles.datePresetClear}>
              Clear
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
