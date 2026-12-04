# Local application configuration

Copy `.env.example` to `.env.local` and set the Supabase project URL, publishable key and the application's origin. Run the migrations in order in the target Supabase database.

Enable email confirmation in Supabase Auth. Enable Google under Auth providers and configure its client credentials in Supabase. Register the Supabase provider callback with Google and allow the application's `/auth/callback` redirect for both `?lang=vi` and `?lang=en`. Verification links use the same browser that initiated registration.

## Public resources and guides

Apply `002_public_content.sql` in the Supabase SQL Editor after `001_workspace.sql`.
The migration creates the publication tables, administrator role, and private
Storage bucket `publications`. Copy the chosen administrator's UUID from
Authentication → Users and run this statement in the same project's SQL Editor.

```sql
insert into public.site_admins (user_id)
values ('YOUR_AUTH_USER_UUID');
```

That account can open `/library/admin`. Visitors can open `/library`.

## Personal question bank

Apply `003_question_bank.sql` in the same Supabase project's SQL Editor after
`001_workspace.sql`. It adds the private `question_bank` table and policies
that allow each signed-in teacher to read and change only their own questions.
The workspace page links to `/workspace/questions` after a profile is saved.
