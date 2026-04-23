// Test re-export of the shared admin client so tests have a stable import
// path even if the canonical location moves.
export { createAdminClient } from "../supabase/admin";
