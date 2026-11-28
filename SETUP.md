# Mina HQ: Phase 1 setup

About 15 minutes, one time. Use your **Content Studio** Supabase project.

## 1. Create the database table
Supabase → **SQL Editor** → New query → paste all of `setup-phase1.sql` → **Run**.
You should see "Success. No rows returned."

## 2. Create your login (just you)
1. Supabase → **Authentication → Users → Add user → Create new user**.
   Enter your email and a password, and check **Auto Confirm User**.
2. Supabase → **Authentication → Sign In / Providers** (on some dashboards: Settings) → turn **off** "Allow new users to sign up".
   That way no one else can create an account.
3. Supabase → **Authentication → URL Configuration** → set **Site URL** to your Mina HQ address,
   e.g. `https://panimre.github.io/mina-hq/`. "Forgot password" emails need this.

## 3. Project keys
Already filled in for you in `js/config.js`. Nothing to do.

## 4. Put it on GitHub Pages
1. GitHub → **New repository** → name it `mina-hq`. Private is fine if your plan supports Pages for private repos; otherwise public is OK, since there's no personal data in the files.
2. **Add file → Upload files** → drag in everything from this folder, **keeping the `css` and `js` folders**.
3. **Settings → Pages** → Source: *Deploy from a branch* → `main` / root → Save.
4. Open `https://panimre.github.io/mina-hq/` after a minute or two.

Note: the app won't run if you double-click `index.html` on your computer. It has to be opened from the GitHub Pages address.

## 5. Bring your Vision Hub data over
1. Open your old Vision Hub file → **Settings & Backup → Export backup** (a `.json` file downloads).
2. In Mina HQ, use the welcome banner (or Settings → **Choose Vision Hub backup**) and pick that file.

## 6. Add it to your iPhone
In Safari, open the address → Share → **Add to Home Screen**.

## What's in the folder
- `index.html`: the page
- `css/hq.css`: the look
- `js/config.js`: your Supabase URL and key (the only file you edit)
- `js/db.js`: sign-in and saving
- `js/app.js`: Vision Hub, calendar, dashboard
- `js/sections.js`: the EndoChat and Content placeholders (replaced in later phases)
- `setup-phase1.sql`: the database table

---

# Phase 2: Money

1. Supabase → **SQL Editor** → paste all of `setup-phase2.sql` → **Run**.
2. GitHub → your `mina-hq` repo → **Add file → Upload files** → drag in everything from this folder again (index.html, css, js…). GitHub replaces the old files. → **Commit changes**.
3. Wait a minute, open Mina HQ, and go to **Money**. Check the **Bills list** first, then tap **Enter today's balances**.

---

# Phase 4: EndoChat Studio

EndoChat Studio now has its own page inside Mina HQ (`endochat.html`). It keeps its coral look and every feature, uses the same Mina HQ login, and has a **← Back to Mina HQ** link.

## Step 1. Make the database table and file storage (2 minutes)
Supabase → **SQL Editor** → **New query** → paste all of `setup-phase4.sql` → **Run**. You should see "Success. No rows returned."

## Step 2. Upload the files to GitHub
GitHub → `mina-hq` repo main page → **Add file → Upload files** → drag in **every file from this folder** → **Commit changes**.
New files this time: `endochat.html`, `endochat-app.js`, `endochat-shim.js`, `endochat.css`, `setup-phase4.sql`, `claude-function.ts`.
Changed files: `index.html`, `app.js`, `sections.js`.

**Your logo:** also upload your EndoChat logo image and name it `endochat-logo.png` (or `.webp` / `.jpg`). Until you do, the Studio shows a coral "EC" circle.

## Step 3. Bring your EndoChat data over (2 minutes)
1. Open your **old** EndoChat Studio on claude.ai → **Settings** → **Copy backup**.
2. Open Mina HQ → **EndoChat** → **Settings** → **Restore from backup…** → paste → **Restore**.
This brings over your 9 seasons, 36 episodes, 49 launch tasks, your brand settings, templates, weekly posting plan and your one started script. (You had no guests, posts or uploaded files yet.)

## Step 4. Turn on AI writing (optional, 10 minutes)
The AI Studio (captions, scripts, newsletters) runs through a private Supabase function so your Anthropic key never sits in the website.
1. Get an API key at **console.anthropic.com** → API Keys → Create key. Copy it.
2. Supabase → **Edge Functions** → **Secrets** → **Add new secret**: name `ANTHROPIC_API_KEY`, value = your key → Save.
3. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**. Name it exactly `claude`.
4. Delete the sample code, paste everything from `claude-function.ts`, then **Deploy**.
5. Leave "Verify JWT" **on**. Only you (signed in) can use it.

6. **Optional backup:** if you also add a secret named `OPENAI_API_KEY` (from platform.openai.com → API keys), the function switches to ChatGPT whenever Claude can't answer (out of credit, outage, overloaded). The draft then says "written by ChatGPT (backup)". To choose a specific ChatGPT model, add `OPENAI_MODEL`; otherwise it uses `chat-latest`.

Until this is done, everything else works; the Generate button just says the AI function isn't set up yet.

## Checks
- Open `https://panimre.github.io/mina-hq/endochat.html`. You land in the Studio (or the login screen first, then the Studio).
- Upload a test image in an episode's **Files** tab, then delete it. Files are private to your login.
- Your old claude.ai Studio still works. Once you're happy with the new one, stop using the old one so your work lives in one place.

---

# Goals rework (no database step needed)

Upload the changed files to the repo main page: `index.html`, `app.js`, `hq.css`. Your existing goals carry over automatically.

