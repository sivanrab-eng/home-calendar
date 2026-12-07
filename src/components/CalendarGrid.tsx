import { useState } from "react";
import {
  DAY_NAMES_HE,
  getStatusLabel,
  type AvailabilityStatus,
  type ComputedDay,
} from "@/lib/availability";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

interface CalendarGridProps {
  days: ComputedDay[];
  weeksToDisplay: number;
  activeFilter: AvailabilityStatus | null;
  girlName: string;
  boyName: string;
  onCycleDay: (day: ComputedDay) => void;
  onSetDayStatus: (dateISO: string, status: AvailabilityStatus) => void;
}

const STATUS_STYLES: Record<AvailabilityStatus, string> = {
  girl_free: "bg-girl-bg border-girl-border text-girl-fg",
  boy_free: "bg-boy-bg border-boy-border text-boy-fg",
  both_free: "bg-both-free border-girl-border/80 text-foreground",
  busy: "bg-busy-bg border-busy-border text-busy-fg",
};

const ALL_STATUSES: AvailabilityStatus[] = ["both_free", "girl_free", "boy_free", "busy"];

export function CalendarGrid({
  days,
  weeksToDisplay,
  activeFilter,
  girlName,
  boyName,
  onCycleDay,
  onSetDayStatus,
}: CalendarGridProps) {
  const isMobile = useIsMobile();
  const [pickerDay, setPickerDay] = useState<ComputedDay | null>(null);

  const weeks = Array.from({ length: weeksToDisplay }, (_, w) =>
    days.slice(w * 7, w * 7 + 7),
  );

  const handleCellClick = (day: ComputedDay) => {
    if (isMobile) {
      setPickerDay(day);
    } else {
      onCycleDay(day);
    }
  };

  return (
    <section aria-label="לוח זמינות שבועי" className="space-y-2">
      <div className="grid grid-cols-7 gap-1 sm:gap-2 text-center">
        {DAY_NAMES_HE.map((name) => (
          <div key={name} className="py-1.5 text-xs sm:text-sm font-semibold text-muted-foreground">
            <span className="hidden sm:inline">{name}</span>
            <span className="sm:hidden">{name.slice(0, 2)}׳</span>
          </div>
        ))}
      </div>

      <div className="space-y-1.5 sm:space-y-2">
        {weeks.map((week, weekIdx) => (
          <div key={weekIdx} className="grid grid-cols-7 gap-1 sm:gap-2">
            {week.map((day) => {
              const dimmed = activeFilter !== null && day.status !== activeFilter;
              return (
                <button
                  key={day.dateISO}
                  type="button"
                  onClick={() => handleCellClick(day)}
                  title={`${day.dayNameHe} ${day.displayDate} — ${day.labelHe}`}
                  className={cn(
                    "relative flex min-h-14 sm:min-h-22 flex-col justify-between rounded-lg border p-1.5 sm:p-2.5 text-right transition-all cursor-pointer",
                    STATUS_STYLES[day.status],
                    dimmed ? "opacity-25 scale-[0.98]" : "hover:brightness-97 active:scale-[0.98]",
                  )}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-[11px] sm:text-xs font-semibold tabular-nums">
                      {day.displayDate}
                    </span>
                    {day.isOverridden && (
                      <span
                        aria-label="החלפה ידנית"
                        className="h-2 w-2 rounded-full bg-foreground/70"
                      />
                    )}
                  </div>
                  <span className="hidden sm:block truncate text-xs font-medium">
                    {day.labelHe}
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>

      {pickerDay && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 p-4"
          onClick={() => setPickerDay(null)}
        >
          <div
            className="w-full max-w-sm rounded-2xl border bg-card p-4 shadow-lg space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-foreground">
                {pickerDay.dayNameHe} {pickerDay.displayDate}
              </h3>
              <button
                type="button"
                onClick={() => setPickerDay(null)}
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                סגור
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {ALL_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    onSetDayStatus(pickerDay.dateISO, st);
                    setPickerDay(null);
                  }}
                  className={cn(
                    "rounded-lg border px-3 py-2.5 text-sm font-medium transition-all",
                    STATUS_STYLES[st],
                    pickerDay.status === st && "ring-2 ring-foreground",
                  )}
                >
                  {getStatusLabel(st, girlName, boyName)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}