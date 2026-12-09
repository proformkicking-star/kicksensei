# KickSensei — Handoff Guide

KickSensei is a web app where football kickers and punters upload a video of a kick,
mark six moments in it ("phases"), and get AI coaching feedback, a score, and an
OVR rating (like a video-game player rating). Paid users ("Pro") also get an AI
coach chat and an AI recruiting profile.

This file is written for two readers:
- **The owner** (non-technical): read sections 1, 4 and 6, and the warnings in section 5.
- **Developers**: everything. AI coding tools like Claude Code also read this file automatically.

Last updated: 2026-12-09.

---

## 1. Tech stack and how the pieces connect

| Piece | What it does for KickSensei | Where you manage it |
|---|---|---|
| **Next.js 14** (React, TypeScript) | The app itself: every page and every server endpoint. Uses the "App Router" (`app/` folder). | This repo |
| **Vercel** | Hosts the app at kicksensei.app. Builds and deploys automatically from GitHub. Also runs a daily scheduled job. | vercel.com, project `kicksensei` |
| **Supabase** | Database (Postgres), user accounts/sign-in, and file storage (kick videos, profile photos). | supabase.com dashboard |
| **Google sign-in** | The only way to log in. Google is configured *inside Supabase*, not in this code. | Supabase → Authentication → Providers → Google, plus Google Cloud Console (OAuth client) |
| **Anthropic API (Claude)** | All the AI: kick analysis, Coach Mike chat, recruiting profile, recruiting chat, admin briefing. | console.anthropic.com |
| **Stripe** | Pro subscriptions ($19.99/month or $208.68/year, 7-day free trial). | dashboard.stripe.com |
| **OpenAI** | Only used by an unused text-to-speech endpoint (`/api/tts`). See section 5. | platform.openai.com |

### How a request flows

```
User's phone/browser
   │  (pages in app/*/page.tsx run in the browser)
   │
   ├── Sign in ──► Supabase Auth ──► Google ──► back to /auth/callback ──► /profile
   │
   ├── Reads/writes own data directly ──► Supabase (protected by Row Level Security)
   │
   └── Calls server endpoints (app/api/*) with the user's login token
           │
           ├──► Anthropic API (Claude)  – AI feedback
           ├──► Supabase with the SERVICE key – trusted reads/writes (plan checks, billing)
           └──► Stripe – checkout, billing portal, subscription checks

Stripe ──(webhook)──► /api/stripe/webhook ──► updates the user's plan in Supabase
Vercel cron (daily 06:00 UTC) ──► /api/cron/subscription-check ──► downgrades lapsed subscribers
```

Key points for developers:
- There is **no middleware** and no server-rendered auth. Pages are client components that
  get the session with `lib/supabase.ts` (browser client) and redirect to `/login` if missing.
- API routes authenticate by reading `Authorization: Bearer <supabase access token>` and calling
  `sb.auth.getUser(token)` with the service-role client. Follow that pattern for new routes.
- `lib/supabase-server.ts` (cookie-based server client) is only used by the OAuth callback.
- Styling is plain CSS (`app/globals.css`) plus inline styles. No Tailwind, no UI library.
- No test suite. `npm run build` (type-check + build) is the main safety check.

---

## 2. Folder structure and where features live

