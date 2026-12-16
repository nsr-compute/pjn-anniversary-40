# Cabin anniversary fund

A shared tally for Noah, Paige and Ariel saving toward Mom & Dad's 40th anniversary cabin trip.
No money moves through it; everyone just logs what they've set aside.

Hosted free on GitHub Pages, with entries stored in Firebase Firestore (free Spark plan).

## Setup (one time)
1. Create a Firebase project at https://console.firebase.google.com (no billing needed).
2. Build > Firestore Database > Create database (production mode, any US region).
3. Firestore > Rules: paste the contents of `firestore.rules` and Publish.
4. Project settings > Your apps > add a Web app, copy its config into `config.js`.
5. GitHub repo Settings > Pages > Deploy from branch `main`, folder `/ (root)`.

## Sharing
Live at https://40.commsalt.com (CNAME at GoDaddy -> nsr-compute.github.io).
The page shows only the combined total. Who added what is kept in Firestore
(`funds/<code>/deposits`, field `who`: 0 Noah, 1 Paige, 2 Ariel) and can be viewed in the Firebase console.

## Monthly email
`.github/workflows/monthly-email.yml` runs on the 1st of each month (and on demand from the Actions tab)
and sends `scripts/monthly-email.mjs`'s summary of the combined total. It needs three repo secrets:
`SMTP_USER` (Gmail address it sends from), `SMTP_PASS` (a Gmail app password), `EMAIL_TO` (comma-separated recipients).
