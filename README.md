# ProForm AI Lab

AI-powered kicking analysis app.

## Setup

### 1. Supabase Database
- Go to supabase.com → your project → SQL Editor → New Query
- Paste the contents of `supabase_schema.sql` and click Run

### 2. Enable Google Auth in Supabase
- Go to Authentication → Providers → Google → Enable
- Add your Google OAuth credentials (or skip for now, email/password will work)

### 3. Install and run locally
```bash
npm install
npm run dev
```
Open http://localhost:3000

### 4. Deploy to Vercel
```bash
npx vercel
```
- Follow the prompts
- Add your environment variables in Vercel dashboard → Settings → Environment Variables

## Environment Variables
Copy `.env.local` values into Vercel:
- NEXT_PUBLIC_SUPABASE_URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY
- SUPABASE_SERVICE_KEY
- ANTHROPIC_API_KEY

## Features
- Email + Google login
- AI kick analysis powered by Claude
- OVR rating system (like Madden)
- Kick history with full feedback
- Progression charts
- Milestone unlocks
