import type { Tables } from "@/integrations/supabase/types";
import type {
  AppState,
  AvailabilityStatus,
  PartnerConfig,
  WeekendPattern,
} from "@/lib/availability";

export type CalendarMember = Tables<"calendar_members">;
export type CalendarOverride = Tables<"calendar_day_overrides">;

function asWeekendPattern(value: string): WeekendPattern {
  return value === "even_weeks" || value === "odd_weeks" ? value : "none";
}

export function memberToPartner(member: CalendarMember, id: "girl" | "boy"): PartnerConfig {
  return {
    id,
    name: member.display_name,
    colorTheme: id === "girl" ? "pink" : "blue",
    fixedFreeWeekdays: member.fixed_free_weekdays,
    weekBFreeWeekdays: member.week_b_free_weekdays,
    twoWeekRotation: member.two_week_rotation,
    weekendPattern: asWeekendPattern(member.weekend_pattern),
  };
}

export function buildSharedAppState(
  startDateISO: string,
  createdBy: string,
  members: CalendarMember[],
  overrideRows: CalendarOverride[],
): AppState {
  const creator = members.find((member) => member.user_id === createdBy);
  const partner = members.find((member) => member.user_id !== createdBy);
  if (!creator || !partner) throw new Error("Two calendar members are required");

  const overrides = Object.fromEntries(
    overrideRows.map((row) => [
      row.date_iso,
      { dateISO: row.date_iso, forcedStatus: row.forced_status as AvailabilityStatus },
    ]),
  );

  return {
    startDateISO,
    weeksToDisplay: 2,
    girl: memberToPartner(creator, "girl"),
    boy: memberToPartner(partner, "boy"),
    overrides,
  };
}
