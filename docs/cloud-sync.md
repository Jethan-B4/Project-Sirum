# Google sign-in and reading data sync

*For maintainers of Sirum v1.6.0.* For device instructions, see [Sync with Google](../guide/reader-guide.md#sync-with-google).

**Before enabling sync**, verify the database migration, Google provider and return URL on the intended project. Building an APK does not configure the hosted service. Offline reading and folder backups work without a login. [Updating in place](../guide/reader-guide.md#updating-on-android) needs no cloud sync. Recommend a verified folder export before the upgrade.

| Component | Purpose |
| --- | --- |
| **Supabase JavaScript client** | Included in Sirum for authentication and manual sync |
| **Supabase CLI** | Optional tool for reviewing and applying migrations |
| **Google OAuth client secret** | Stored in the provider configuration on Supabase only |

## Configure a Supabase project

1. Use a test project first. Review the migration history before pushing. The supplied database inventory describes documents, progress, bookmarks, highlights, settings and import logs. The [new migration](../supabase/migrations/20261217000000_reading_snapshots.sql) adds **reading_snapshots** alongside them. The existing tables stay unchanged.
2. With the Supabase CLI linked to the intended project, run `supabase migration list`, then `supabase db push --dry-run`. Review all pending files. Use `supabase db push` when the pending changes and target project are correct. Alternatively apply the new SQL file in the project SQL Editor and reconcile migration history before the next CLI push.
3. Create a Google **Web application** OAuth client. In Google Cloud, authorize the callback URL shown in Supabase’s Google provider settings, typically `https://<project-ref>.supabase.co/auth/v1/callback`. Configure the consent screen and any required test users. Save the client ID and secret in **Supabase → Authentication → Providers → Google**. [Google provider instructions](https://supabase.com/docs/guides/auth/social-login/auth-google)
4. Add the exact mobile return URL `sirum:///settings-sync` to **Authentication → URL Configuration → Redirect URLs**. Keep all three slashes. [Native redirects](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)
5. Supply `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` for that project. Keep service-role keys and the Google client secret out of the app. Use a native Sirum build registered for the `sirum` scheme. The browser flow uses [PKCE](https://supabase.com/docs/guides/auth/sessions/pkce-flow) with S256. Signed-in sessions use chunked SecureStore entries.

## What Sync now does

- The user starts a **two-way merge** in Settings. Signing in reads cloud status. It does not upload the library.
- Sirum uses the validated reading backup format. It matches books by content hash and remaps per-book settings, progress, annotations and memberships. Books that exist on only one device stay in the cloud copy.
- Sirum v1.6.0 records each annotation’s EPUB chapter reference and chapter base alongside the existing offsets. Updated clients use them to match highlights and positions across older extracted books and on-demand imports. Use the updated reader on both devices before exchanging on-demand indexes. Android document permissions and linked file locations stay local.
- Newer timestamps win for progress and edits to the same annotation ID. Keep both device clocks accurate. Category names match without regard to case. Entries and memberships are combined. Deleting something on one device can allow an older copy to reappear.
- **Cloud** or **This device** chooses which reading preferences win when both copies define a value. Device-only keys, account credentials, file paths, search history, import logs, book contents and cover images are excluded. Titles, snippets and notes may contain sensitive information. The snapshot is readable by the service and is not end-to-end encrypted.
- Each account owns one JSONB row, limited to 32 MiB of serialized JSON in PostgreSQL. A hosted API request limit may be smaller. [Row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) restricts access to the authenticated owner. A revision check prevents a stale request from overwriting a newer cloud copy.
- The local merge runs in a SQLite transaction after the server accepts the upload. If local records changed during upload, repeat Sync now. A successful cloud write can precede a local failure. Keep a folder backup before testing.
- **Remove cloud data** deletes the current account’s snapshot after confirmation. Signing out retains the local library. Changing Google accounts on a shared device does not separate local libraries.

## Verification checklist

1. Confirm that anonymous access is denied. With test accounts A and B, verify B cannot read, update or delete A’s row and cannot insert a row for A. Check that a stale revision update affects zero rows.
2. On two native installations sign in as A. Import identical book bytes under different filenames. Save a bookmark on one device and a note on the other. Sync both, then sync the first again. Verify both records and the most recent position. Repeat and check for duplicates.
3. Test a missing book, conflicting reading preferences, cancellation, offline retry and local sign-out. Check that the local library remains readable, including after clearing the cloud copy.
4. Force-close and reopen the signed app. Confirm the saved session can restore or sign out, then verify offline reading with the network disabled.
