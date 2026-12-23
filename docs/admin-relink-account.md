# Admin procedure: re-link a user's old data to their Google account

ProForm AI Lab only offers "Continue with Google". When a user who signed up with
email/password signs in with Google **using the same email address**, Supabase
automatically links Google to their existing user (same user id), so all their
data shows up. Nothing to do.

Use this procedure only when a user signed in with a **different** Google
address than their original signup email (for example they signed up with
`name@yahoo.com` and now sign in as `name@gmail.com`). They then get a new,
empty account. As of 2026-11-18, about 82 email-only users have a non-Gmail
address and are the likely candidates.

## How user data is tied to accounts

Everything hangs off the Supabase auth user id (`auth.users.id`):

| Table | Column | Notes |
|---|---|---|
| `profiles` | `id` | One row per user, auto-created on signup by trigger `on_auth_user_created`. Holds plan, Stripe ids, goals, badges, recruiting data, avatar URL. |
| `kicks` | `user_id` | Analyses, scores/ratings, video URL. |
| `kick_frame_analyses`, `frame_analyses` | `user_id` | Per-kick frame captures (also linked by `kick_id`). |
| `conversations`, `chat_messages` | `user_id` | Coach / recruiting chat history. |
| `reels` | `user_id` | Weekly highlight reels. |
| Storage `kick-videos`, `avatars` | path `<user_id>/...` | Files are referenced by **public URL** stored in `kicks.video_url` / `profiles.avatar_url`, so they keep working without being moved. |
| Stripe | subscription `metadata.userId`, `profiles.stripe_customer_id` | Only relevant for paying users. |

Most `user_id` columns are `on delete cascade`: **deleting an auth user deletes
all their rows.** Never delete the old account until its data has been moved
or it has been re-pointed (see below).

---

## Step 1: Verify the person really owns the old account

The request must come from the **new Google account** (in-app support, or an
email from that Google address), which proves they control the new account.
Then prove they control the **old** address:

1. From your own reliable mailbox (not Supabase), send a one-time 6-digit code
   to the **old** email address.
2. Ask them to send that code back **from the new Google account / address**.
3. Only proceed if the code matches. Do not accept "I lost access to my old
   email" without a strong secondary check (for example matching details only the
   owner would know: approximate signup date, number of kicks, kick distances,
   profile name, and for paid users the last 4 digits / date of a Stripe receipt).
   When in doubt, don't link; the data is just practice history and can wait.

Record in your support log: date, old email, new email, how ownership was verified.

## Step 2: Look up both user ids (read-only)

Supabase Dashboard → Authentication → Users → search each email → copy the
**User UID**. Call them `OLD_ID` and `NEW_ID`.

Then in SQL Editor, check what each account has (read-only):

```sql
select 'kicks' t, user_id, count(*) from kicks where user_id in ('OLD_ID','NEW_ID') group by user_id
union all select 'conversations', user_id, count(*) from conversations where user_id in ('OLD_ID','NEW_ID') group by user_id
union all select 'chat_messages', user_id, count(*) from chat_messages where user_id in ('OLD_ID','NEW_ID') group by user_id
union all select 'reels', user_id, count(*) from reels where user_id in ('OLD_ID','NEW_ID') group by user_id
union all select 'kick_frame_analyses', user_id, count(*) from kick_frame_analyses where user_id in ('OLD_ID','NEW_ID') group by user_id;

select id, name, plan, stripe_customer_id, stripe_subscription_id, onboarding_complete
from profiles where id in ('OLD_ID','NEW_ID');
```

## Step 3, Option A (preferred): point the old account at the Google email

Use this when the **new** account has no data worth keeping (usual case: they
signed in, saw an empty account, and contacted support). No data rows move and
the user id stays the same, so Stripe and storage are untouched.

1. Tell the user to sign out everywhere.
2. Delete the **new, empty** account: Authentication → Users → `NEW_ID` → Delete user.
   (Double-check it's `NEW_ID` and Step 2 showed no kicks/chats for it.)
3. Change the old account's email to their Google email and mark it confirmed,
   using the Admin API (service key; run from your own machine, never share the key):

   ```bash
   curl -X PUT "$SUPABASE_URL/auth/v1/admin/users/OLD_ID" \
     -H "apikey: $SUPABASE_SERVICE_KEY" \
     -H "Authorization: Bearer $SUPABASE_SERVICE_KEY" \
     -H "Content-Type: application/json" \
     -d '{"email": "their.google.address@gmail.com", "email_confirm": true}'
   ```
4. Ask them to "Continue with Google" with that Google account. Supabase links
   Google to `OLD_ID` automatically (verified email match).
5. Verify: Authentication → Users → the user now shows provider **google**
   (and email), same UID as `OLD_ID`; the user sees their kicks in the app.

## Step 3, Option B: move the data into the new Google account

Use this only if the **new** account already has data they want to keep.

1. For a **paying** user (`stripe_subscription_id` set): first update the Stripe
   subscription's and customer's metadata `userId` from `OLD_ID` to `NEW_ID`
   (Stripe Dashboard → Subscription → Metadata), otherwise webhooks will keep
   updating the old profile.
2. Run in SQL Editor, inside one transaction:

   ```sql
   begin;
   update kicks               set user_id = 'NEW_ID' where user_id = 'OLD_ID';
   update kick_frame_analyses set user_id = 'NEW_ID' where user_id = 'OLD_ID';
   update frame_analyses      set user_id = 'NEW_ID' where user_id = 'OLD_ID';
   update conversations       set user_id = 'NEW_ID' where user_id = 'OLD_ID';
   update chat_messages       set user_id = 'NEW_ID' where user_id = 'OLD_ID';
   -- reels has unique(user_id, week_start): drop the new account's clashing weeks first
   delete from reels where user_id = 'NEW_ID'
     and week_start in (select week_start from reels where user_id = 'OLD_ID');
   update reels               set user_id = 'NEW_ID' where user_id = 'OLD_ID';
   -- Profile: keep the OLD profile (plan, badges, goals, Stripe ids, avatar)
   delete from profiles where id = 'NEW_ID';
   update profiles set id = 'NEW_ID' where id = 'OLD_ID';
   -- sanity check: every count below must be 0 before you commit
   select (select count(*) from kicks where user_id='OLD_ID')
        + (select count(*) from conversations where user_id='OLD_ID')
        + (select count(*) from chat_messages where user_id='OLD_ID')
        + (select count(*) from reels where user_id='OLD_ID')
        + (select count(*) from profiles where id='OLD_ID') as leftover;
   commit;   -- or: rollback;  if anything looks wrong
   ```
   If you add new tables that reference users, add them here.
3. Re-run the Step 2 queries: everything should now be under `NEW_ID`.
4. Only then optionally delete the old auth user (`OLD_ID`). Because of
   `on delete cascade`, this deletes anything still pointing at it, so check
   `leftover = 0` first. Storage files under `OLD_ID/` stay and keep working via
   their URLs; leave them.

## Step 4: Close out

- Ask the user to sign in and confirm their kicks, progress and profile are back.
- Note what you did in the support log.
