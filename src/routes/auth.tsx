import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, KeyRound, Mail, Phone, UserRound } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { getAbsoluteAppUrl, getSafeRedirect } from "@/lib/app-url";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface AuthSearch {
  mode?: string;
  redirect?: string;
}

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): AuthSearch => ({
    ...(typeof search["mode"] === "string" ? { mode: search["mode"] } : {}),
    ...(typeof search["redirect"] === "string" ? { redirect: search["redirect"] } : {}),
  }),
  head: () => ({
    meta: [
      { title: "הרשמה וכניסה — מתי פנוי?" },
      { name: "description", content: "הרשמה אישית למילוי זמינות וליצירת לוח בתים משותף." },
      { property: "og:title", content: "הרשמה וכניסה — מתי פנוי?" },
      { property: "og:description", content: "נרשמים עם אימייל וסיסמה וממלאים את הזמינות האישית." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:image", content: "https://sivanrab-eng.github.io/home-calendar/share-calendar.png" },
      { name: "twitter:image", content: "https://sivanrab-eng.github.io/home-calendar/share-calendar.png" },
    ],
  }),
  component: AuthRoute,
});

type AuthMode = "signup" | "signin" | "forgot";

function AuthRoute() {
  const search = Route.useSearch();
  return (
    <AuthPage
      initialMode={search.mode === "signin" ? "signin" : "signup"}
      redirectTo={getSafeRedirect(search.redirect)}
    />
  );
}

export function AuthPage({
  initialMode = "signup",
  redirectTo = "/onboarding",
}: {
  initialMode?: AuthMode;
  redirectTo?: string;
}) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ href: redirectTo, replace: true });
    });
  }, [navigate, redirectTo]);

  const finishWithSession = () => {
    void navigate({ href: redirectTo, replace: true });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");

    try {
      if (mode === "forgot") {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: getAbsoluteAppUrl("/reset-password"),
        });
        if (resetError) throw resetError;
        setMessage("שלחנו לך קישור לאיפוס הסיסמה. בדקי את תיבת האימייל.");
        return;
      }

      if (mode === "signup") {
        if (fullName.trim().length < 2) throw new Error("כתבי את שמך המלא.");
        if (phone.replace(/\D/g, "").length < 9) throw new Error("כתבי מספר טלפון תקין.");
        const { data, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName.trim(), phone: phone.trim() },
            emailRedirectTo: getAbsoluteAppUrl(
              `/auth?mode=signin&redirect=${encodeURIComponent(redirectTo)}`,
            ),
          },
        });
        if (signUpError) throw signUpError;
        if (!data.session) {
          setMessage(
            "כמעט סיימנו! שלחנו לך אימייל לאישור החשבון. אחרי האישור תוכלי להמשיך למילוי הזמינות.",
          );
          return;
        }
        finishWithSession();
        return;
      }

      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) throw signInError;
      finishWithSession();
    } catch (cause) {
      const raw = cause instanceof Error ? cause.message : "";
      if (raw === "Invalid login credentials") {
        setError("האימייל או הסיסמה אינם נכונים.");
      } else if (raw.toLowerCase().includes("already registered")) {
        setError("כבר קיים חשבון עם האימייל הזה. אפשר לעבור לכניסה.");
      } else {
        setError(raw || "משהו לא עבד. נסי שוב.");
      }
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (next: "signup" | "signin" | "forgot") => {
    setMode(next);
    setError("");
    setMessage("");
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mb-6 flex items-center justify-center gap-3 text-center text-2xl font-bold"
          style={{ fontFamily: "var(--font-display)" }}
        >
          <img src={`${import.meta.env.BASE_URL}brand-calendar.png`} alt="" width={48} height={48} />
          מתי פנוי?
        </Link>
        <section className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
          {message ? (
            <div className="text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-girl-fg" />
              <h1 className="mt-4 text-xl font-bold">בדקי את האימייל</h1>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{message}</p>
              <Button
                type="button"
                variant="outline"
                className="mt-6 w-full"
                onClick={() => switchMode("signin")}
              >
                חזרה לכניסה
              </Button>
            </div>
          ) : (
            <>
              <div className="text-center">
                <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-girl-bg text-girl-fg">
                  {mode === "forgot" ? <KeyRound /> : mode === "signup" ? <UserRound /> : <Mail />}
                </span>
                <h1 className="mt-4 text-2xl font-bold">
                  {mode === "signup"
                    ? "קודם כל, כמה פרטים עליך"
                    : mode === "signin"
                      ? "כניסה לחשבון"
                      : "איפוס סיסמה"}
                </h1>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  {mode === "signup"
                    ? "אחרי ההרשמה תסמני רק את הזמינות שלך."
                    : mode === "signin"
                      ? "הזמינות והלוח המשותף שלך מחכים לך."
                      : "נשלח לך קישור מאובטח לבחירת סיסמה חדשה."}
                </p>
              </div>

              <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
                {mode === "signup" && (
                  <>
                    <div className="space-y-2">
                      <Label htmlFor="full-name">שם מלא</Label>
                      <div className="relative">
                        <UserRound className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="full-name"
                          autoComplete="name"
                          value={fullName}
                          onChange={(event) => setFullName(event.target.value)}
                          className="pr-9"
                          required
                        />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">מספר טלפון</Label>
                      <div className="relative">
                        <Phone className="absolute right-3 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                          id="phone"
                          type="tel"
                          autoComplete="tel"
                          dir="ltr"
                          value={phone}
                          onChange={(event) => setPhone(event.target.value)}
                          className="pr-9 text-left"
                          required
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">
                        המספר נשמר בפרטיות ולא מוצג לאדם השני.
                      </p>
                    </div>
                  </>
                )}

                <div className="space-y-2">
                  <Label htmlFor="email">אימייל</Label>
                  <Input
                    id="email"
                    type="email"
                    autoComplete="email"
                    dir="ltr"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    className="text-left"
                    required
                  />
                </div>

                {mode !== "forgot" && (
                  <div className="space-y-2">
                    <Label htmlFor="password">סיסמה</Label>
                    <Input
                      id="password"
                      type="password"
                      autoComplete={mode === "signup" ? "new-password" : "current-password"}
                      dir="ltr"
                      minLength={6}
                      value={password}
                      onChange={(event) => setPassword(event.target.value)}
                      className="text-left"
                      required
                    />
                  </div>
                )}

                {error && (
                  <p
                    role="alert"
                    className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive"
                  >
                    {error}
                  </p>
                )}
                <Button type="submit" size="lg" className="w-full" disabled={busy}>
                  {busy
                    ? "רגע..."
                    : mode === "signup"
                      ? "הרשמה והמשך"
                      : mode === "signin"
                        ? "כניסה"
                        : "שליחת קישור לאיפוס"}
                </Button>
              </form>

              <div className="mt-5 space-y-2 text-center text-sm">
                {mode === "signin" && (
                  <button
                    type="button"
                    className="block w-full text-muted-foreground hover:text-foreground"
                    onClick={() => switchMode("forgot")}
                  >
                    שכחתי סיסמה
                  </button>
                )}
                {mode === "forgot" ? (
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => switchMode("signin")}
                  >
                    חזרה לכניסה
                  </button>
                ) : (
                  <p className="text-muted-foreground">
                    {mode === "signup" ? "כבר יש לך חשבון?" : "עדיין אין לך חשבון?"}{" "}
                    <button
                      type="button"
                      className="font-semibold text-foreground underline underline-offset-4"
                      onClick={() => switchMode(mode === "signup" ? "signin" : "signup")}
                    >
                      {mode === "signup" ? "לכניסה" : "להרשמה"}
                    </button>
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
