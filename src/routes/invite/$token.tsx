import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CalendarHeart, MailPlus } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { isInvitationToken } from "@/lib/app-url";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/invite/$token")({
  head: () => ({
    meta: [
      { title: "הזמנה ללוח משותף — מתי פנוי?" },
      { name: "description", content: "קיבלת הזמנה למלא את הזמינות שלך ולראות לוח בתים משותף." },
      { property: "og:title", content: "הזמנה ללוח משותף — מתי פנוי?" },
      {
        property: "og:description",
        content: "נרשמים, ממלאים את הזמינות האישית ורואים את הלוח המשותף.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://sivanrab-eng.github.io/home-calendar/share-calendar.png" },
      { name: "twitter:image", content: "https://sivanrab-eng.github.io/home-calendar/share-calendar.png" },
    ],
  }),
  component: InvitationPage,
});

function InvitationPage() {
  const { token } = Route.useParams();
  const navigate = useNavigate();
  const [inviterName, setInviterName] = useState("");
  const [loading, setLoading] = useState(true);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      if (!isInvitationToken(token)) {
        setInvalid(true);
        setLoading(false);
        return;
      }
      const [{ data: sessionData }, { data, error }] = await Promise.all([
        supabase.auth.getSession(),
        supabase.rpc("get_calendar_invitation", { p_token: token }),
      ]);
      if (!active) return;
      if (sessionData.session) {
        await navigate({ to: "/onboarding", search: { invite: token }, replace: true });
        return;
      }
      if (error || !data?.[0]) setInvalid(true);
      else setInviterName(data[0].inviter_name);
      setLoading(false);
    };
    void load();
    return () => {
      active = false;
    };
  }, [navigate, token]);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <section className="w-full max-w-md rounded-3xl border bg-card p-7 text-center shadow-sm sm:p-9">
        <img src={`${import.meta.env.BASE_URL}brand-calendar.png`} alt="מתי פנוי?" width={64} height={64} className="mx-auto mb-4" />
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-girl-bg text-girl-fg">
          {invalid ? <MailPlus className="h-7 w-7" /> : <CalendarHeart className="h-7 w-7" />}
        </span>
        {loading ? (
          <h1 className="mt-5 text-xl font-bold">בודקים את ההזמנה...</h1>
        ) : invalid ? (
          <>
            <h1 className="mt-5 text-2xl font-bold">ההזמנה אינה זמינה</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              ייתכן שהקישור כבר נוצל או שהוא אינו שלם. בקשי מהאדם שהזמין אותך לשלוח שוב את הקישור
              המלא.
            </p>
            <Button asChild variant="outline" className="mt-6 w-full">
              <Link to="/">חזרה לעמוד הראשי</Link>
            </Button>
          </>
        ) : (
          <>
            <span className="text-sm font-semibold text-girl-fg">קיבלת הזמנה אישית</span>
            <h1 className="mt-2 text-2xl font-bold">{inviterName} מזמין/ה אותך ללוח משותף</h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              נרשמים או נכנסים לחשבון, מסמנים רק את הזמינות שלך לשבועיים — והלוח המשותף ייווצר.
            </p>
            <div className="mt-6 space-y-2">
              <Button asChild size="lg" className="w-full">
                <Link to="/auth" search={{ mode: "signup", redirect: `/invite/${token}` }}>
                  הרשמה ומילוי הזמינות שלי
                </Link>
              </Button>
              <Button asChild variant="ghost" className="w-full">
                <Link to="/auth" search={{ mode: "signin", redirect: `/invite/${token}` }}>
                  כבר יש לי חשבון
                </Link>
              </Button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
