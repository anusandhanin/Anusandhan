import { auth, defineMcp } from "@lovable.dev/mcp-js";
import whoamiTool from "./tools/whoami";
import listRecentLearningEventsTool from "./tools/list-recent-sessions";

// The OAuth issuer MUST be the direct Supabase host, not the .lovable.cloud
// proxy that SUPABASE_URL rewrites to on publish. VITE_SUPABASE_PROJECT_ID is
// inlined by Vite at build time and survives publish unchanged.
const projectRef = import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "anusandhan-mcp",
  title: "Anusandhan",
  version: "0.1.0",
  instructions:
    "Tools for the Anusandhan learning platform. Use `whoami` to verify the signed-in student, and `list_recent_learning_events` to see their recent study activity.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [whoamiTool, listRecentLearningEventsTool],
});
