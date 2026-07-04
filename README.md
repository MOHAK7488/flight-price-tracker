# Fare Watch

Tracks flight fares for routes you choose and pings you on WhatsApp when a
fare drops to or below a price you set. No server to babysit - a website
for managing routes, and a GitHub Actions job that checks prices on a
schedule, forever, for free.

## How it works

```
┌────────────┐   you add/edit routes    ┌───────────────────┐
│  Website    │ ───────────────────────▶ │ Supabase (Postgres)│
│ (GitHub     │ ◀─────────────────────── │  routes table       │
│  Pages)     │   shows latest fares     └─────────┬──────────┘
└────────────┘                                     │ reads routes,
                                                     │ writes latest fares
                                          ┌──────────▼──────────┐
                                          │ GitHub Actions cron  │
                                          │ (every few hours)    │
                                          │  → Amadeus: get fare │
                                          │  → WhatsApp: alert   │
                                          └───────────────────────┘
```

Three pieces, three free-tier accounts:

- **Supabase** - the database. Also provides the login for the website.
- **Amadeus for Developers** - flight fare data.
- **Meta WhatsApp Cloud API** - sends the alert message.

GitHub hosts the code, runs the scheduled checker, and serves the website -
nothing to deploy or keep running yourself.

Do the sections below **in this order** - each one feeds the next.

---

## 1. Create your Supabase project & database

1. Go to [supabase.com](https://supabase.com) → sign in (GitHub login is
   fine) → **New project**.
2. Pick/create an organization, name the project (e.g. `fare-watch`), and
   set a **database password**. Save that password somewhere safe - the
   app itself doesn't need it day-to-day (it uses API keys, not this
   password), but Supabase will ask for it again if you ever need to
   reset a connection.
3. Pick a region close to you and click **Create new project**. Wait
   1-2 minutes while it provisions.
4. You'll likely land on the **"Connect to your project"** panel (the one
   in your screenshot, with Framework / Server / Direct connection / ORM /
   MCP tabs). That's a generic wizard for auto-generating boilerplate for
   a chosen framework - we already have working code, so we don't need
   it. **Click the X in the top-right to close it.**
5. Left sidebar → **SQL Editor** → **New query**. Open `supabase/schema.sql`
   from the project folder (in the zip I gave you), copy its entire
   contents, paste into the editor, and click **Run** (or Ctrl/Cmd+Enter).
   You should see "Success. No rows returned."
6. Left sidebar → **Authentication** → **Users** → **Add user** (top
   right) → **Create new user**. Enter your own email and a password -
   this becomes the one login the website uses. There's no public sign-up
   screen by design. If there's an "Auto Confirm User" checkbox, leave it
   checked so you skip an email verification step.
