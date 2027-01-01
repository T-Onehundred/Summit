# Summit

An offline-capable daily savings, habit and goal tracker built with HTML, CSS and JavaScript. There are no runtime dependencies or build steps.

## Using the tracker

- **Overview** shows how much is saved and what the balance could be on a chosen date. Tap the date to try 1, 3, 6 or 12 months or any custom date. Drag across the chart or use the arrow keys to read the end-of-day balance.
- **Savings** supports one-off, weekly, fortnightly and monthly plans. The alternate amount applies to every second occurrence starting with the second payment. Use a second schedule to change the amount from a specific date. Overlapping schedules are added together.
- **Log deposit** under the chart defaults to the next scheduled payment. Select Extra deposit to leave planned payments unchanged. A linked payment replaces the planned amount, even when paid early or at a different value. Activity records can be edited or deleted.
- **Projection breakdown** shows monthly totals. Past unpaid deposits are excluded. Unlogged payments from the past 60 days can be reviewed on the Savings screen. The What if slider models extra money on each remaining deposit without changing the plan.
- **Bills** creates one-off or recurring due dates. Tap a check to mark a payment or open a bill to enter the actual amount and date. Automatic payments still require confirmation. Monthly totals use the due month and keep currencies separate. Bills never deduct from the savings balance. To stop a recurring bill, edit the end date to retain earlier payments.
- **Habits** lets you choose days, review the calendar, mark previous days and view streaks. Tap a habit icon to edit its schedule. Check-ins count against any linked goal.
- **Goals** can count check-ins, follow your current balance or track manual progress. The example fitness and reading goals can be edited or removed.
- **Settings** includes a name, currency, display mask, backup and restore. Currency changes relabel amounts without conversion.

The balance equals the opening amount plus logged deposits less withdrawals. The projection adds unlogged payments dated today through the inclusive forecast date. The chart joins scheduled points visually. Readouts use the exact day. There is no interest model, bank integration or movement of money.

## Data and installation

New entries are kept in local storage on the current origin in this browser. There is no cloud sync. Use **Settings → Export backup** before moving to another device, clearing browser data or installing the app. Use **Restore backup** on the destination. JSON backups include private records in plain text. Keep them out of source control. The eye icon is a display mask. Editing forms still show amounts.

Use a trusted hosting origin. Other applications hosted on the same origin can share browser storage. The public distribution includes only static application files and no account data. The service worker caches the static interface after the first successful online load and is scoped to this folder. A personalised, owner-only preview should stay private and avoids offline caching.

To install on iPhone, open the tracker in Safari, open Share, choose Add to Home Screen and tap Add. Open it from the icon for daily use.

## Development

Use a recent Node.js version and run `node --test`. Serve the static folder over HTTP or HTTPS. The application uses native modules. All assets use relative paths.

The interface uses DM Sans and Lucide icons. Licence files are bundled with the assets.

## GitHub Pages

Use the main branch and its root directory as the Pages publishing source. No server or build process is required.
