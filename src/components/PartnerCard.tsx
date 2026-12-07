import { WEEKDAY_LETTERS, type PartnerConfig, type WeekendPattern } from "@/lib/availability";
import { cn } from "@/lib/utils";

interface PartnerCardProps {
  partner: PartnerConfig;
  onChange: (next: PartnerConfig) => void;
}

const WEEKEND_OPTIONS: { value: WeekendPattern; label: string }[] = [
  { value: "none", label: "ללא" },
  { value: "even_weeks", label: "שבת כן-לא (סבב א׳)" },
  { value: "odd_weeks", label: "שבת לא-כן (סבב ב׳)" },
];

export function PartnerCard({ partner, onChange }: PartnerCardProps) {
  const isPink = partner.colorTheme === "pink";

  const toggleDay = (listKey: "fixedFreeWeekdays" | "weekBFreeWeekdays", day: number) => {
    const current = partner[listKey];
    const nextDays = current.includes(day)
      ? current.filter((d) => d !== day)
      : [...current, day].sort((a, b) => a - b);
    onChange({ ...partner, [listKey]: nextDays });
  };

  const renderWeekdayRow = (
    label: string,
    listKey: "fixedFreeWeekdays" | "weekBFreeWeekdays",
    selectedDays: number[],
  ) => (
    <div className="space-y-1.5">
      <span className="block text-xs font-medium text-muted-foreground">{label}</span>
      <div className="grid grid-cols-5 gap-1.5">
        {WEEKDAY_LETTERS.map((letter, idx) => {
          const active = selectedDays.includes(idx);
          return (
            <button
              key={letter}
              type="button"
              aria-pressed={active}
              onClick={() => toggleDay(listKey, idx)}
              className={cn(
                "h-9 rounded-lg border text-sm font-medium transition-colors cursor-pointer",
                active
                  ? isPink
                    ? "border-girl-border bg-girl-bg text-girl-fg"
                    : "border-boy-border bg-boy-bg text-boy-fg"
                  : "border-border bg-background text-muted-foreground hover:bg-muted",
              )}
            >
              {letter}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <section
      className={cn(
        "rounded-xl border-2 bg-card p-4 shadow-xs space-y-4",
        isPink ? "border-girl-border/70" : "border-boy-border/70",
      )}
    >
      <div className="flex items-center gap-3">
        <span
          className={cn(
            "h-3.5 w-3.5 shrink-0 rounded-full border",
            isPink ? "bg-girl-bg border-girl-border" : "bg-boy-bg border-boy-border",
          )}
        />
        <input
          type="text"
          value={partner.name}
          onChange={(e) => onChange({ ...partner, name: e.target.value })}
          placeholder={isPink ? "הבחורה" : "הבחור"}
          aria-label={isPink ? "שם צד א׳" : "שם צד ב׳"}
          className="w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-sm font-semibold text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-foreground">ימי חול שהבית פנוי</span>
          <label className="inline-flex items-center gap-2 text-xs text-muted-foreground cursor-pointer select-none">
            <input
              type="checkbox"
              checked={partner.twoWeekRotation}
              onChange={(e) => onChange({ ...partner, twoWeekRotation: e.target.checked })}
              className="h-3.5 w-3.5 rounded accent-primary cursor-pointer"
            />
            <span>סבב שבועיים לימי חול</span>
          </label>
        </div>

        {partner.twoWeekRotation ? (
          <div className="space-y-2.5">
            {renderWeekdayRow("שבוע א׳", "fixedFreeWeekdays", partner.fixedFreeWeekdays)}
            {renderWeekdayRow("שבוע ב׳", "weekBFreeWeekdays", partner.weekBFreeWeekdays)}
          </div>
        ) : (
          renderWeekdayRow("קבוע בכל שבוע", "fixedFreeWeekdays", partner.fixedFreeWeekdays)
        )}
      </div>

      <div className="space-y-1.5">
        <span className="block text-xs font-medium text-foreground">סבב סוף שבוע (שישי–שבת)</span>
        <div className="grid grid-cols-3 gap-1.5">
          {WEEKEND_OPTIONS.map((opt) => {
            const active = partner.weekendPattern === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ ...partner, weekendPattern: opt.value })}
                className={cn(
                  "rounded-lg border px-2 py-2 text-xs font-medium leading-tight transition-colors cursor-pointer",
                  active
                    ? isPink
                      ? "border-girl-border bg-girl-bg text-girl-fg"
                      : "border-boy-border bg-boy-bg text-boy-fg"
                    : "border-border bg-background text-muted-foreground hover:bg-muted",
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}