7. Left sidebar → **Project Settings** (gear icon near the bottom) →
   **API** (sometimes labelled **API Keys** - Supabase has renamed this
   page a few times, but it's always reachable from Project Settings).
   Copy and save these three values - you'll paste them in as GitHub
   secrets shortly:
   - **Project URL** - looks like `https://xxxxxxxx.supabase.co`
   - **anon / public** key - a long string, safe to expose in frontend code
   - **service_role** key - a long string, **keep this one secret**,
     it has full admin access to your database

Database side done.

## 2. Amadeus (fare data)

1. Sign up at [developers.amadeus.com](https://developers.amadeus.com).
2. Go to **My Self-Service Workspace** → **Create new app**. Give it any
   name.
3. On the app's page you'll see **API Key** and **API Secret** right there
   - copy both. (API Key = client ID, API Secret = client secret.)
4. Worth knowing: this app is coded against the **test environment**
   (`test.api.amadeus.com`), which is what free self-service keys
   authenticate against. Test data is a subset of real fares, so an
   obscure route/date can come back empty even though the route exists -
   if that happens, that's the likely reason, not a bug. Check Amadeus's
   current docs if you want to move to their production tier later.

## 3. Meta WhatsApp Cloud API (sending the alert)

This is the most involved part because it's a real business messaging
platform. Exact screens shift over time in Meta's console, so treat this
as the shape of the process:

1. Go to [developers.facebook.com/apps](https://developers.facebook.com/apps)
   → **Create app** → type **Business** → add the **WhatsApp** product
   when prompted.
2. On the WhatsApp setup page, Meta gives you a free test business phone
   number and a **Phone number ID** - copy that ID.
3. Still on that page, add **your own phone number** as a verified test
   recipient (you can add up to 5 without full Business verification -
   plenty for personal use). You'll get a WhatsApp message with a code to
   confirm it.
4. Create a message template: **WhatsApp Manager → Account tools →
   Message templates → Create template**.
   - Name: `flight_price_alert`
   - Category: **Utility**
   - Language: English
   - Body text: `✈️ Price alert: {{1}} is now {{2}}, at or below your target of {{3}}.`
   - Submit for review. Utility templates like this are usually approved
     within a few hours, sometimes faster - but it's not instant, so do
     this step first thing rather than last.
5. Get a token that survives between scheduled runs: the token shown on
   the app dashboard by default is temporary (~24 hours) and will expire
   before your next scheduled check. Instead: **Business Settings → Users
   → System Users** → create a system user → assign it your app with the
   `whatsapp_business_messaging` permission → generate a token from
   there. That one doesn't expire on a timer.
6. You now have everything you need: `WHATSAPP_PHONE_NUMBER_ID`,
   `WHATSAPP_ACCESS_TOKEN`, and `WHATSAPP_TO_NUMBER` (your number, full
   international format, digits only - e.g. `919876543210`, no `+` or
   leading `0`).

If `checker/whatsapp_client.py` ever starts getting rejected with a
version-related error, check
[the Graph API changelog](https://developers.facebook.com/docs/graph-api/changelog)
and bump the `GRAPH_API_VERSION` constant - Meta retires old versions on a
rolling schedule.

## 4. Get the code into your own GitHub repo

I can't push to your GitHub for you - that needs your credentials, and you
shouldn't need to hand a personal token to a sandbox for this. Two minutes
of commands instead. Unzip the project I gave you first, then:

**Option A - if you have the `gh` CLI installed and logged in (fastest):**

```bash
cd flight-price-tracker
git init
git add .
git commit -m "Initial commit"
gh repo create flight-price-tracker --private --source=. --remote=origin --push
```

**Option B - plain git, create the repo on github.com first:**

1. Go to [github.com/new](https://github.com/new) → repository name
   `flight-price-tracker` (if you use a different name, remember to
   update `base` in `frontend/vite.config.js` to match) → leave
   "Add a README" / .gitignore / license **unchecked** (we already have
   these) → **Create repository**.
2. Then locally:

```bash
cd flight-price-tracker
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/<your-username>/flight-price-tracker.git
git push -u origin main
```

## 5. Add repository secrets

On GitHub: your repo → **Settings → Secrets and variables → Actions →
New repository secret**. Add all nine:

| Secret | Value |
|---|---|
| `SUPABASE_URL` | Project URL from step 1 |
| `SUPABASE_SERVICE_KEY` | `service_role` key from step 1 |
| `VITE_SUPABASE_URL` | same Project URL, used by the website build |
| `VITE_SUPABASE_ANON_KEY` | `anon public` key from step 1 |
| `AMADEUS_CLIENT_ID` | from step 2 |
| `AMADEUS_CLIENT_SECRET` | from step 2 |
| `WHATSAPP_PHONE_NUMBER_ID` | from step 3 |
| `WHATSAPP_ACCESS_TOKEN` | from step 3 |
| `WHATSAPP_TO_NUMBER` | your number, e.g. `919876543210` |

## 6. Turn on GitHub Pages

Repo → **Settings → Pages → Source → GitHub Actions**. That's it - the
`deploy-pages.yml` workflow (already in the repo) picks this up on the
next push.

If you named the repo something other than `flight-price-tracker`, update
the `base` path in `frontend/vite.config.js` to match, or the deployed
site's assets will 404.

## 7. Run it and verify it's alive

1. Repo → **Actions** tab → click **Deploy frontend to GitHub Pages** →
   **Run workflow** (or just push a commit - it also triggers on pushes
   to `frontend/`). Wait for it to go green.
2. Your site is now at `https://<your-username>.github.io/flight-price-tracker/`.
3. Sign in with the account you created in step 1 (section "Authentication
   → Users"), and add a route.
4. Repo → **Actions** → **Check flight prices** → **Run workflow** (this
   is what `workflow_dispatch` is for - don't wait for the 4-hour cron to
   test it). Open the run and check the logs: you should see it list your
   route and call Amadeus.
5. To confirm the WhatsApp leg end-to-end, temporarily set a route's
   target price absurdly high so it's guaranteed to be "below target,"
   re-run the checker, and confirm the message actually lands on
   WhatsApp.

---

## Day to day

- **Add a route**: origin/destination as 3-letter IATA codes (BLR, DEL,
  BOM...), a departure date, optional return date, and the fare you want
  to be alerted at or below.
- **Pause/Resume**: stops the checker from touching that route without
  deleting it.
- **Remove**: deletes it.
- **Re-alerting**: once a route drops below target and you get a WhatsApp
  message, you won't get spammed again at the same price - only if it
  drops *further*. To reset that (e.g. you want another nudge at the same
  price later), clear `last_alerted_price` for that row directly in the
  Supabase table editor.

## Tuning the check frequency

`.github/workflows/check-prices.yml` runs every 4 hours by default
(`cron: "0 */4 * * *"`). Each run costs one Amadeus API call per active
route. If you're tracking a lot of routes, either check less often or
confirm your current Amadeus free-tier quota on their site and size the
cron interval accordingly.

## Local frontend development

```bash
cd frontend
cp .env.example .env   # fill in your Supabase URL + anon key
npm install
npm run dev
```

## Known limitations, worth knowing upfront

- **GitHub Actions pauses scheduled workflows after 60 days with no repo
  activity.** A push, even a trivial one, re-arms it. If alerts silently
  stop, this is the first thing to check.
- **Amadeus test-environment data isn't guaranteed to be complete** - see
  step 2.
- This was built against API shapes and free-tier terms current as of
  early 2026. Amadeus quotas, Meta's Graph API version, and the exact
  Meta developer console flow are all things those companies change over
  time - if a step here doesn't match what you see on screen, trust the
  provider's current docs over this file.

## Ideas for later

- A `price_history` table + chart, logged on every check, so you can see
  the trend rather than just the latest fare.
- Airport name autocomplete instead of typing raw IATA codes.
- Flexible date search (cheapest day within a +/- 3 day window) instead of
  one fixed date, using Amadeus's Flight Offers *cheapest date* endpoints.