```
app/                      Pages (each folder = a URL) and API routes
  page.tsx                "/" – sends you to /home or /login
  login/                  Google sign-in page
  auth/callback/route.ts  Finishes Google sign-in (exchanges code for a session)
  onboarding/             First-time setup questions (goals, etc.)
  home/                   Main dashboard after login (OVR, recent kicks, leaderboard)
  analyze/                ★ Video analysis: upload video, mark 6 phases, get AI feedback, save kick
  kicks/                  Kick history with full feedback
  progress/               Charts, goals, milestones
  profile/                Profile, avatar, badges, customization, settings, account deletion
  coach-chat/             ★ "Coach Mike" AI chat (Pro)
  recruiting-profile/     ★ AI recruiting assessment + roadmap (Pro)
  r/[id]/                 Public shareable recruiting profile
  pricing/                Plans page → Stripe checkout
  admin/                  Owner-only: user lookup + AI "morning briefing"
  install/                How to add the app to your home screen
  version-checkin/        "What's new" screen shown once per app version
  privacy/, terms/        Legal pages
  leaderboard/, recruiting-chatbot/   Old URLs that just redirect to /home
  api/
    analyze/              ★ Kick analysis endpoint (calls Claude)
    coach-chat/           ★ Coach Mike chat endpoint
    recruiting/generate/  ★ Builds the recruiting assessment + roadmap
    recruiting-chat/      Recruiting Q&A chat (Pro; page currently redirects away)
    recruiting/public/[id]/  Data for the public share page
    briefing/             Admin AI briefing (business stats → Claude)
    admin/user-lookup/    Admin: look up a user by email
    me/                   Returns current user's plan/usage (and re-checks Stripe)
    stripe/checkout|portal|webhook|sync|restore-all/   Billing
    cron/subscription-check/   Daily job: downgrade users whose subscription ended
    kick-privacy/, delete-account/, notifications/count/
    tts/                  Text-to-speech via OpenAI (unused, see section 5)

lib/
  coachPersona.ts         ★★ THE AI KNOWLEDGE BASE ("Coach Mike" coaching philosophy)
  ai/kickAnalysis.ts      ★ Kick-analysis prompts, AI model choices, output format
  ai/claudeJson.ts        Shared helper that calls Claude and validates JSON answers
  kicker.ts               OVR, tiers (Prospect → Legend), attributes, milestones
  badges.ts               Badge definitions
  customization.ts        Profile banners/titles
  plans.ts                Which plans count as paid ('pro', 'unlimited')
  auth/config.ts          Which sign-in methods are on (Google only)
  supabase.ts             Browser Supabase client
  supabase-server.ts      Server Supabase client (cookie-based)

components/               Shared UI (navigation, app shell, badge animations, OVR graphic, chat sidebar)
  auth/EmailPasswordForm.tsx  Parked email/password login (turned off)
public/                   Icons, PWA manifest, service worker (sw.js), reference phase photos
scripts/                  One-off admin scripts (billing audit, restore paying users, rescore kicks)
docs/admin-relink-account.md  How to move a user's data to a new Google account
supabase_schema.sql       Database setup history (tables, security policies, triggers)
vercel.json               Analyze endpoint timeout (300s) + daily cron schedule
benchmark/                (Local only, not committed) cost/speed benchmark for the vision model
```

### Feature deep-dives

**Video analysis** (`app/analyze/page.tsx` → `app/api/analyze/route.ts` → `lib/ai/kickAnalysis.ts`)
1. User picks kick type (Field goal / Kickoff / Punt), distance, result, and uploads a video.
2. They scrub to six phases: Pre-kick, Jab Step, Touch Step, Plant Foot, Contact, Follow Through.
   The browser grabs a still image at each (max 1024px, JPEG) — the video itself is not sent to the AI.
3. `/api/analyze` checks the user's plan:
   - **Pro**: images go to Claude (`visionAnalysisWithPhases`) → per-phase feedback.
   - **Free**: text-only analysis from kick type/distance (`textOnlyAnalysis`), limited to 5 analyses.
4. Claude returns five ratings (approach, plant foot, "hipRotation" = forward momentum,
   follow-through, contact) each "Good" / "Needs work" / "Fix this", plus a top fix and a strength.
5. The server turns ratings into numbers (Good 80–97, Needs work 60–79, Fix this 35–59, randomized
   within the band) and averages them into the kick score. **Distance does not affect score.**
6. The browser uploads the video to Supabase Storage (`kick-videos`) and saves the kick to the `kicks`
   table, plus per-phase notes to `kick_frame_analyses`.

