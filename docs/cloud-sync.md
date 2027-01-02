# Google sign-in and reading data sync

*For maintainers of Sirum v1.9.1.* For device instructions, see [Sync with Google](../guide/reader-guide.md#sync-with-google).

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

## Completion tags

After v1.9.1, a book may include `completion_tag` and `completion_at` in the existing snapshot. Tag changes merge by the most recent completion timestamp, independently of visits and progress. A timestamp with a null tag restores automatic status. Older snapshots without these fields leave local tags intact on restore. No SQL change is needed on Supabase.

Starting with v1.11.0, explicit completion changes also write progress at the first or last chapter in the same local transaction. A new manual mark has the same timestamp on the label and the progress record, with a matching 0% or 100% position. On restore, Sirum resolves that position using the receiving copy's first or last chapter. This covers EPUB copies with different chapter indexes and keeps PDF positions on page boundaries. A newer saved reading position on either device resumes automatic tracking. Simply opening a book preserves the label. Older labels with independent timestamps retain their saved passages. Do not rewrite existing v1.10.0 labels on upgrade. Verify manual changes with matching EPUBs and PDFs before distributing. Guest and account avatars and personalized backgrounds use device-only keys outside the portable preferences allowlist. The profile reads display metadata from the existing session. Its statistics describe the shared device library and require no new hosted tables.

## Why one snapshot per account

The app and migration use **reading_snapshots**. A single **payload** JSONB column holds a versioned reading-data document. The owner, revision and update time are separate columns. This makes a manual merge one consistent read and at most one conditional write. The client validates and remaps the document locally. See [Supabase JSON guidance](https://supabase.com/docs/guides/database/json) for the tradeoffs.

The [original schema inventory](./sirum-supabase-schema.md) describes **documents**, **reading_progress**, **bookmarks**, **highlights**, **settings** and **import_log**. This sync path never reads or writes those remote tables. The app still uses local SQLite records. Keep the remote tables intact until any other consumers and historical data have been checked.

Snapshots suit occasional whole-library merges. When even one note changes, the app can still need a full download and replacement. For frequent edits or large accounts, measure transfer size and latency first. Incremental sync would require stable cross-device IDs, per-record change tracking, deletion records, conflict rules and migration of existing snapshots. Splitting the current request into six independent table writes would risk partial updates.

### Smaller downloads and batched merges in v1.8.2

Sirum v1.8.2 keeps the v1 format and the existing database schema. Devices with an older checkpoint use the regular merge until a successful sync establishes that the bookmarks, highlights, categories, memberships and portable preferences match the cloud copy exactly.

When those arrays match, the device stores a second digest with the account checkpoint. On a later local edit, a matching digest allows a [JSON field selection](https://docs.postgrest.org/en/stable/references/api/tables_views.html#json-columns) of books and reading progress scoped to the same owner and revision. A stale revision or unavailable projection falls back to a full read. The client validates the reconstructed snapshot and applies the usual merge and conditional write. Different device IDs or array order can prevent this optimization. Uploads still replace the whole payload.

Sync excludes device preferences at the SQLite query. Folder backups continue to include portable device preferences. Local merges batch book updates, chapter lookups, annotations, memberships and changed preferences in groups of up to 80. Both restore and sync compare per-book keys after translating them to local IDs. Unchanged settings keep their local timestamps and dirty flags. The Simple or Comprehensive storage view is device-only and travels in folder backups. The normal lookup uses the chapter primary key and verifies the source path. A mismatch loads a path index for that book. Legacy EPUB data without chapter bases may still require reading the original up to the last referenced chapter. A conflict rolls back the entire local transaction.

### Background transfers in v1.8.0

**Sync now** remains a user action. Start it while Sirum is visible. The Android data sync foreground service uses the existing stage notification until success or failure, including an unchanged revision. The system may hide notifications if permission is denied. iOS requests limited background time. Neither path schedules cloud sync or repeats a partially completed upload. If the OS terminates the process, open Sirum and sync again. The existing account, revision and local-change checks still apply.

### Client optimizations in v1.7.0

A successful local transaction stores a per-account SHA-256 fingerprint, server revision, preference choice and missing count in SQLite. The fingerprint excludes the export timestamp and device-only preferences. A repeat sync still reads local data but requests only revision and update time when the fingerprint and preference match. A missing or changed revision triggers the full merge. An identical merged cloud payload skips the upload. Unchanged local records can skip relocation and writes. No server migration is needed for this patch.

The progress bar and optional Android notification share the stage name and percentage. Percentages mark steps and can pause during a transfer. The 65% upload appears only when a cloud write is needed. At 85% Sirum finalizes cloud sync and verifies that local data has not changed. The 90% step appears only when the merged cloud data needs to be applied locally. An unchanged revision can finish after the initial checks. Sync remains manual. Notification permission does not control access to sync.

## What Sync now does

- The user starts a **two-way merge** in Settings. In v1.8.3, the confirmation identifies the account and preference priority. Canceling leaves the merge unstarted. Sign-out and remote deletion have separate prompts. Signing in reads cloud status. It does not upload the library.
- Sirum uses the validated reading backup format. It matches books by content hash and remaps per-book settings, progress, annotations and memberships. Books that exist on only one device stay in the cloud copy. Update both devices to v1.8.1 or later before syncing the new fonts, PDF Text view or page transitions. Older clients can reject unfamiliar preferences. The existing payload stores PDF page bookmarks, highlights and Markdown text positions. PDF highlights use a page index and two UTF-16 offsets relative to the stored chapter base. The PDF text layer itself stays out of the payload. No new Supabase migration is required. Library count controls stay local to each device and are included in folder backups.
- Sirum v1.6.0 records each annotation’s EPUB chapter reference and chapter base alongside the existing offsets. Updated clients use them to match highlights and positions across older extracted books and on-demand imports. Use the updated reader on both devices before exchanging on-demand indexes. Android document permissions and linked file locations stay local.
- Newer timestamps win for progress and edits to the same annotation ID. Keep both device clocks accurate. Category names match without regard to case. Entries and memberships are combined. Deleting something on one device can allow an older copy to reappear.
- **Cloud** or **This device** chooses which reading preferences win when both copies define a value. Device-only keys, account credentials, file paths, search history, import logs, book contents and cover images are excluded. Titles, snippets and notes may contain sensitive information. The snapshot is readable by the service and is not end-to-end encrypted.
- Each account owns one JSONB row, limited to 32 MiB of serialized JSON in PostgreSQL. A hosted API request limit may be smaller. [Row-level security](https://supabase.com/docs/guides/database/postgres/row-level-security) restricts access to the authenticated owner. A revision check prevents a stale request from overwriting a newer cloud copy.
- The local merge runs in a SQLite transaction after any required upload succeeds. If local records changed during upload, repeat Sync now. A successful cloud write can precede a local failure. Keep a folder backup before testing.
- **Remove cloud data** deletes the current account’s snapshot after confirmation. Signing out retains the local library. Changing Google accounts on a shared device does not separate local libraries.

The loading animation scope and screen transition are device settings included in folder exports. The reader transition remains portable. Use v1.9.0 or later on both devices before transferring motion preferences. In v1.9.1, highlight pop-ups always show saved notes. The old `reader.popupNotes` boolean is still accepted when reading backups and sync snapshots. Older screen slide directions resolve to Slide left. Legacy lazy values resolve to Fade.

## Verification checklist

1. Confirm that anonymous access is denied. With test accounts A and B, verify B cannot read, update or delete A’s row and cannot insert a row for A. Check that a stale revision update affects zero rows.
2. On two native installations sign in as A. Import identical book bytes under different filenames. Save a bookmark on one device and a note on the other. Sync both, then sync the first again. Verify both records and the most recent position. Repeat and check for duplicates.
3. Test a missing book, conflicting reading preferences, cancellation, offline retry and local sign-out. Check that the local library remains readable, including after clearing the cloud copy.
4. Repeat a successful sync unchanged. Confirm a metadata-only read and unchanged revision. Then read further on the same device with no other changes. For matching checkpoints, confirm a revision-scoped books and progress request. Change only a cloud note and check that the receiving device shows progress and avoids a redundant upload. Retry a failed sync and check Android with notification permission allowed and denied.
5. Force-close and reopen the signed app. Confirm the saved session can restore or sign out, then verify offline reading with the network disabled.
