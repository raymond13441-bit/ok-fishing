// Community features config (Phase 3).
// Leave both blank and the site works exactly as before: no sign-in, no comments.
// After you create a Supabase project, paste the two values from
// Supabase dashboard > Project Settings > API. Both are SAFE to publish:
// the anon key only allows what the Row Level Security rules in supabase/schema.sql allow.
// NEVER put the "service_role" key here.
window.OKF_CONFIG = {
  SUPABASE_URL: "",       // e.g. "https://abcdxyz.supabase.co"
  SUPABASE_ANON_KEY: "",  // long string starting with "eyJ"
  // Extra sign-in buttons. Supabase's built-in email only reaches your own team
  // (2 emails/hour), so for the public use "google" (free) or set up custom SMTP.
  OAUTH_PROVIDERS: [],    // e.g. ["google"] after enabling Google in Supabase > Authentication > Providers
};