**Auth** — Google only. `app/login/page.tsx` → Supabase → Google → `app/auth/callback/route.ts`
→ `/profile` (which sends brand-new users to onboarding). Switches live in `lib/auth/config.ts`.
New users get a `profiles` row automatically from a database trigger (`handle_new_user`).

**AI knowledge base** — `lib/coachPersona.ts` (one big text block, `COACH_MIKE_PERSONA`). It is
pasted at the top of every kick analysis and every Coach Mike chat. See section 6.

**Dashboard** — the user dashboard is `app/home/page.tsx` (with `progress/`, `kicks/`, `profile/`).
The owner's admin dashboard is `app/admin/page.tsx` (only works for the admin email — see section 5).

### Database (Supabase) — main tables
`profiles` (one per user: plan, usage counts, Stripe ids, goals, recruiting text, customization),
`kicks` (each analysis), `kick_frame_analyses` (per-phase notes), `chat_messages`, `notifications`.
Storage buckets: `kick-videos`, `avatars`. `supabase_schema.sql` is a *history of changes*, not a
clean install script — the live database is the source of truth.

---

## 3. Environment variables (names only)

Set these in **Vercel → Project → Settings → Environment Variables**. For local development,
put them in a file named `.env.local` in the repo root (never commit it — `.gitignore` already
excludes `.env*`). Get the values from each service's dashboard.

| Name | What it's for | Secret? |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Address of the Supabase project. Used everywhere. | No (public) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase "anon/public" key for the browser. Safe only because Row Level Security limits each user to their own rows. | No (public) |
| `SUPABASE_SERVICE_KEY` | Supabase "service_role" key. Full admin access to the database — server code only. | **Yes — very** |
| `ANTHROPIC_API_KEY` | Claude API key for all AI features. | **Yes** |
| `STRIPE_SECRET_KEY` | Stripe secret key: checkout, billing portal, subscription checks, admin stats. | **Yes** |
| `STRIPE_WEBHOOK_SECRET` | Verifies that webhook calls really come from Stripe (`/api/stripe/webhook`). | **Yes** |
| `CRON_SECRET` | Protects the daily cron job and `/api/stripe/restore-all`. Vercel sends it automatically to cron jobs. **Must be set in Vercel or the daily subscription check returns 401.** It is not in the local env files — confirm it exists in Vercel. | **Yes** |
| `OPENAI_API_KEY` | Only for `/api/tts` (unused). Can be removed along with that route. | **Yes** |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Present in the env files but not used by the current code (checkout redirects to a Stripe-hosted page). Harmless. | No (public) |

Not variables you set: `VERCEL_*`, `VERCEL_OIDC_TOKEN`, `TURBO_*`, `NX_DAEMON` are added by Vercel
automatically. Google OAuth client ID/secret are stored in Supabase, not here.

Tip for devs: `npx vercel env pull .env.local` downloads the development variables once your
machine is linked to the Vercel project (`npx vercel link`).

---

## 4. Running locally and deploying

### Run on your computer
Requirements: Node.js 18.17+ (20 recommended) and npm.
```bash
git clone https://github.com/proformkicking-star/kicksensei.git
cd kicksensei
npm install
# create .env.local with the variables from section 3 (or: npx vercel link && npx vercel env pull .env.local)
npm run dev
```
Open http://localhost:3000.

- **Google sign-in locally** needs `http://localhost:3000/auth/callback` listed in
  Supabase → Authentication → URL Configuration → Redirect URLs.
- Local dev talks to the **real production database, Stripe and Claude** unless you point the
  variables at separate test projects. Be careful: kicks you save locally are real data, and AI
  calls cost real money. Use Stripe test keys locally if you test payments.
- To test Stripe webhooks locally: `stripe listen --forward-to localhost:3000/api/stripe/webhook`.
- Before pushing, run `npm run build` to catch type errors.

