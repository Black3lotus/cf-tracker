# CP-tracker
Creating a tracker to track my cp journey.

# CP Tracker (Black Lotus)

CP Tracker is a personal Codeforces dashboard that runs in your browser. It shows your progress, keeps notes on the problems that matter to you, compares you with another person, and collects practice problems from what your friends solve.

It is plain HTML, CSS and JavaScript. There is no framework, build step, server account or database to set up.

## Contents
- [Getting started](#getting-started)
- [The pages](#the-pages)
- [How syncing works](#how-syncing-works)
- [Your data and backups](#your-data-and-backups)
- [Troubleshooting](#troubleshooting)
- [Limitations](#limitations)
- [For developers](#for-developers)

## Getting started

You need a modern browser, Python 3 and an internet connection.

1. Open the `cp-tracker` folder in VS Code (**File → Open Folder**).
2. Open a terminal (**Terminal → New Terminal**).
3. Start a local server:

   ```
   python3 -m http.server 8000
   ```

   On Windows, use `python` instead of `python3`.
4. Open `http://localhost:8000` in your browser.
5. Go to **Settings → My handle**, type your Codeforces handle and save it.

Press `Ctrl+C` in the terminal to stop the server.

**Always use the same address and port.** The browser stores your data per address, so opening `index.html` directly, or changing the port, will look like an empty app.

### Your handle and other handles
- **My handle** (Settings) is you. Compare, syncing and goals use it.
- The **handle box at the top** lets you look at anyone's profile. If you have already saved your handle, this does not replace it.

Until a handle is loaded, the app shows sample data.

## The pages

### Dashboard
Current and maximum rating, rating chart, recent submissions, Gold Problems due for revision, upcoming contests and a 12-month activity heatmap. Hover over a square to see the number of submissions that day.

### Problems
The Codeforces problem list. Search by name or ID, filter by topic, rating range and status (solved, unsolved, Gold), and sort by rating. **Mark Gold** saves a problem for revision.

### Gold Problems
Problems you chose yourself, grouped by topic or by rating. Each one has a notes box. A good note records the key idea and the mistake you made.

Revision is scheduled in three steps: **3 days** after marking, then **10 days** after you press *Revised*, then **30 days** after the next. After the third review it is marked complete.

### Solutions
Your submissions, filtered by a From and To date (both days included). It shows accepted ones unless you choose *All verdicts*.

To read your own code inside the app:
1. Create a key at <https://codeforces.com/settings/api>.
2. Enter the key and secret in **Settings** and save.
3. Press **Load my code** on the Solutions page.

Codeforces gives source code only for your own account. For other people, use **Open on Codeforces**.

### Practice Sets
Lists of problems to work through.
- Create a set, then enter any handle and press **Browse**.
- Filter by their first N months, a date range, topic, or rating (*exactly*, *and above*, *and below*, *between*).
- Add problems one at a time, or use **Add unsolved** to add everything that matches.
- Solved problems are hidden. Choose *Show solved* to see them.
- View a single rating, or sort low to high or high to low.

### Peers
Sheets that fill themselves from your friends' solves. A sheet appears in Practice Sets too.
1. Create a sheet, with optional rating limits.
2. Add friends to it by handle.
3. Press **Open sheet**.

| Limits filled in | What is added |
|---|---|
| Lower and upper | Ratings between them, including both |
| Lower only | That rating and above |
| Upper only | That rating and below |
| Neither | Everything |

- Only problems first solved on or after the day you add a friend are included.
- Each problem appears once, with the number of friends who solved it. Hover to see who.
- A problem you remove is not added again by friends.
- Removing a friend keeps the problems already added.
- Unrated problems are left out of sheets with limits until Codeforces rates them.

Example: a *Batchmates* sheet from 1100 to 1200, and a *Seniors* sheet from 1100 to 1400.

### Compare
You against one other person.
- Set the number of months for each side, for example theirs 5 and yours 4.
- Optionally set a starting month. If blank, the range starts at that person's first submission.
- See totals, active days, streaks, attempts per solve, contests, rating curves, daily submissions, solved problems by rating and topic, and verdicts.
- **They solved, you have not** can be filtered by rating and added to a practice set.

A newer account may not have as many months of history as you asked for. Check *Days covered*.

### Contests
Upcoming Codeforces contests in your local time, plus your past rated contests with a box for notes such as "what went wrong".

### Analytics
Solved counts by rating (bar chart) and topic, verdict breakdown, and an **upsolve queue** of unsolved problems from your contests.

### Goals
Set a target rating and a number of new problems per week. Weeks start on Monday.

## How syncing works

| What | When |
|---|---|
| Your solved problems | On open, every 5 minutes, and with **Sync** |
| Friends' solves | On open, every 10 minutes, and with **Check now** |

Syncing only happens while the app is open. When you reopen it, it catches up.

Codeforces allows one request every 2 seconds, so requests wait in a queue. With 30 friends, one check takes about a minute. Each check reads a friend's latest 1,000 submissions.

## Your data and backups

Gold marks, notes, goals, practice sheets and your handle are stored in your browser (IndexedDB). Nothing is uploaded to a server of ours, because there isn't one. The app talks to Codeforces and loads fonts from Google Fonts.

- **Export JSON** (Settings) downloads a backup. Do this regularly, as clearing browser data deletes everything.
- **Import** restores a backup and replaces what is saved.
- Your API key and downloaded code are **not** included in backups.

**API key safety:** the key and secret are saved unencrypted in your browser. Never write them into the code or push them to GitHub. On a shared computer, press **Delete key and code**.

## Troubleshooting

| Problem | What to try |
|---|---|
| A change is not showing | Hard-refresh: `Ctrl+Shift+R` (`Cmd+Shift+R` on Mac) |
| My notes disappeared | Check you are on `http://localhost:8000` |
| "Could not load" a handle | Check the spelling and your connection, then retry |
| No handle suggestions | Type at least 2 letters and wait; the first download is large |
| Code does not load | Check the key belongs to your handle and your computer clock is correct |
| The shadow does not move | Turn off "reduce motion" in your system settings |

For anything else, press `F12`, open **Console** and copy the red error message.

## Limitations
- Codeforces only. Practice on other sites is not counted.
- Handle suggestions may miss unrated or inactive accounts.
- Some gym problem links may not open correctly.
- "First N months" means from the first Codeforces submission, not from when someone started programming.
- The app was tested in a headless browser with stand-in data. Behaviour with real accounts, especially code loading, may still need fixes.

## For developers

| File | Purpose |
|---|---|
| `index.html` | Page structure: sidebar, header and content area |
| `style.css` | Colours, layout, tables, charts, heatmap |
| `app.js` | Storage, Codeforces API, pages, events and the shadow animation |

Inside `app.js`:
- `api()` queues requests; `cached()` stores responses.
- `db()` reads and writes IndexedDB.
- `views` holds one function per page.
- `feed()` and `syncPeers()` fill the peer sheets.
- `stats()` and `compareRows()` build the comparison.
- `shadow()` draws the Black Lotus animation on a canvas.

To add a page, add its name to `PAGES`, an icon to `ICONS`, and a matching function in `views`.
