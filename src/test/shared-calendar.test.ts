import { describe, expect, it } from "vitest";
import type { CalendarMember } from "@/lib/shared-calendar";
import { buildSharedAppState } from "@/lib/shared-calendar";
import { getSafeRedirect, isInvitationToken } from "@/lib/app-url";

const baseMember: CalendarMember = {
  calendar_id: "calendar-1",
  user_id: "creator",
  display_name: "נועה",
  fixed_free_weekdays: [0, 2],
  week_b_free_weekdays: [1],
  two_week_rotation: true,
  weekend_pattern: "even_weeks",
  created_at: "2026-12-06T00:00:00Z",
};

describe("shared calendar rules", () => {
  it("keeps each member's own availability and always outputs two weeks", () => {
    const partner: CalendarMember = {
      ...baseMember,
      user_id: "partner",
      display_name: "דני",
      fixed_free_weekdays: [3],
      week_b_free_weekdays: [],
      two_week_rotation: false,
      weekend_pattern: "odd_weeks",
    };
    const state = buildSharedAppState("2026-12-06", "creator", [partner, baseMember], []);

    expect(state.weeksToDisplay).toBe(2);
    expect(state.girl).toMatchObject({
      name: "נועה",
      fixedFreeWeekdays: [0, 2],
      twoWeekRotation: true,
    });
    expect(state.boy).toMatchObject({
      name: "דני",
      fixedFreeWeekdays: [3],
      twoWeekRotation: false,
    });
  });

  it("requires two different members before creating the joint output", () => {
    expect(() => buildSharedAppState("2026-12-06", "creator", [baseMember], [])).toThrow(
      "Two calendar members are required",
    );
  });

  it("accepts only internal post-login redirects and valid invitation tokens", () => {
    expect(getSafeRedirect("/invite/abc")).toBe("/invite/abc");
    expect(getSafeRedirect("https://example.com")).toBe("/onboarding");
    expect(getSafeRedirect("//example.com")).toBe("/onboarding");
    expect(isInvitationToken("123e4567-e89b-42d3-a456-426614174000")).toBe(true);
    expect(isInvitationToken("not-a-token")).toBe(false);
  });
});