### How deploys work
- The Vercel project is connected to the GitHub repo `proformkicking-star/kicksensei`.
- **Push to `main` → automatic production deploy** to kicksensei.app (about 1–2 minutes).
- Push to any other branch or open a pull request → a **preview** deploy with its own URL
  (uses the same production database unless Preview env vars are set differently).
- Manual deploy from a laptop: `npx vercel` (preview) or `npx vercel --prod` (production).
- **Rollback**: Vercel dashboard → Deployments → pick the last good one → "Promote to Production".
- Environment variable changes only take effect after a redeploy.
- `vercel.json` sets the analyze endpoint's max run time to 300s and schedules the daily
  subscription check at 06:00 UTC.
- Logs: Vercel → Project → Logs. Useful searches: `ai_call_failed`, `ai_call_ok`, `analyze`,
  `[webhook]`, `[cron/subscription-check]`.
- Database changes are **not** deployed by Vercel — run SQL by hand in Supabase → SQL Editor,
  and add it to the bottom of `supabase_schema.sql` so there's a record.
- Stripe webhook must point to `https://kicksensei.app/api/stripe/webhook` (Stripe dashboard →
  Developers → Webhooks) and listen for: `checkout.session.completed`,
  `customer.subscription.created/updated/deleted/trial_will_end`, `invoice.payment_failed`.

---

## 5. Known issues and past fixes

### ⚠️ Things the new owner must do at handoff
1. **Admin email is hard-coded.** The admin page and admin APIs only work for one Gmail address,
   written directly in the code in 4 files: `app/admin/page.tsx`,
   `app/api/admin/user-lookup/route.ts`, `app/api/briefing/route.ts`,
   `app/api/stripe/restore-all/route.ts` (search for `ADMIN_EMAIL`). Change it to the new owner's
   Google address (better: move it to an env var like `ADMIN_EMAILS`).
2. **Rotate every secret** in section 3 after the transfer (new keys in Supabase, Anthropic,
   Stripe, OpenAI; update Vercel; redeploy). The previous owner's laptop holds copies.
3. Transfer ownership of: GitHub repo, Vercel project, Supabase project, Stripe account,
   Anthropic account, Google Cloud OAuth client, and the kicksensei.app domain registrar.
   The support address `support@kicksensei.app` appears in the Terms and Privacy pages.

### Open issues (not fixed yet)
- **Security — users can give themselves Pro.** The Supabase policy "Users can update own profile"
  lets a signed-in user update *any* column of their own profile from the browser, including
  `plan`, `analyses_used` and `analyses_limit`. Someone technical could set `plan = 'pro'` for free.
  Fix: restrict which columns users may update (column-level grants or a trigger that blocks
  changes to plan/billing/usage columns) and move the usage counter to the server.
- **Free-tier counter is client-side.** `analyses_used` is incremented by the browser after saving
  (`app/analyze/page.tsx`) and the monthly reset also happens in the browser, so the 5-analysis
  limit is easy to bypass. Should move into `/api/analyze`.
- **`/api/tts` has no login check** and spends OpenAI credits for anyone who calls it. Nothing in
  the app uses it — delete the route and `OPENAI_API_KEY`.
- **Admin "briefing" is broken.** `app/admin/page.tsx` calls `/api/briefing` without the login
  token, but the endpoint requires one, so it always returns "Unauthorized". Fix: send the
  `Authorization: Bearer <access_token>` header like the user-lookup call does.
- **Free-limit numbers disagree.** New users get 5 free analyses (database trigger), but the daily
  cron sets downgraded users to 15, and an old column default is also 15. Pick one number.
- **Uploaded videos are public URLs.** Anyone with a video's link can watch it, including the
  "private" kicks. Consider private buckets with signed URLs (the app serves minors — see Terms).
- **Some AI models are older.** Free-tier analysis and Coach Mike chat use
  `claude-haiku-4-5-20251001`; recruiting and the briefing use `claude-sonnet-4-6`. They work, but
  check Anthropic's deprecation schedule periodically. Coach chat, recruiting and briefing call the
  API with raw `fetch` (no retries); kick analysis uses the official SDK with retries.
