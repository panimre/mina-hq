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

# Notebook: notebooks, subjects and pages (no database step needed)

Upload `index.html`, `app.js`, `hq.css`, `ink.js` and the new `notebooks.js`.
- **Shelf:** each notebook is a colored cover with an icon. Your starred pages are pinned above it, and search covers page titles, typed notes and handwriting you've turned into text.
- **Subjects:** colored tabs inside a notebook. Edit a subject to rename it, recolor it or change its tab position.
- **Pages:** an Apple Pencil page plus an optional typed-notes box. Templates: lined, dot grid, blank, Cornell notes, to-do list, meeting notes and weekly plan (you can switch on any page). Star, reorder (drag or ↑ ↓), move to another subject or notebook, and flip to the previous/next page.
- Pages you made in the old single Notebook move into **My Notebook › General** automatically.

---

# Build 10: weekly view, satisfaction wheel, calendars, notifications, widgets

## What changed (just upload, no setup)
- **Focus view** button removed.
- **Today** is simpler: Top 3, To-dos and "Also on this day". The Apple Pencil page and the Check-in card are gone. Anything you wrote in them is still saved, just hidden.
- **Weekly view**: a Day | Week toggle on Today, a **Week** tab on the Calendar, and a "This week" card on the Dashboard. It shows 7 day columns, a weekly Top 3 and to-dos, open action steps, and a weekly review.
- **Action steps**: "Steps" are now called action steps. You can check them off on goal cards, the Board view, the goal page, Today/Week, Brands and the life-area pages.
- **Satisfaction wheel**: on the Monthly reset and Quarterly reset pages. Rate the 8 areas from 1 to 10. Past wheels appear under "Your history"; tap one to lay it over the current wheel as a dashed line.
- **Everything preset is editable**: on Career, Made by Mina, Home, Wellness, Relationships and Travel, use ✎ Edit heading, ＋ Add focus card and ＋ Add milestone. The ↑ ↓ ✎ ✕ buttons on each card or milestone reorder, edit or delete it. The Quarterly reset priorities work the same way.
- **Sidebar**: a **Brands** section. Tap ▸ to show Made by Mina, EndoChat, Content Studio and your other five brands.
- The notebook rework is included.

## N1. Run the new SQL (2 minutes)
Supabase → **SQL Editor** → New query → paste all of `setup-phase6.sql` → **Run**.
The last line should show one row: `mina-hq-notify | * * * * * | true`.
If you get an error about `pg_cron` or `pg_net`, go to **Database → Extensions**, turn on **pg_cron** and **pg_net**, then run the file again.

## N2. Deploy the "hq" function (3 minutes)
Calendars and notifications both need it.
1. Supabase → **Edge Functions** → **Deploy a new function** → **Via Editor**. Name it exactly `hq`.
2. Delete the sample code, paste everything from `hq-function.ts`, then click **Deploy**.
3. Open the function's **Details** tab and turn **Enforce JWT verification** (sometimes called "Verify JWT") **OFF**. Then save.
   The every-minute reminder check has no login, so the function checks for itself instead. Your calendar links and devices are still only reachable with your Mina HQ login.
4. You don't need to add any secrets.

## N3. Connect your calendars
In Mina HQ: **Settings → Connected calendars → ＋ Connect a calendar**. Give it a name, paste the link, pick a color.
Anyone with these links can see the calendar, so don't share them. They're stored only in your Mina HQ account.

