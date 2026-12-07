import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, CalendarPlus, Copy, Download, ExternalLink, RefreshCw, RotateCcw, Send } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import {
  buildGoogleCalendarEventUrl,
  buildICSContent,
  buildWhatsAppSummary,
  computeCalendarDays,
  GOOGLE_CALENDAR_IMPORT_URL,
  nextAvailabilityStatus,
  type AppState,
  type AvailabilityStatus,
  type ComputedDay,
} from "@/lib/availability";
import { buildSharedAppState } from "@/lib/shared-calendar";
import { buildInvitationUrl } from "@/lib/app-url";
import { AccountHeader } from "@/components/AccountHeader";
import { InvitationQR } from "@/components/InvitationQR";
import { CalendarGrid } from "@/components/CalendarGrid";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/calendar")({
  head: () => ({
    meta: [
      { title: "הלוח המשותף שלנו — מתי פנוי?" },
      { name: "description", content: "לוח זמינות משותף לשני בתים לשבועיים רצופים." },
      { property: "og:title", content: "הלוח המשותף שלנו — מתי פנוי?" },
      {
        property: "og:description",
        content: "הזמינות של שני המשתמשים בלוח אחד, עם ייצוא וסיכום לוואטסאפ.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SharedCalendarPage,
});

interface LoadedCalendar {
  calendarId: string;
  inviteToken: string | null;
  ownName: string;
  memberCount: number;
  state: AppState | null;
}

function SharedCalendarPage() {
  const { user } = Route.useRouteContext();
  const navigate = useNavigate();
  const [data, setData] = useState<LoadedCalendar | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeFilter, setActiveFilter] = useState<AvailabilityStatus | null>(null);
  const [googleDialogOpen, setGoogleDialogOpen] = useState(false);

  const loadCalendar = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const { data: ownMember, error: ownError } = await supabase
        .from("calendar_members")
        .select("calendar_id, display_name")
        .eq("user_id", user.id)
        .maybeSingle();
      if (ownError) throw ownError;
      if (!ownMember) {
        await navigate({ to: "/onboarding", replace: true });
        return;
      }

      const [calendarResult, membersResult, overridesResult, invitationResult] = await Promise.all([
        supabase
          .from("shared_calendars")
          .select("id, start_date, created_by")
          .eq("id", ownMember.calendar_id)
          .single(),
        supabase
          .from("calendar_members")
          .select("*")
          .eq("calendar_id", ownMember.calendar_id)
          .order("created_at")
          .limit(2),
        supabase
          .from("calendar_day_overrides")
          .select("*")
          .eq("calendar_id", ownMember.calendar_id)
          .order("date_iso")
          .limit(14),
        supabase
          .from("calendar_invitations")
          .select("token, accepted_at")
          .eq("calendar_id", ownMember.calendar_id)
          .maybeSingle(),
      ]);
      if (calendarResult.error) throw calendarResult.error;
      if (membersResult.error) throw membersResult.error;
      if (overridesResult.error) throw overridesResult.error;
      if (invitationResult.error) throw invitationResult.error;

      const members = membersResult.data;
      setData({
        calendarId: ownMember.calendar_id,
        inviteToken: invitationResult.data?.token ?? null,
        ownName: ownMember.display_name,
        memberCount: members.length,
        state:
          members.length === 2
            ? buildSharedAppState(
                calendarResult.data.start_date,
                calendarResult.data.created_by,
                members,
                overridesResult.data,
              )
            : null,
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "לא הצלחנו לטעון את הלוח.");
    } finally {
      setLoading(false);
    }
  }, [navigate, user.id]);

  useEffect(() => {
    void loadCalendar();
  }, [loadCalendar]);

  const days = useMemo(() => (data?.state ? computeCalendarDays(data.state) : []), [data?.state]);
  const freeDays = useMemo(() => days.filter((day) => day.status !== "busy"), [days]);
  const counts = useMemo(() => {
    const result = { girl_free: 0, boy_free: 0, both_free: 0, busy: 0 };
    days.forEach((day) => {
      result[day.status] += 1;
    });
    return result;
  }, [days]);

  const invitationUrl = data?.inviteToken ? buildInvitationUrl(data.inviteToken) : "";

  const copyInvitation = async () => {
    try {
      await navigator.clipboard.writeText(invitationUrl);
      toast.success("קישור ההזמנה הועתק");
    } catch {
      toast.error("לא ניתן להעתיק אוטומטית. אפשר לסמן ולהעתיק את הקישור.");
    }
  };

  const shareOnWhatsApp = () => {
    const text = `היי! ${data?.ownName ?? ""} מזמין/ה אותך למלא את הזמינות שלך ללוח המשותף שלנו:\n${invitationUrl}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer");
  };

  const setDayStatus = async (dateISO: string, forcedStatus: AvailabilityStatus) => {
    if (!data?.state) return;
    const { error: saveError } = await supabase.from("calendar_day_overrides").upsert(
      {
        calendar_id: data.calendarId,
        date_iso: dateISO,
        forced_status: forcedStatus,
        set_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "calendar_id,date_iso" },
    );
    if (saveError) {
      toast.error("ההחלפה לא נשמרה. נסי שוב.");
      return;
    }
    setData((current) =>
      current?.state
        ? {
            ...current,
            state: {
              ...current.state,
              overrides: { ...current.state.overrides, [dateISO]: { dateISO, forcedStatus } },
            },
          }
        : current,
    );
  };

  const cycleDay = (day: ComputedDay) => {
    void setDayStatus(day.dateISO, nextAvailabilityStatus(day.status));
  };

  const clearOverrides = async () => {
    if (!data) return;
    const { error: deleteError } = await supabase
      .from("calendar_day_overrides")
      .delete()
      .eq("calendar_id", data.calendarId);
    if (deleteError) {
      toast.error("לא הצלחנו לנקות את ההחלפות");
      return;
    }
    setData((current) =>
      current?.state ? { ...current, state: { ...current.state, overrides: {} } } : current,
    );
    toast.success("כל ההחלפות הידניות נוקו");
  };

  const copySummary = async () => {
    if (!data?.state) return;
    try {
      await navigator.clipboard.writeText(buildWhatsAppSummary(days, data.state));
      toast.success("הסיכום הועתק לוואטסאפ");
    } catch {
      toast.error("לא ניתן להעתיק אוטומטית בדפדפן זה");
    }
  };

  const downloadCalendar = () => {
    if (!data?.state) return;
    const blob = new Blob([buildICSContent(days)], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `mati-panui-${data.state.startDateISO}.ics`;
    anchor.click();
    URL.revokeObjectURL(url);
    toast.success("קובץ היומן הורד");
  };

  const openGoogleBulkImport = () => {
    downloadCalendar();
    window.open(GOOGLE_CALENDAR_IMPORT_URL, "_blank", "noopener,noreferrer");
  };

  const summaryItems: {
    status: AvailabilityStatus;
    label: string;
    count: number;
    pillClass: string;
  }[] = data?.state
    ? [
        {
          status: "both_free",
          label: "שני הבתים פנויים",
          count: counts.both_free,
          pillClass: "bg-both-free border-girl-border/80 text-foreground",
        },
        {
          status: "girl_free",
          label: `הבית אצל ${data.state.girl.name} פנוי`,
          count: counts.girl_free,
          pillClass: "bg-girl-bg border-girl-border text-girl-fg",
        },
        {
          status: "boy_free",
          label: `הבית אצל ${data.state.boy.name} פנוי`,
          count: counts.boy_free,
          pillClass: "bg-boy-bg border-boy-border text-boy-fg",
        },
        {
          status: "busy",
          label: "ילדים אצל שניהם",
          count: counts.busy,
          pillClass: "bg-busy-bg border-busy-border text-busy-fg",
        },
      ]
    : [];

  return (
    <main className="mx-auto max-w-5xl px-3 py-5 sm:px-6 sm:py-8">
      <AccountHeader email={user.email} />
      {loading ? (
        <p className="py-20 text-center text-sm text-muted-foreground">טוענים את הלוח המשותף...</p>
      ) : error ? (
        <section className="mx-auto max-w-md rounded-2xl border bg-card p-6 text-center">
          <h1 className="text-xl font-bold">הלוח לא נטען</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error}</p>
          <Button type="button" className="mt-5" onClick={() => void loadCalendar()}>
            <RefreshCw />
            נסי שוב
          </Button>
        </section>
      ) : data?.memberCount !== 2 || !data.state ? (
        <section className="mx-auto max-w-xl rounded-3xl border bg-card p-6 text-center shadow-sm sm:p-9">
          <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-boy-bg text-boy-fg">
            <Send className="h-7 w-7" />
          </span>
          <h1 className="mt-5 text-3xl font-bold" style={{ fontFamily: "var(--font-display)" }}>
            הזמינות שלך נשמרה. עכשיו תורו של האדם השני.
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            שלחי את הקישור האישי בוואטסאפ. אחרי שהאדם השני יירשם וימלא את הזמינות שלו, הלוח המשותף
            יופיע כאן.
          </p>
          {invitationUrl && (
            <>
              <div className="mt-6 flex justify-center">
                <InvitationQR url={invitationUrl} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                סרקו את הקוד עם מצלמת הטלפון של האדם השני — הוא ייפתח ישירות על ההזמנה.
              </p>
              <div
                dir="ltr"
                className="mt-4 break-all rounded-xl bg-muted p-3 text-left text-xs text-muted-foreground"
              >
                {invitationUrl}
              </div>
            </>
          )}
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <Button type="button" size="lg" onClick={shareOnWhatsApp} disabled={!invitationUrl}>
              <Send />
              שיתוף בוואטסאפ
            </Button>
            <Button
              type="button"
              size="lg"
              variant="outline"
              onClick={() => void copyInvitation()}
              disabled={!invitationUrl}
            >
              <Copy />
              העתקת קישור
            </Button>
          </div>
          <Button
            type="button"
            variant="ghost"
            className="mt-4"
            onClick={() => void loadCalendar()}
          >
            <RefreshCw />
            בדקי אם הזמינות כבר מולאה
          </Button>
        </section>
      ) : (
        <div className="space-y-6">
          <header>
            <h1
              className="text-3xl font-bold tracking-tight sm:text-4xl"
              style={{ fontFamily: "var(--font-display)" }}
            >
              הלוח המשותף שלנו
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {data.state.girl.name} ו{data.state.boy.name} · שבועיים רצופים · לחיצה על יום משנה את
              הסטטוס
            </p>
            <div className="mt-4 flex flex-wrap gap-3 text-xs font-semibold">
              <span className="inline-flex items-center gap-2 rounded-full border border-girl-border bg-girl-bg px-3 py-1.5 text-girl-fg">
                <span className="h-2 w-2 rounded-full bg-girl-border" />
                {data.state.girl.name}
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-boy-border bg-boy-bg px-3 py-1.5 text-boy-fg">
                <span className="h-2 w-2 rounded-full bg-boy-border" />
                {data.state.boy.name}
              </span>
            </div>
          </header>

          <section aria-label="סיכום וסינון" className="flex flex-wrap items-center gap-2">
            {summaryItems.map((item) => {
              const isActive = activeFilter === item.status;
              return (
                <button
                  key={item.status}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => setActiveFilter(isActive ? null : item.status)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all",
                    item.pillClass,
                    isActive && "ring-2 ring-foreground ring-offset-1",
                  )}
                >
                  <span>{item.label}</span>
                  <span className="rounded-full bg-background/80 px-1.5 py-0.5 text-[11px] tabular-nums text-foreground">
                    {item.count}
                  </span>
                </button>
              );
            })}
          </section>

          <CalendarGrid
            days={days}
            weeksToDisplay={2}
            activeFilter={activeFilter}
            girlName={data.state.girl.name}
            boyName={data.state.boy.name}
            onCycleDay={cycleDay}
            onSetDayStatus={(date, status) => void setDayStatus(date, status)}
          />

          <footer className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => void copySummary()}>
                <Copy />
                העתקת סיכום לוואטסאפ
              </Button>
              <Button type="button" variant="outline" onClick={downloadCalendar}>
                <Download />
                הורדת קובץ יומן
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setGoogleDialogOpen(true)}
                disabled={freeDays.length === 0}
              >
                <CalendarPlus />
                הוסף ל-Google Calendar
              </Button>
            </div>
            {Object.keys(data.state.overrides).length > 0 && (
              <Button
                type="button"
                variant="ghost"
                className="text-destructive hover:text-destructive"
                onClick={() => void clearOverrides()}
              >
                <RotateCcw />
                ניקוי החלפות ({Object.keys(data.state.overrides).length})
              </Button>
            )}
          </footer>
          <p className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <CalendarDays className="h-3.5 w-3.5" />
            השינויים נשמרים וגלויים לשני חברי הלוח.
          </p>
          {googleDialogOpen && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/30 p-4"
              onClick={() => setGoogleDialogOpen(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label="הוספה ל-Google Calendar"
                className="w-full max-w-md rounded-2xl border bg-card p-5 shadow-lg space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-bold text-foreground">הוספה ל-Google Calendar</h2>
                  <button
                    type="button"
                    onClick={() => setGoogleDialogOpen(false)}
                    className="text-xs text-muted-foreground hover:text-foreground"
                  >
                    סגור
                  </button>
                </div>
                <p className="text-sm text-muted-foreground">
                  נמצאו {freeDays.length} ימים עם לפחות בית אחד פנוי. אפשר לייבא את כולם בבת אחת או
                  להוסיף יום בודד בלחיצה.
                </p>
                <Button type="button" className="w-full" onClick={openGoogleBulkImport}>
                  <CalendarPlus />
                  ייבוא כל {freeDays.length} הימים בבת אחת
                </Button>
                <div className="max-h-60 space-y-1.5 overflow-y-auto border-t pt-3">
                  {freeDays.map((day) => (
                    <a
                      key={day.dateISO}
                      href={buildGoogleCalendarEventUrl(day)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between rounded-lg border bg-background px-3 py-2 text-sm hover:bg-muted"
                    >
                      <span className="font-medium text-foreground">
                        {day.dayNameHe} {day.displayDate} —{" "}
                        {day.status === "both_free" ? "שני הבתים פנויים" : day.labelHe}
                      </span>
                      <ExternalLink className="h-3.5 w-3.5 text-muted-foreground" />
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
