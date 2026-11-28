# Local application configuration

Copy `.env.example` to `.env.local` and set the Supabase project URL, publishable key and the application's origin. Run the migrations in order in the target Supabase database.

Enable email confirmation in Supabase Auth. Enable Google under Auth providers and configure its client credentials in Supabase. Register the Supabase provider callback with Google and allow the application's `/auth/callback` redirect for both `?lang=vi` and `?lang=en`. Verification links use the same browser that initiated registration.
