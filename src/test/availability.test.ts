import { describe, expect, it } from "vitest";
import {
  buildGoogleCalendarEventUrl,
  buildICSContent,
  buildWhatsAppSummary,
  computeCalendarDays,
  createDefaultState,
  decodeStateFromBase64,
  encodeStateToBase64,
  nextAvailabilityStatus,
} from "@/lib/availability";

describe("availability business logic", () => {
  it("applies two-week weekday rotation separately for Week A (even) and Week B (odd)", () => {
    const state = createDefaultState("2026-12-06"); // Sunday
    state.weeksToDisplay = 2;
    state.girl.twoWeekRotation = true;
    state.girl.fixedFreeWeekdays = [0]; // Sunday in Week A
    state.girl.weekBFreeWeekdays = [2]; // Tuesday in Week B
    state.girl.weekendPattern = "none";
    state.boy.fixedFreeWeekdays = [];
    state.boy.weekendPattern = "none";

    const days = computeCalendarDays(state);
    expect(days[0]?.status).toBe("girl_free"); // Week A Sunday (2026-12-06)
    expect(days[2]?.status).toBe("busy");      // Week A Tuesday
    expect(days[7]?.status).toBe("busy");      // Week B Sunday (2026-12-13)
    expect(days[9]?.status).toBe("girl_free"); // Week B Tuesday (2026-12-15)
  });

  it("computes even_weeks and odd_weeks weekend patterns and handles manual overrides", () => {
    const state = createDefaultState("2026-12-06");
    state.weeksToDisplay = 2;
    state.girl.fixedFreeWeekdays = [];
    state.boy.fixedFreeWeekdays = [];
    state.girl.weekendPattern = "even_weeks";
    state.boy.weekendPattern = "odd_weeks";
    state.overrides["2026-12-11"] = { dateISO: "2026-12-11", forcedStatus: "both_free" };

    const days = computeCalendarDays(state);
    expect(days[5]?.status).toBe("both_free"); // Overridden Friday
    expect(days[5]?.isOverridden).toBe(true);
    expect(days[6]?.status).toBe("girl_free"); // Week A Saturday
    expect(days[12]?.status).toBe("boy_free"); // Week B Friday
    expect(days[13]?.status).toBe("boy_free"); // Week B Saturday
    expect(nextAvailabilityStatus("both_free")).toBe("girl_free");
    expect(nextAvailabilityStatus("busy")).toBe("both_free");
  });

  it("handles month rollover and leap year February 29", () => {
    const state = createDefaultState("2028-02-27"); // Sunday in leap year 2028
    state.weeksToDisplay = 2;
    const days = computeCalendarDays(state);
    expect(days[2]?.dateISO).toBe("2028-02-29");
    expect(days[2]?.displayDate).toBe("29.2");
    expect(days[3]?.dateISO).toBe("2028-03-01");
    expect(days[3]?.displayDate).toBe("1.3");
  });

  it("round-trips state via Base64 URL encoding and generates WhatsApp & ICS outputs", () => {
    const state = createDefaultState("2026-12-06");
    state.girl.name = "נועה";
    state.girl.twoWeekRotation = true;
    const decoded = decodeStateFromBase64(encodeStateToBase64(state));
    expect(decoded?.girl.name).toBe("נועה");
    expect(decoded?.girl.twoWeekRotation).toBe(true);

    const days = computeCalendarDays(state);
    const wa = buildWhatsAppSummary(days, state);
    expect(wa).toContain("מתי פנוי?");
    const ics = buildICSContent(days);
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("BEGIN:VEVENT");
  });

  it("builds a Google Calendar all-day template link for a free day", () => {
    const state = createDefaultState("2026-12-06");
    state.girl.name = "נועה";
    state.boy.name = "דני";
    state.girl.fixedFreeWeekdays = [0];
    state.boy.fixedFreeWeekdays = [0];
    const days = computeCalendarDays(state);
    const sunday = days[0];
    expect(sunday).toBeDefined();
    const url = new URL(buildGoogleCalendarEventUrl(sunday!));
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("dates")).toBe("20261206/20261207");
    expect(url.searchParams.get("text")).toBe("שני הבתים פנויים");
  });
});