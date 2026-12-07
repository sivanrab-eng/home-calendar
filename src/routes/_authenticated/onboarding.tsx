import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { AccountHeader } from "@/components/AccountHeader";
import {
  AvailabilityQuestions,
  type AvailabilityAnswers,
} from "@/components/AvailabilityQuestions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface OnboardingSearch {
  invite?: string;
}

export const Route = createFileRoute("/_authenticated/onboarding")({
  validateSearch: (search: Record<string, unknown>): OnboardingSearch => ({
    ...(typeof search["invite"] === "string" ? { invite: search["invite"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "מילוי הזמינות שלי — מתי פנוי?" },
      { name: "description", content: "שאלון זמינות אישי לשבועיים ליצירת לוח משותף." },
      { property: "og:title", content: "מילוי הזמינות שלי — מתי פנוי?" },
      { property: "og:description", content: "כל אחד מסמן רק את הזמינות שלו לשבועיים." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: OnboardingPage,
});

function OnboardingPage() {
  const { user } = Route.useRouteContext();
  const { invite } = Route.useSearch();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      const [{ data: membership, error: membershipError }, { data: profile, error: profileError }] =
        await Promise.all([
          supabase
            .from("calendar_members")
            .select("calendar_id")
            .eq("user_id", user.id)
            .maybeSingle(),
          supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
        ]);
      if (!active) return;
      if (membershipError || profileError) {
        setError("לא הצלחנו לטעון את הפרטים. רענני את העמוד ונסי שוב.");
        setLoading(false);
        return;
      }
      if (membership) {
        await navigate({ to: "/calendar", replace: true });
        return;
      }
      setFullName(profile?.full_name ?? "");
      setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [navigate, user.id]);

  const saveAnswers = async (answers: AvailabilityAnswers) => {
    if (fullName.trim().length < 2) throw new Error("כתבי את השם שיוצג בלוח.");
    const { error: profileError } = await supabase
      .from("profiles")
      .update({ full_name: fullName.trim(), updated_at: new Date().toISOString() })
      .eq("id", user.id);
    if (profileError) throw new Error("לא הצלחנו לשמור את השם. נסי שוב.");

    if (invite) {
      const { error: joinError } = await supabase.rpc("accept_calendar_invitation", {
        p_token: invite,
        p_display_name: fullName.trim(),
        p_fixed_free_weekdays: answers.fixedFreeWeekdays,
        p_week_b_free_weekdays: answers.weekBFreeWeekdays,
        p_two_week_rotation: answers.twoWeekRotation,
        p_weekend_pattern: answers.weekendPattern,
      });
      if (joinError) throw new Error(joinError.message);
    } else {
      const { error: createError } = await supabase.rpc("create_shared_calendar", {
        p_start_date: answers.startDateISO,
        p_display_name: fullName.trim(),
        p_fixed_free_weekdays: answers.fixedFreeWeekdays,
        p_week_b_free_weekdays: answers.weekBFreeWeekdays,
        p_two_week_rotation: answers.twoWeekRotation,
        p_weekend_pattern: answers.weekendPattern,
      });
      if (createError) throw new Error(createError.message);
    }
    await navigate({ to: "/calendar", replace: true });
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-5 sm:px-6 sm:py-8">
      <AccountHeader email={user.email} />
      {loading ? (
        <p className="py-16 text-center text-sm text-muted-foreground">טוענים את הפרטים שלך...</p>
      ) : (
        <>
          <div className="mb-5">
            <span className="text-sm font-semibold text-girl-fg">
              {invite ? "עוד שלב אחד ומצטרפים ללוח" : "בונים את הלוח שלך"}
            </span>
            <h1 className="mt-1 text-3xl font-bold" style={{ fontFamily: "var(--font-display)" }}>
              מתי הבית שלך פנוי?
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              השאלון מתייחס לשבועיים רצופים. אחרי מילוי הזמינות של שני המשתמשים יוצג הלוח המשותף.
            </p>
          </div>
          <div className="mb-5 space-y-2 rounded-2xl border bg-card p-5">
            <Label htmlFor="display-name">איך יוצג השם שלך בלוח?</Label>
            <Input
              id="display-name"
              value={fullName}
              onChange={(event) => setFullName(event.target.value)}
              required
            />
          </div>
          {error && (
            <p
              role="alert"
              className="mb-4 rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
            >
              {error}
            </p>
          )}
          <AvailabilityQuestions isJoining={Boolean(invite)} onSubmit={saveAnswers} />
        </>
      )}
    </main>
  );
}