**Google Calendar** (on a computer; the phone app can't do this):
calendar.google.com → ⚙ Settings → under "Settings for my calendars" click the calendar → scroll to **Integrate calendar** → copy **Secret address in iCal format** (it ends in `basic.ics`). Repeat for each calendar you want, such as family.

**iCloud / Apple Calendar** (iPhone): Calendar app → **Calendars** → tap ⓘ next to the calendar → turn on **Public Calendar** → **Share Link…** → **Copy**. The link starts with `webcal://`, and that's fine.
A "public" iCloud calendar isn't listed anywhere. Only someone who has the link can see it.

**Outlook / Microsoft 365 (school)**: Outlook on the web → ⚙ Settings → **Calendar → Shared calendars** → **Publish a calendar** → pick the calendar and **Can view all details** → **Publish** → copy the **ICS** link.
If "Publish a calendar" is missing or greyed out, BCPS has turned it off. You can forward school invites to your Google calendar instead.

Events refresh every time you open HQ, and you can tap **Refresh** on a calendar in Settings. Use the colored chips above the Calendar to show or hide each one.

## N4. Turn on notifications (iPhone and iPad, iOS 16.4+)
Do this on each device:
1. Open `https://panimre.github.io/mina-hq/` in **Safari** → Share button → **Add to Home Screen** → Add.
2. Open Mina HQ **from the new Home Screen icon** and sign in. You sign in once more here, because the icon is separate from Safari.
3. **Settings → Notifications → 🔔 Enable on this device** → Allow.
4. Tap **Send test notification**.

Pick which alerts you want and their times in the same card: Morning summary, Event reminders, Due & overdue, Weekly review, and Monthly & quarterly resets.
Reminders are planned from what's in HQ the last time it was open on any device, two weeks ahead. Open it now and then, and anything you change on any device updates the plan.
If nothing arrives: check iPhone Settings → Notifications → Mina HQ, and check that the `hq` function is deployed (N2) and the SQL ran (N1).

## N5. Widgets (Scriptable)
1. Install **Scriptable** (free) from the App Store.
2. Open Scriptable → **＋** → paste everything from `mina-hq-widget.js` → tap the title at the top and rename it **Mina HQ** → Done.
3. Tap the **Mina HQ** script once → choose a preview → sign in with your Mina HQ email and password. Your login is saved in Apple's Keychain on this device.
4. Home Screen → long-press an empty spot → **＋** (top corner) → **Scriptable** → pick a size → **Add Widget**.
5. Long-press the new widget → **Edit Widget**:
   - **Script**: Mina HQ
   - **When Interacting**: Open URL (it opens the right HQ page)
   - **Parameter**: `today`, `week` or `goals`
6. Repeat for each widget and size. On iPad, Extra Large works too.
7. Lock Screen: long-press the Lock Screen → **Customize → Lock Screen** → tap the widget area → **Scriptable** → add a rectangular, round or inline widget → tap it → choose Mina HQ and a Parameter.

iOS refreshes widgets about every 15–30 minutes. They show what HQ last shared, so open HQ now and then to keep them current.

---

# Build 13: studios inside HQ and more printing

**Upload only.** Upload every file from the zip to GitHub as usual.

- **EndoChat and Content Studio** now open inside Mina HQ (Sidebar → Brands). Their menus are tabs across the top.
  - **⤢ Full screen** opens a studio on its own page.
  - **↻** reloads a studio if it ever looks stuck.
- **New printable pages:** Week (Today → Week → 🖨 Print), 30·60·90 Plan and 2027 Reflection.
- **Fitness and Nutrition print:** choose "Just the weekly planner" or "Whole page." It prints the week you're viewing.
- **Note for future builds:** `content.html` is now edited directly. Don't regenerate it from the old build script.

---

# Build 12: new sidebar, health planners, Plan and Reflect, printing

**Upload only.** There's no SQL to run this time.
GitHub → `mina-hq` → **Add file → Upload files** → drag in every file from the zip → **Commit changes**. Refresh HQ.

- **Sidebar:**
  - Tap ▾ / ▸ to open or close a section. Each device remembers what you left open.
  - Tap ☆ next to a page to pin it under Favorites.
  - Small numbers show what's due today.
- **Health and Wellness:** opens to Fitness (weekly workout planner), Nutrition (weekly meals, saved meals, grocery list) and Self-Care (your habit tracker).
  - When you add or edit a Wellness goal, set its Health area so it shows on the right page.
- **Curriculum Development:** IB Unity, Master The Material and Mina Tutors Me as tabs. Bossy Fit By Mina is hidden, and its goals are kept in Goals.
- **Monthly and Quarterly Reflection:** Plan | Reflect tabs.
  - Tap ✎ Edit these prompts to change any prompt.
  - Your old answers show under "Earlier answers."
- **Print:** the 🖨 Print button is on Monthly and Quarterly Reflection, Goals (and each goal), 2027 Vision, Finances and every life-area page. Choose "With my answers" or "Blank."
- **Connected calendars:**
  - In Settings, each calendar has **Week view** and **Reminders** switches. Promo Plan starts with both off.
  - Tap a synced event to see its details, with a button to edit it in Google, Apple Calendar or Outlook.
- **Widgets:** update the Scriptable code again (same steps as Build 11, step 3) to show today's workout and meals, and to keep Promo Plan off the week widget.

---

# Build 11: pink & gold, glitter, photos, bigger widgets

## 1. Upload the files
GitHub → `mina-hq` → **Add file → Upload files** → drag in every file from the zip → **Commit changes**. Refresh HQ.
Colors follow your device: pink, white and gold in Light Mode, and black, gold and pink in Dark Mode.
To change the sparkle on a device, go to **Settings & Backup → Sparkle level**: Full glam, Subtle or Off.

## 2. Turn on photo uploads (1 minute)
Supabase → **SQL Editor** → New query → paste all of `setup-phase7.sql` → **Run**. The last line should show `hq-images | false`.
Until you do this, pasting image links works, but uploads won't.

Where photos go:
- **Dashboard:** 📷 **Add banner photo** at the top right of the big header.
- **2027 Vision:** scroll down to **Vision board** → **＋ Add image**. Use ↑ ↓ ✎ ✕ on a photo to move, edit or remove it.
- **Career, Made by Mina, Money, Home, Wellness, Relationships, Travel and each brand on Brands:** 📷 **Add header photo** at the top.

## 3. Update your widgets
Open Scriptable → tap and hold **Mina HQ** → **Edit** (or tap the ⋯ on it) → select all the code → delete → paste the new code from `mina-hq-widget.js` (or the `-COPY-THIS.txt` file) → **Done**. Your widgets update by themselves within a few minutes.

## 4. New Home Screen icon (each iPhone/iPad where you added HQ)
1. Press and hold the old Mina HQ icon → **Remove App** → **Remove from Home Screen** (or Delete Bookmark). Your data is safe, because it lives in your account.
2. Safari → `https://panimre.github.io/mina-hq/` → Share → **Add to Home Screen** → Add.
3. Open it from the new icon → sign in → **Settings → Notifications → Enable on this device**.

---

# Upload everything at once
GitHub → `mina-hq` repo main page → **Add file → Upload files** → drag in **every file from mina-hq-all.zip** (plus your `endochat-logo.png`) → **Commit changes**. Then run, in order: `setup-phase2.sql` (if not done), `setup-phase4.sql`, `setup-phase5.sql`, `setup-phase6.sql`, `setup-phase7.sql`, deploy the `claude` and `hq` functions, restore your EndoChat backup, import your Blanks backup, and enter your Money balances. Then follow N3–N5 above for calendars, notifications and widgets.
