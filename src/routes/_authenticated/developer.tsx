import { createFileRoute, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { DeveloperConsole } from "@/components/developer/DeveloperConsole";

export const Route = createFileRoute("/_authenticated/developer")({
  head: () => ({
    meta: [
      { title: "Developer Console — Anusandhan" },
      { name: "robots", content: "noindex" },
      { name: "description", content: "Internal AI platform observability and debugging console." },
    ],
  }),
  beforeLoad: async ({ context }) => {
    const userId = (context as unknown as { user?: { id?: string } }).user?.id;
    if (!userId) throw redirect({ to: "/auth" });
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!data) throw redirect({ to: "/dashboard" });
  },
  component: DeveloperConsole,
});
