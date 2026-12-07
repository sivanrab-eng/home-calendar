export type WeekendPattern = "none" | "even_weeks" | "odd_weeks";
export type AvailabilityStatus = "girl_free" | "boy_free" | "both_free" | "busy";

export interface PartnerConfig {
  id: "girl" | "boy";
  name: string;
  colorTheme: "pink" | "blue";
  fixedFreeWeekdays: number[]; // Week A (or every week when twoWeekRotation is false)
  twoWeekRotation: boolean;
  weekBFreeWeekdays: number[]; // Week B (odd weekIndex) when twoWeekRotation is true
  weekendPattern: WeekendPattern;
}

export interface DateOverride {
  dateISO: string;
  girlFree?: boolean;
  boyFree?: boolean;
  forcedStatus?: AvailabilityStatus;
}

export interface AppState {
  startDateISO: string;
  weeksToDisplay: 2 | 3 | 4;
  girl: PartnerConfig;
  boy: PartnerConfig;
  overrides: Record<string, DateOverride>;
}

export interface ComputedDay {
  dateISO: string;
  displayDate: string;
  dayOfWeek: number;
  dayNameHe: string;
  weekIndex: number;
  isGirlFree: boolean;
  isBoyFree: boolean;
  status: AvailabilityStatus;
  labelHe: string;
  isOverridden: boolean;
}

export const DAY_NAMES_HE = ["ראשון", "שני", "שלישי", "רביעי", "חמישי", "שישי", "שבת"] as const;
export const WEEKDAY_LETTERS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳"] as const;
export const STORAGE_KEY = "mati-panui-state-v1";

const STATUS_CYCLE: AvailabilityStatus[] = ["both_free", "girl_free", "boy_free", "busy"];

export function parseISODate(iso: string): Date {
  const parts = iso.split("-").map(Number);
  return new Date(Date.UTC(parts[0] ?? 2026, (parts[1] ?? 1) - 1, parts[2] ?? 1));
}

export function formatISODate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDaysUTC(date: Date, days: number): Date {
  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}

export function getSundayOfWeek(iso: string): string {
  const date = parseISODate(iso);
  return formatISODate(addDaysUTC(date, -date.getUTCDay()));
}

export function getTodaySundayISO(): string {
  const now = new Date();
  const todayUTC = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  return formatISODate(addDaysUTC(todayUTC, -todayUTC.getUTCDay()));
}

export function createDefaultState(startDateISO = getTodaySundayISO()): AppState {
  return {
    startDateISO: getSundayOfWeek(startDateISO),
    weeksToDisplay: 3,
    girl: {
      id: "girl",
      name: "הבחורה",
      colorTheme: "pink",
      fixedFreeWeekdays: [1, 3], // שני, רביעי
      twoWeekRotation: false,
      weekBFreeWeekdays: [0, 2],
      weekendPattern: "even_weeks",
    },
    boy: {
      id: "boy",
      name: "הבחור",
      colorTheme: "blue",
      fixedFreeWeekdays: [0, 3], // ראשון, רביעי
      twoWeekRotation: false,
      weekBFreeWeekdays: [1, 4],
      weekendPattern: "even_weeks",
    },
    overrides: {},
  };
}

export function isPartnerFreeBase(partner: PartnerConfig, dayOfWeek: number, weekIndex: number): boolean {
  if (dayOfWeek >= 0 && dayOfWeek <= 4) {
    const activeDays =
      partner.twoWeekRotation && Math.abs(weekIndex) % 2 === 1
        ? partner.weekBFreeWeekdays
        : partner.fixedFreeWeekdays;
    return activeDays.includes(dayOfWeek);
  }
  if (partner.weekendPattern === "even_weeks") return Math.abs(weekIndex) % 2 === 0;
  if (partner.weekendPattern === "odd_weeks") return Math.abs(weekIndex) % 2 === 1;
  return false;
}

export function getStatusLabel(status: AvailabilityStatus, girlName: string, boyName: string): string {
  if (status === "both_free") return "שני הבתים";
  if (status === "girl_free") return girlName.trim() === "הבחורה" || !girlName.trim() ? "אצלה" : `אצל ${girlName.trim()}`;
  if (status === "boy_free") return boyName.trim() === "הבחור" || !boyName.trim() ? "אצלו" : `אצל ${boyName.trim()}`;
  return "ילדים";
}

export function nextAvailabilityStatus(current: AvailabilityStatus): AvailabilityStatus {
  const idx = STATUS_CYCLE.indexOf(current);
  return STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length] ?? "both_free";
}