What's new:
- **Steps inside every goal**, each tagged Q1–Q4 (or picked up from its due date). Once a goal has steps, its progress fills in on its own.
- **Three views** on the Goals page: Cards, Board (Not started · In progress · On hold · Done, drag or use the menu) and Timeline (2027 by quarter, 🏁 marks deadlines).
- **"Steps due this quarter"** card at the top, plus area and quarter filters.
- **Brand goals:** EndoChat, Master The Material, IB Unity, Mina Tutors Me, Bossy Fit By Mina and Moments of Mina, with a new **Brands** page in the sidebar (one tab per brand).
- Tap any goal to open its full page.

---

# Daily planner (no database step needed)

Upload the changed files to the repo main page: `index.html`, `app.js`, `money.js`, `hq.css`.

- **Today** is now at the top of the sidebar, and the Calendar has a **Day** button. Tapping a date in Month view opens that day; the small ＋ in each date still adds an event.
- Each day has: **Top 3 priorities**, a **to-do list** (send unfinished items to tomorrow, or bring yesterday's over in one tap), and a **check-in** (mood, energy, notes, grateful for, today's win, tomorrow's focus).
- **Also on this day** pulls in your calendar events, goal steps due (plus overdue ones on today), bills and moves from Money (check off your moves right there), EndoChat tasks, releases, recordings and posts, and this week's habits.

---

# Apple Pencil handwriting (no database step needed)

Upload to the repo main page: `index.html`, `app.js`, `money.js`, `hq.css` and the new `ink.js`.

**Turning handwriting into text** uses the same private AI function. If you already deployed it, open it in Supabase → Edge Functions → `claude` → Code, replace everything with the new `claude-function.ts`, and Deploy again (it can now read images). If you haven't set it up yet, just follow Phase 4, Step 4.

Where you can write:
- **Today / Day view:** a handwritten page for every day, with "Add to Notes" after you turn it into text.
- **Notebook** (new, in the sidebar): name, flip through and delete free pages.
- **Monthly Reset** and **Quarterly Reset:** a handwriting page under the typed questions (Q1–Q4 tabs on the quarterly page).

Tools: pen (pressure-sensitive), highlighter, eraser, 5 colors, 3 sizes, undo/redo, lined / dot grid / blank paper per page, ＋ for more space, and ✨ To text. By default only the Pencil (or a mouse) draws and fingers scroll; tap ☝︎ to let fingers draw too.

Tip: Apple's **Scribble** still works in every regular text box (Settings → Apple Pencil → Scribble) if you want writing to turn into typed text right away.

---

# Phase 5: Content Studio

Content Studio now opens as its own page in Mina HQ (`content.html`), with its pink look and features, your Mina HQ login and a **← Back to Mina HQ** link. Your existing posts and ideas stay in the same tables.

## Step 1. Lock your content tables to your login (1 minute)
Supabase → **SQL Editor** → **New query** → paste all of `setup-phase5.sql` → **Run**.
Important: until you run this, the old Content Studio tables can be read by anyone with your public key, because that app had no login. After it runs, only you can see them. (The old Content Studio page will stop loading data after this; that's expected.)

## Step 2. Upload
Upload every file from the zip to the repo main page (see "Upload everything at once" below).

## Step 3. Bring over the device-only tables
The old Content Studio kept **products, course modules, checklists and orders** only in the browser you used. Open the new Content Studio **in that same browser**: if both apps live on panimre.github.io, they're brought over automatically. If not, use **Settings → Import tables from a file**.

## How it fits together
- **EndoChat posts are made in EndoChat Studio.** They show on the Content calendar (tap to open EndoChat Studio). Choosing EndoChat in the composer sends you there. Your older EndoChat posts saved in Content Studio still show and can be edited.
- **Scheduled posts show in Mina HQ:** on the Calendar (pink "Content" category; tap to open), in Today / Day view (with **Mark posted**), and on the dashboard's Content tile (posts this week, due today).
- **AI captions** use your private AI function (Phase 4, Step 4). No key is stored in the browser.
- **Photo/video uploads** go to the `content-media` storage bucket. Only you can upload or delete; the links themselves are public so they work wherever you post them.
- **Brands (7):** Moments of Mina, Bossy Fit, EndoChat, Mina Tutors Me, **IB Unity** (was IBWorld; same posts), **Master The Material** (new: ideas, post queue, offerings pipeline, client & project queue) and Made By Mina.
- **Buffer** (a paid tool that auto-posts to social apps) is turned off. Say the word if you want it later.


---

# Phase 3: Made by Mina (no database step needed)

The Made by Mina page now has three tabs:
- **Goals & Milestones:** your Made by Mina goals and milestones, as before.
- **Inventory:** your Blanks app, rebuilt inside Mina HQ. Color × size grids, cost and value, low-stock alerts, a Reorder list with supplier links and restock cost, and a History of every change. Tap a box to log "Used for an order", "Damaged", "Restocked" or a recount, or use **Edit counts** to type them all at once.
- **Orders:** custom orders with client, due date, price, paid and status. Overdue orders are highlighted, and orders due today show on the Today page. These are the same orders as Content Studio's Made By Mina table, so they stay in sync.

**Bring over your blanks:** Made by Mina → Inventory → **Import Blanks backup** → choose `mbm-blanks-backup.json` (sent to you separately; keep it off GitHub). That brings in your 4 styles, all counts and the change history.

---

# Upload everything at once
GitHub → `mina-hq` repo main page → **Add file → Upload files** → drag in **every file from mina-hq-all.zip** (plus your `endochat-logo.png`) → **Commit changes**. Then run, in order: `setup-phase2.sql` (if not done), `setup-phase4.sql`, `setup-phase5.sql`, deploy the `claude` function, restore your EndoChat backup, import your Blanks backup, and enter your Money balances.
