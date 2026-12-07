import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { KeyRound } from "lucide-react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "בחירת סיסמה חדשה — מתי פנוי?" },
      { name: "description", content: "בחירת סיסמה חדשה לחשבון האישי." },
      { property: "og:title", content: "בחירת סיסמה חדשה — מתי פנוי?" },
      { property: "og:description", content: "בחירת סיסמה חדשה לחשבון האישי." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [validLink, setValidLink] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const isRecovery = window.location.hash.includes("type=recovery");
    setValidLink(isRecovery);
    if (!isRecovery) setError("הקישור אינו תקין או שפג תוקפו. בקשי קישור חדש לאיפוס סיסמה.");
  }, []);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (updateError) {
      setError(updateError.message);
      return;
    }
    toast.success("הסיסמה עודכנה");
    await navigate({ to: "/onboarding", replace: true });
  };

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-8">
      <section className="w-full max-w-md rounded-2xl border bg-card p-7 shadow-sm">
        <KeyRound className="h-9 w-9 text-girl-fg" />
        <h1 className="mt-4 text-2xl font-bold">בחירת סיסמה חדשה</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          אחרי העדכון תועברי ישירות להמשך מילוי הזמינות.
        </p>
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div className="space-y-2">
            <Label htmlFor="new-password">סיסמה חדשה</Label>
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>
          {error && (
            <p role="alert" className="rounded-lg bg-destructive/10 p-3 text-sm text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={!validLink || busy}>
            {busy ? "מעדכן..." : "עדכון סיסמה"}
          </Button>
        </form>
      </section>
    </main>
  );
}
