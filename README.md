# CP Tracker · Black Lotus

My competitive programming dashboard. It tracks my Codeforces and AtCoder practice, keeps the problems I want to remember, and has a very strict Sensei who is never impressed.

Plain HTML, CSS and JavaScript. No framework, no build step, no server.

**Live site:** https://cf-tracker-ebon.vercel.app

Open it and save your handle in **Settings**.

## What it does

- **Dashboard:** rating, today's and this week's solves, heatmap, contests and revisions.
- **Problems and solutions:** search by topic or rating, filter solves by date, read your own code (needs a Codeforces API key).
- **Gold Problems:** the ones worth remembering, with notes, code, photos and revision reminders.
- **Practice sets:** add problems by link, or copy them from anyone's profile.
- **Peers:** sheets that fill up as friends solve problems, within rating limits you choose.
- **Compare:** a head-to-head duel with another person.
- **Algorithms:** your standard C++, Python and Java code, ready to copy or open in VS Code.
- **Sensei:** comments on everything. Set him to Full, Calm or Off in Settings, and add your own music.

AtCoder solves count in your stats. Ratings and friend features are Codeforces only.

## Gold star on Codeforces

1. Open `brave://extensions` and turn on **Developer mode**.
2. Click **Load unpacked** and choose the `cp-star-extension` folder.
3. Click the ☆ beside any problem title.

If your site address changes, update it in the extension's `manifest.json`.

## Good to know

- Your data stays in your browser, separately for each address. Use **Export** in Settings to back it up.
- Your API key is stored only in your browser. Never commit it.
- Syncing happens only while the site is open.

## Files

| File | What's inside |
|---|---|
| `index.html`, `style.css` | Layout and theme |
| `app.js` | Data, pages and syncing |
| `lotus.js`, `lotus.css` | Opening scene and background figure |
| `sensei.js`, `sensei.css` | Sensei, duel, music and effects |git