- **Recruiting chat page** (`/recruiting-chatbot`) redirects to /home; the API still exists.
- **Coach-dashboard tables** (`coach_athletes`, `kick_notes`) remain in `supabase_schema.sql` but
  the feature was removed. **Leaderboard OVR** uses each discipline's *longest* kick, while the
  player OVR uses the *best-scoring* kick, so the two numbers can differ.
- **Users who switch Google accounts** get a new, empty account. Follow
  `docs/admin-relink-account.md` to move their data.
- Housekeeping: `.claude/settings.local.json`, `tsconfig.tsbuildinfo` and an empty file named
  `....` are committed but shouldn't be; there's also an empty stray `{app` folder locally.
  The `README.md` is out of date (mentions email login) — this file supersedes it.

### Past fixes (newest first — see `git log` for details)
| Date | Change | Why |
|---|---|---|
| Nov 2026 | **Scores are technique-only.** Distance/power removed from kick score, OVR and attributes; rating bands rescaled so near-perfect technique can reach Legend. Old kicks rescored with `scripts/rescore-kicks-technique.mjs` (has `--restore` from backup). | Ratings should reflect form, not leg strength. |
| Nov 2026 | **Analysis cost cut from ~$0.10 to ~$0.002, wait from ~30s to ~8s.** Removed 6 separate per-frame AI calls; one call now returns per-phase tips. Vision switched to Claude Haiku 5.5 with "thinking" off. | Cost and speed. Benchmarked in `benchmark/`. |
| Nov 2026 | **Pro is the only paid plan.** All-American and Coach plans and the Coach dashboard removed. | No subscribers on them. Shared plan list in `lib/plans.ts`. |
| Nov 2026 | **Fixed random "AI returned an unexpected response".** Root cause: the phase images were never sent, so every analysis was text-only and Claude sometimes refused in prose. Now images are sent, output is forced into a JSON schema, and failures are logged (`ai_call_failed`). | Reliability. |
| Nov 2026 | **Google-only sign-in.** Email/password disabled (parked in `components/auth/EmailPasswordForm.tsx`). | Supabase's built-in email sender was unreliable. To re-enable, follow the comment in `lib/auth/config.ts`. |
| Nov 2026 | Next.js upgraded to 14.2.35. | Security patch (Dec 2025 React Server Components vulnerabilities). |
| Earlier | Profile RLS policies added; `restore-paying-users.js` and `audit-duplicate-billing.js` scripts. | Paying users had been silently shown as free / downgraded; duplicate Stripe customers. |

---

## 6. How to update the AI knowledge base and coaching prompts

