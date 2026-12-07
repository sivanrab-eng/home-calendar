import { useState } from "react";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";

import {
  WEEKDAY_LETTERS,
  getSundayOfWeek,
  getTodaySundayISO,
  type WeekendPattern,
} from "@/lib/availability";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export interface AvailabilityAnswers {
  startDateISO: string;
  fixedFreeWeekdays: number[];
  weekBFreeWeekdays: number[];
  twoWeekRotation: boolean;
  weekendPattern: WeekendPattern;
}

const WEEKEND_OPTIONS: { value: WeekendPattern; label: string; description: string }[] = [
  { value: "none", label: "ללא", description: "שישי ושבת אינם מסומנים כפנויים" },
  { value: "even_weeks", label: "סבב א׳", description: "שישי–שבת פנויים בשבוע הראשון" },
  { value: "odd_weeks", label: "סבב ב׳", description: "שישי–שבת פנויים בשבוע השני" },
];

export function AvailabilityQuestions({
  isJoining,
  onSubmit,
}: {
  isJoining: boolean;
  onSubmit: (answers: AvailabilityAnswers) => Promise<void>;
}) {
  const [step, setStep] = useState(1);
  const [startDateISO, setStartDateISO] = useState(getTodaySundayISO());
  const [fixedFreeWeekdays, setFixedFreeWeekdays] = useState<number[]>([]);
  const [weekBFreeWeekdays, setWeekBFreeWeekdays] = useState<number[]>([]);
  const [twoWeekRotation, setTwoWeekRotation] = useState(false);
  const [weekendPattern, setWeekendPattern] = useState<WeekendPattern>("none");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const toggleDay = (day: number, selected: number[], setSelected: (days: number[]) => void) => {
    setSelected(
      selected.includes(day)
        ? selected.filter((value) => value !== day)
        : [...selected, day].sort((a, b) => a - b),
    );
  };

  const renderDays = (selected: number[], setSelected: (days: number[]) => void) => (
    <div className="grid grid-cols-5 gap-2">
      {WEEKDAY_LETTERS.map((letter, day) => (
        <button
          key={letter}
          type="button"
          aria-pressed={selected.includes(day)}
          onClick={() => toggleDay(day, selected, setSelected)}
          className={cn(
            "h-12 rounded-xl border text-base font-semibold transition-colors",
            selected.includes(day)
              ? "border-girl-border bg-girl-bg text-girl-fg"
              : "border-border bg-background text-muted-foreground hover:bg-muted",
          )}
        >
          {letter}
        </button>
      ))}
    </div>
  );

  const goNext = () => {
    setError("");
    setStep(2);
  };

  const submit = async () => {
    if (
      fixedFreeWeekdays.length === 0 &&
      weekendPattern === "none" &&
      (!twoWeekRotation || weekBFreeWeekdays.length === 0)
    ) {
      setError("כדאי לבחור לפחות יום אחד שבו הבית פנוי, או סבב סוף שבוע.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      await onSubmit({
        startDateISO,
        fixedFreeWeekdays,
        weekBFreeWeekdays,
        twoWeekRotation,
        weekendPattern,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "לא הצלחנו לשמור. נסי שוב.");
      setSubmitting(false);
    }
  };

  return (
    <section className="rounded-2xl border bg-card p-5 shadow-sm sm:p-7">
      <div className="mb-6 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
        <span
          className={cn(
            "rounded-full px-2.5 py-1",
            step === 1 ? "bg-primary text-primary-foreground" : "bg-muted",
          )}
        >
          1. ימי חול
        </span>
        <span className="h-px flex-1 bg-border" />
        <span
          className={cn(
            "rounded-full px-2.5 py-1",
            step === 2 ? "bg-primary text-primary-foreground" : "bg-muted",
          )}
        >
          2. סוף שבוע וסיום
        </span>
      </div>

      {step === 1 ? (
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-bold">באילו ימי חול הבית שלך פנוי?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              סמני רק את הזמינות שלך. האדם השני ימלא את שלו בנפרד.
            </p>
          </div>

          <label className="flex items-center gap-2 text-sm font-medium">
            <input
              type="checkbox"
              checked={twoWeekRotation}
              onChange={(event) => setTwoWeekRotation(event.target.checked)}
              className="h-4 w-4 accent-primary"
            />
            הזמינות משתנה בין שבוע א׳ לשבוע ב׳
          </label>

          <div className="space-y-2">
            {twoWeekRotation && <span className="text-sm font-semibold">שבוע א׳</span>}
            {renderDays(fixedFreeWeekdays, setFixedFreeWeekdays)}
          </div>
          {twoWeekRotation && (
            <div className="space-y-2">
              <span className="text-sm font-semibold">שבוע ב׳</span>
              {renderDays(weekBFreeWeekdays, setWeekBFreeWeekdays)}
            </div>
          )}

          <Button type="button" size="lg" className="w-full" onClick={goNext}>
            המשך לסוף השבוע
            <ArrowLeft />
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-bold">ומה עם שישי–שבת?</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              בחרי את סבב סוף השבוע שלך לשני השבועות.
            </p>
          </div>

          <div className="grid gap-2 sm:grid-cols-3">
            {WEEKEND_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={weekendPattern === option.value}
                onClick={() => setWeekendPattern(option.value)}
                className={cn(
                  "rounded-xl border p-3 text-right transition-colors",
                  weekendPattern === option.value
                    ? "border-girl-border bg-girl-bg"
                    : "border-border bg-background hover:bg-muted",
                )}
              >
                <span className="block text-sm font-bold">{option.label}</span>
                <span className="mt-1 block text-xs leading-5 text-muted-foreground">
                  {option.description}
                </span>
              </button>
            ))}
          </div>

          {!isJoining && (
            <div className="space-y-2">
              <Label htmlFor="calendar-start">מאיזה שבוע מתחילים?</Label>
              <Input
                id="calendar-start"
                type="date"
                value={startDateISO}
                onChange={(event) => {
                  if (event.target.value) setStartDateISO(getSundayOfWeek(event.target.value));
                }}
              />
              <p className="text-xs text-muted-foreground">
                הלוח יציג שבועיים רצופים, החל מיום ראשון של השבוע שנבחר.
              </p>
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}

          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setStep(1)}
              disabled={submitting}
            >
              <ArrowRight />
              חזרה
            </Button>
            <Button type="button" className="flex-1" onClick={submit} disabled={submitting}>
              <Check />
              {submitting
                ? "שומר..."
                : isJoining
                  ? "שמירה ופתיחת הלוח המשותף"
                  : "יצירת לוח וקישור הזמנה"}
            </Button>
          </div>
        </div>
      )}
      {step === 1 && error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}