export function computeCalendarDays(state: AppState): ComputedDay[] {
  const baseSunday = parseISODate(getSundayOfWeek(state.startDateISO));
  const totalDays = state.weeksToDisplay * 7;
  const days: ComputedDay[] = [];

  for (let i = 0; i < totalDays; i++) {
    const date = addDaysUTC(baseSunday, i);
    const dateISO = formatISODate(date);
    const dayOfWeek = date.getUTCDay();
    const weekIndex = Math.floor(i / 7);
    const displayDate = `${date.getUTCDate()}.${date.getUTCMonth() + 1}`;
    const dayNameHe = DAY_NAMES_HE[dayOfWeek] ?? "";

    let isGirlFree = isPartnerFreeBase(state.girl, dayOfWeek, weekIndex);
    let isBoyFree = isPartnerFreeBase(state.boy, dayOfWeek, weekIndex);
    let status: AvailabilityStatus;
    const override = state.overrides[dateISO];
    const isOverridden = Boolean(override);

    if (override?.forcedStatus) {
      status = override.forcedStatus;
      isGirlFree = status === "girl_free" || status === "both_free";
      isBoyFree = status === "boy_free" || status === "both_free";
    } else {
      if (typeof override?.girlFree === "boolean") isGirlFree = override.girlFree;
      if (typeof override?.boyFree === "boolean") isBoyFree = override.boyFree;
      status =
        isGirlFree && isBoyFree
          ? "both_free"
          : isGirlFree
            ? "girl_free"
            : isBoyFree
              ? "boy_free"
              : "busy";
    }

    days.push({
      dateISO,
      displayDate,
      dayOfWeek,
      dayNameHe,
      weekIndex,
      isGirlFree,
      isBoyFree,
      status,
      labelHe: getStatusLabel(status, state.girl.name, state.boy.name),
      isOverridden,
    });
  }
  return days;
}

export function buildWhatsAppSummary(days: ComputedDay[], state: AppState): string {
  const weeks = Array.from({ length: state.weeksToDisplay }, (_, w) =>
    days.filter((d) => d.weekIndex === w && d.status !== "busy"),
  );
  const lines: string[] = ["*מתי פנוי? — סיכום זמינות בתים*"];

  weeks.forEach((weekDays, idx) => {
    if (weekDays.length === 0) return;
    lines.push(`\n*שבוע ${idx + 1}:*`);
    weekDays.forEach((d) => {
      const desc =
        d.status === "both_free"
          ? "שני הבתים פנויים"
          : d.status === "girl_free"
            ? `${d.labelHe} פנוי`
            : `${d.labelHe} פנוי`;
      lines.push(`• ${d.dayNameHe} ${d.displayDate} — ${desc}`);
    });
  });

  if (lines.length === 1) lines.push("\nאין ימים פנויים בטווח שנבחר.");
  return lines.join("\n");
}

export function buildICSContent(days: ComputedDay[]): string {
  const freeDays = days.filter((d) => d.status !== "busy");
  const nowStamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Mati Panui//Availability Calendar//HE",
    "CALSCALE:GREGORIAN",
  ];

  freeDays.forEach((day) => {
    const dtStart = day.dateISO.replace(/-/g, "");
    const dtEnd = formatISODate(addDaysUTC(parseISODate(day.dateISO), 1)).replace(/-/g, "");
    const summary = day.status === "both_free" ? "שני הבתים פנויים" : `בית פנוי — ${day.labelHe}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${day.dateISO}@mati-panui.app`,
      `DTSTAMP:${nowStamp}`,
      `DTSTART;VALUE=DATE:${dtStart}`,
      `DTEND;VALUE=DATE:${dtEnd}`,
      `SUMMARY:${summary}`,
      "END:VEVENT",
    );
  });

  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export const GOOGLE_CALENDAR_IMPORT_URL = "https://calendar.google.com/calendar/r/settings/export";

export function buildGoogleCalendarEventUrl(day: ComputedDay): string {
  const dtStart = day.dateISO.replace(/-/g, "");
  const dtEnd = formatISODate(addDaysUTC(parseISODate(day.dateISO), 1)).replace(/-/g, "");
  const title = day.status === "both_free" ? "שני הבתים פנויים" : `בית פנוי — ${day.labelHe}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${dtStart}/${dtEnd}`,
    details: "נוצר מתוך מתי פנוי?",
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function encodeStateToBase64(state: AppState): string {
  const json = JSON.stringify(state);
  const bytes = new TextEncoder().encode(json);
  let binary = "";
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function decodeStateFromBase64(encoded: string): AppState | null {
  try {
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const binary = atob(normalized);
    const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Partial<AppState>;
    if (!parsed || !parsed.girl || !parsed.boy || !parsed.startDateISO) return null;
    const fallback = createDefaultState(parsed.startDateISO);
    return {
      startDateISO: getSundayOfWeek(parsed.startDateISO),
      weeksToDisplay: parsed.weeksToDisplay === 2 || parsed.weeksToDisplay === 3 || parsed.weeksToDisplay === 4 ? parsed.weeksToDisplay : 3,
      girl: { ...fallback.girl, ...parsed.girl },
      boy: { ...fallback.boy, ...parsed.boy },
      overrides: parsed.overrides ?? {},
    };
  } catch {
    return null;
  }
}