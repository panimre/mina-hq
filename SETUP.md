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
