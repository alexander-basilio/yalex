# Yalex

*Konti ngayon, atin bukas.* A small savings tracker for Alex and Yanna, starting January 1, 2027.
It only records amounts. It never connects to a bank or to GCash.

- `plan.js`: the savings math. Test with `node --test`.
- `store.js`: saving on the phone, syncing, stock prices.
- `app.js`, `style.css`: the screens.
- Preview: `npx http-server -c-1`

## Turn on sync (once, free)

1. Go to https://console.firebase.google.com and create a project. Analytics is not needed.
2. Build > Realtime Database > Create database. Pick Singapore and "locked mode".
3. In the Rules tab, paste `database.rules.json` and publish.
4. Copy the database URL (it ends in `firebasedatabase.app`) into `config.js`.

Anyone holding the 24-character code can read and change the data. Keep it between the two of you, and keep a copy.

## On each iPhone

1. Open the site in Safari, then Share > Add to Home Screen. Open Yalex from the icon.
2. First phone: "Gumawa ng code natin". Second phone: paste that code. The code is in Settings (tap your face).
3. In the Reminders app, add one daily reminder, and one for the 15th and 30th.
