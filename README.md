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
Share the Pages URL **with the `#code` on the end**. The code is what keeps the tally private,
so only send it to Paige and Ariel. Without it the page loads but shows nothing.
