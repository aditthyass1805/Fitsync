# FitSync

Responsive fitness-center management app built with React, Vite, React Router, Recharts, Lucide, plain CSS, and Supabase.

## Run locally

1. Copy `.env.example` to `.env.local`.
2. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.local`. Use only the project's publishable/anon key; never put a service-role or secret key in frontend configuration.
3. Run:

   ```bash
   npm install
   npm run dev
   ```

The app has **login only**; it does not implement signup, create Auth users, or create profiles automatically. It uses Supabase Auth sessions and reads the user's role from `public.profiles.role`.

## Provision test users

Create each account in the Supabase Dashboard under **Authentication → Users → Add user**. Set a test email/password and make sure the email is confirmed (or enable confirmation in the dashboard). Do not create Auth users from browser code with `auth.admin` or expose a service-role key.

The frontend expects the Auth user's UUID to match `public.profiles.id`. It signs in with Supabase Auth, then queries `profiles` using that same UUID. The `profiles` schema includes `role`; the app accepts `admin`, `trainer`, or `member` case-insensitively and displays them as Admin, Trainer, or Member.

No SQL migrations or profile-creation trigger are present in this repository. The frontend does not prove whether the live database has an `auth.users` foreign key or trigger. Verify the live setup in **Supabase Dashboard → SQL Editor** with these read-only metadata queries:

```sql
-- Does profiles.id have a declared FK to auth.users.id?
select
  tc.constraint_name,
  kcu.column_name,
  ccu.table_schema as referenced_schema,
  ccu.table_name as referenced_table,
  ccu.column_name as referenced_column
from information_schema.table_constraints tc
join information_schema.key_column_usage kcu
  on tc.constraint_name = kcu.constraint_name
  and tc.constraint_schema = kcu.constraint_schema
join information_schema.constraint_column_usage ccu
  on ccu.constraint_name = tc.constraint_name
  and ccu.constraint_schema = tc.constraint_schema
where tc.constraint_type = 'FOREIGN KEY'
  and tc.table_schema = 'public'
  and tc.table_name = 'profiles'
  and kcu.column_name = 'id';

-- Are there database triggers on auth.users or public.profiles that provision profiles?
select
  n.nspname as table_schema,
  c.relname as table_name,
  t.tgname,
  pg_get_triggerdef(t.oid) as trigger_definition,
  pg_get_functiondef(t.tgfoid) as trigger_function
from pg_trigger t
join pg_class c on c.oid = t.tgrelid
join pg_namespace n on n.oid = c.relnamespace
where ((n.nspname = 'public' and c.relname = 'profiles')
   or (n.nspname = 'auth' and c.relname = 'users'))
  and not t.tgisinternal;

-- Inspect the role column type and any role-value constraints.
select column_name, data_type, udt_name
from information_schema.columns
where table_schema = 'public'
  and table_name = 'profiles'
  and column_name = 'role';

select conname, pg_get_constraintdef(oid) as constraint_definition
from pg_constraint
where conrelid = 'public.profiles'::regclass;
```

If there is no profile trigger, create the matching profile after creating the Auth user. First copy that user's UUID from **Authentication → Users**, confirm the role values allowed by the database constraints, then run an explicit insert in SQL Editor (replace every placeholder):

```sql
insert into public.profiles (id, full_name, email, role, phone)
values (
  '<AUTH_USER_UUID>'::uuid,
  '<FULL_NAME>',
  '<AUTH_USER_EMAIL>',
  '<ROLE_ALLOWED_BY_DATABASE>',
  null
);
```

Do not insert directly into `auth.users`. Do not use this SQL to create fictional users; use only the real test users you intentionally create in the dashboard.

## Records needed to test each role

- **Admin:** one confirmed Auth user and matching `profiles` row with the Admin role. No `members` or `trainers` row is needed for the Admin account itself. To see populated dashboard totals, create real test records in the other tables.
- **Trainer:** confirmed Auth user, matching `profiles` row with Trainer role, and a `trainers` row whose `profile_id` is that profile's ID. Add `members` rows with that trainer's ID, `schedules` rows for the trainer, and `workout_plans` rows to exercise assigned-member and plan views.
- **Member:** confirmed Auth user, matching `profiles` row with Member role, and a `members` row whose `profile_id` is that profile's ID. For populated views, add a linked `workout_plans` row and a `schedules` row. A `bookings` row is needed to test booking history/cancellation.

The relevant links are `trainers.profile_id → profiles.id`, `members.profile_id → profiles.id`, `members.trainer_id → trainers.id`, `schedules.trainer_id → trainers.id`, `workout_plans.member_id → members.id`, `workout_plans.trainer_id → trainers.id`, and `bookings.member_id/schedule_id → members/schedules`. Confirm these against the live database before adding records.

Member/trainer records created through the app must point to an existing profile; the app does not create that profile or Auth account. The current RLS policies must allow each role to read the records and relationships its screens request. In particular, login needs a `profiles` SELECT policy that allows a user to read their own profile. Admin profile-by-email lookup is case-insensitive and needs a `profiles` SELECT policy that lets an authenticated Admin read the matching target profile (a Trainer profile for trainer creation). Preserve self-only profile access for non-Admins. Because RLS can silently filter rows, an empty lookup cannot distinguish a missing profile from a profile hidden by policy; explicit SQL privilege/policy errors are reported separately.

## Testing checklist

1. Create one confirmed Auth user and matching profile for each role.
2. Add the role-specific records listed above using the dashboard or deliberate SQL Editor operations.
3. Sign into FitSync using each user's Auth email/password and verify role navigation and visible records.
4. If a screen reports an RLS error, check the operation's table permissions and row policy; do not disable RLS to make the test pass.

Booking creation is intentionally unavailable until the database provides an atomic capacity and duplicate-booking guard (such as a server-side RPC or database constraint/trigger). Existing bookings can be listed and cancelled. Workout completion/streak metrics are not available because the current schema has no completion-history table.
