import { LogOut } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export function AccountHeader({ email }: { email: string | undefined }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const handleSignOut = async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", search: { mode: "signin" }, replace: true });
  };

  return (
    <header className="mb-6 flex items-center justify-between gap-3 border-b border-border pb-4">
      <div>
        <span className="block text-lg font-bold text-foreground">מתי פנוי?</span>
        {email && (
          <span className="block max-w-52 truncate text-xs text-muted-foreground">{email}</span>
        )}
      </div>
      <Button type="button" variant="ghost" size="sm" onClick={handleSignOut}>
        <LogOut />
        יציאה
      </Button>
    </header>
  );
}
