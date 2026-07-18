/**
 * Admin role management server functions.
 *
 * Authorization model:
 *  1. `requireSupabaseAuth` proves the caller has a valid session.
 *  2. We re-check `has_role(caller, 'admin')` under RLS with the caller's
 *     supabase client — never trust the client, never trust the URL.
 *  3. Only after authorization do we import `supabaseAdmin` to enumerate
 *     `auth.users` and to mutate `public.user_roles`.
 */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { SupabaseClient } from "@supabase/supabase-js";

type Ctx = { supabase: SupabaseClient; userId: string };

export type AppRole = "admin" | "student";

export interface UserRoleRow {
  userId: string;
  email: string | null;
  createdAt: string;
  roles: AppRole[];
}

async function ensureAdmin({ supabase, userId }: Ctx): Promise<void> {
  const { data, error } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  if (error) throw new Error(`Authorization check failed: ${error.message}`);
  if (!data) throw new Error("Forbidden");
}

export const listUsersWithRoles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<UserRoleRow[]> => {
    await ensureAdmin(context as Ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: usersRes, error: usersErr } = await supabaseAdmin.auth.admin.listUsers({
      page: 1,
      perPage: 200,
    });
    if (usersErr) throw new Error(usersErr.message);

    const { data: rolesRes, error: rolesErr } = await supabaseAdmin
      .from("user_roles")
      .select("user_id, role");
    if (rolesErr) throw new Error(rolesErr.message);

    const rolesByUser = new Map<string, AppRole[]>();
    for (const r of rolesRes ?? []) {
      const arr = rolesByUser.get(r.user_id) ?? [];
      arr.push(r.role as AppRole);
      rolesByUser.set(r.user_id, arr);
    }

    return (usersRes.users ?? [])
      .map((u) => ({
        userId: u.id,
        email: u.email ?? null,
        createdAt: u.created_at,
        roles: rolesByUser.get(u.id) ?? [],
      }))
      .sort((a, b) => (a.email ?? "").localeCompare(b.email ?? ""));
  });

export const grantRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; role: AppRole }) => {
    if (!input?.userId) throw new Error("userId required");
    if (input.role !== "admin" && input.role !== "student") {
      throw new Error("Unsupported role");
    }
    return input;
  })
  .handler(async ({ context, data }) => {
    await ensureAdmin(context as Ctx);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("user_roles")
      .insert({ user_id: data.userId, role: data.role });
    // Unique violation is fine — role already granted.
    if (error && !/duplicate key|unique/i.test(error.message)) {
      throw new Error(error.message);
    }
    return { ok: true as const };
  });

export const revokeRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; role: AppRole }) => {
    if (!input?.userId) throw new Error("userId required");
    if (input.role !== "admin" && input.role !== "student") {
      throw new Error("Unsupported role");
    }
    return input;
  })
  .handler(async ({ context, data }) => {
    const ctx = context as Ctx;
    await ensureAdmin(ctx);
    // Prevent an admin from stripping their own admin role (lockout guard).
    if (data.role === "admin" && data.userId === ctx.userId) {
      throw new Error("You cannot revoke your own admin role.");
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("user_roles")
      .delete()
      .eq("user_id", data.userId)
      .eq("role", data.role);
    if (error) throw new Error(error.message);
    return { ok: true as const };
  });