All of the AI's coaching knowledge is plain English text inside the code. You don't need to
understand programming to edit it — just edit the words between the backticks (`` ` ``).

### Where each piece lives

| What you want to change | File | What to edit |
|---|---|---|
| **Coach Mike's coaching philosophy** (what good technique is, what to never flag, training philosophy, mental game). Affects kick analysis *and* Coach Mike chat. | `lib/coachPersona.ts` | The text inside `COACH_MIKE_PERSONA` |
| What the kick analysis asks for (sections, sentence lengths, "at least 2 Good ratings" rules) | `lib/ai/kickAnalysis.ts` | The `prompt` text in `visionAnalysisWithPhases` (Pro, with images) and `textOnlyAnalysis` (Free) |
| Coach Mike chat tone, length, drill/plan rules | `app/api/coach-chat/route.ts` | The `RESPONSE STYLE` block in `system` |
| Recruiting chat topics and rules | `app/api/recruiting-chat/route.ts` | `SYSTEM_PROMPT` |
| Recruiting assessment & roadmap; OVR → division thresholds | `app/api/recruiting/generate/route.ts` | The two `prompt` texts, and the `if (ovr >= 90)…` block |
| Which AI model is used | `lib/ai/kickAnalysis.ts` (`TEXT_MODEL`, `VISION_MODEL`); `model:` lines in the chat/recruiting routes | Model name string |
| How ratings turn into scores | `app/api/analyze/route.ts` (`ratingToAttr`) and `lib/kicker.ts` (tiers) | Numbers |
| The six phase names users mark | `app/analyze/page.tsx` (`PHASES`) | ⚠️ Developer task — names are also matched in `kickAnalysis.ts` |

### Step by step: editing Coach Mike's knowledge (no coding experience needed)

1. **Open the file on GitHub.** Go to github.com/proformkicking-star/kicksensei → `lib` → `coachPersona.ts`
   → click the pencil icon (Edit).
2. **Find the right section.** The text is organized under headings in capitals:
   `DIAGNOSTIC PRIORITY ORDER`, `KEY MECHANICS`, `COMPENSATIONS`, `MENTAL GAME`,
   `CORRECTIONS — DO NOT FLAG THESE AS PROBLEMS`, `TRAINING PHILOSOPHY`.
3. **Edit the wording.** Write rules the way you'd brief a human assistant coach. What works best:
   - Be direct: "Never tell a kicker to…", "Always check … first."
   - Say *why*: the AI applies rules better when it knows the reason.
   - Put "don't flag this" items under `CORRECTIONS` — that's where the AI's past mistakes are fixed.
   - Add a new heading in capitals for a new topic (e.g. `PUNTING SPECIFICS:`).
4. **Don't break the frame.** The text must stay between the opening `` ` `` after
   `COACH_MIKE_PERSONA = ` and the closing `` ` `` at the very end. Rules:
   - Do **not** type a backtick (`` ` ``) inside the text.
   - Do **not** type `${` inside the text.
   - Quotes (`"` and `'`) and dashes are fine.
5. **Save safely.** At the bottom, choose **"Create a new branch for this commit and start a pull
   request"** (not "commit directly to main"). Write a short description like
   "Coach Mike: don't flag low follow-through on punts".
6. **Test on the preview.** Vercel posts a preview link on the pull request within ~2 minutes.
   Open it, sign in with a Pro account, analyze 2–3 kicks you know well (a good one, a bad one),
   and chat with Coach Mike about the topic you changed. Check the feedback reflects your change
   and nothing else got worse. (Preview uses the real database, so these test kicks will be saved.)
7. **Go live.** Click "Merge pull request" on GitHub. Vercel deploys to kicksensei.app in ~2 minutes.
8. **Undo if needed.** On GitHub open the merged pull request → "Revert", or in Vercel promote the
   previous deployment.

Changes only affect **new** analyses and chats; past kicks keep their saved feedback.

### Notes for developers changing prompts
- The analysis output shape is enforced by JSON schemas (`ANALYSIS_SCHEMA`,
  `PHASED_ANALYSIS_SCHEMA`) and `validateAnalysis` in `lib/ai/kickAnalysis.ts`. If you add or rename
  a field, update the prompt, schema, validator, `buildAttributes` in `app/api/analyze/route.ts`,
  and the UI in `app/analyze/page.tsx` / `app/kicks/page.tsx` together.
- The field is still named `hipRotation` for database compatibility, but the persona deliberately
  evaluates it as **forward momentum** — never cue "more hip rotation". Keep that intent.
- Ratings must be exactly `Good`, `Needs work`, `Fix this` (`RATINGS` in `lib/ai/claudeJson.ts`).
- Longer persona text = slightly higher cost per call (currently ~$0.002 per Pro analysis).
- Before switching `VISION_MODEL`, re-run the benchmark (`benchmark/run.mjs`, kept locally) or test
  several real kicks on a preview, and check Vercel logs for `ai_call_failed`.
- After deploy, watch Vercel logs for `ai_call_failed` (with the reason and raw model text) to
  catch prompts that confuse the model.
