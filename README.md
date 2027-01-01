# Summit

An offline-capable daily savings, habit and goal tracker built with HTML, CSS and JavaScript. There are no runtime dependencies or build steps.

## Using the tracker

- **Overview** opens with today in one line: habits left, bills due and the next deposit. The chart shows where your balance has been (pale) and where your plan takes it (bright). Drag across it, or use the arrow keys, to read any day.
- **Savings** draws your target on the mountain. Height is money, so half way up is half saved. There are camps at 25, 50 and 75%, each with the date you reached it or are due to. Slide a finger up the ridge to read any amount. The ring near the top is where your plan gets to by the projection date.
- **What if** models extra money on each remaining deposit and shows how much sooner you would reach the target. **Add it to my plan** makes it real.
- **Pots** split your savings by purpose. They never change the balance and never block a withdrawal. If pots hold more than you have saved, Summit says so.
- **Deposit plans** can be one-off, weekly, fortnightly or monthly. The alternate amount applies to every second payment. Overlapping plans are added together. A logged payment replaces its planned amount, even when early or different.
- **Bills** shows the month as a strip, with taller marks for bigger bills. Bills that go out automatically ask for one tap to confirm after the date, and are not called overdue. When you add a bill that started in the past, its earlier payments can be marked paid in one go. Bills never deduct from savings. To stop a bill, give it an end date.
- **Payday** takes the bills and planned savings between one payday and the next off your take-home pay. Only bills in your main currency are counted.
- **Reminders** creates a calendar file with your due dates, deposits and an optional evening check-in. The phone's calendar does the alerting, so it works with Summit closed.
- **Habits** can be ticked once or counted towards a daily number. Tap an icon for its history. Taking a day off or pausing keeps the streak. Drag to reorder.
- **Goals** can count check-ins, follow your balance, be a pot, or be logged by hand. Each one says whether you are on pace.
- **Undo** appears after every change.

### New in Summit 3

- **Pull to save.** On Savings, hold the light and pull. The rope pays out in notches, and the light climbs by what the amount is really worth.
- **Type it.** The + button reads plain sentences: `saved 50 from selling my bike`, `netflix 10.99 monthly on the 12th`, `gym done`, `skipped coffee`, `paid rent`, `goal read 12 books by december`. It shows what it understood and waits for a tap.
- **Skip it, bank it.** One tap logs the price of something you didn't buy. Edit the list in Settings.
- **Patches.** Fourteen, worked out from real entries and dated to the day they were earned. Once earned they stay, even if a target changes.
- **The sky** follows the clock, with the real phase of the moon. Each star is one of your perfect days.
- **Swipe** a habit or bill right to settle it, left for the other option. **Slide** a thumb along the bottom bar to switch screens.
- **Hold the dots** to peek when amounts are hidden.
- **Share cards** are see-through PNGs with no amounts on them.
- **Settings** has sounds (off until you turn them on), touch feedback, calmer motion, a start screen, a cover for amounts at opening, and a spreadsheet export.

The balance equals the opening amount plus logged deposits less withdrawals. The projection adds unlogged payments dated today through the chosen date. There is no interest model, bank integration or movement of money.

## Data and installation

New entries are kept in local storage on the current origin in this browser. There is no cloud sync. Use **Settings → Backup and restore** before moving to another device, clearing browser data or installing the app. Restore it on the destination. Summit also keeps one automatic copy from before the first change of each day, for when something goes wrong. JSON backups include private records in plain text. Keep them out of source control. The eye icon hides amounts on screen. Editing forms still show amounts.

Use a trusted hosting origin. Other applications hosted on the same origin can share browser storage. The public distribution includes only static application files and no account data. The service worker keeps one complete copy of the interface after the first online load and is scoped to this folder. Later versions download in the background and wait for the Update button. A personalised, owner-only preview should stay private and avoids offline caching.

To install on iPhone, open the tracker in Safari, open Share, choose Add to Home Screen and tap Add. Open it from the icon for daily use.

## Development

Use a recent Node.js version. There is no build step and nothing to install. Serve the folder over HTTP or HTTPS.

1. Make your change.
2. Run `npm run stamp`. It fingerprints the files so phones notice the new version.
3. Run `npm test`. It fails if the stamp is out of date.

| File | What it does |
| --- | --- |
| `model.js` | Dates, money, habits, bills, pots and validation. No screen code. |
| `app.js` | Screens, forms and saving |
| `climb.js`, `chart.js` | The mountain, the sky, the share card and the balance chart |
| `patches.js` | Patches: who has earned what, and the needlework |
| `phrases.js` | Turns a typed sentence into something to save |
| `sound.js` | Every sound, made in code |
| `icons.js`, `icons-solid.js` | Line icons for controls, solid ones for things |
| `calendar.js` | Calendar reminders |
| `sw.js`, `version.js`, `tools/stamp.js` | Offline copy and updates |

The interface uses DM Sans, Lucide icons and Phosphor icons. Licence files are bundled with the assets.

## GitHub Pages

Use the main branch and its root directory as the Pages publishing source. No server or build process is required.
