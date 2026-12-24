# Flip 7 scores

A free, ad-free score keeper for the card game Flip 7, made to share and play with family and friends.

Flip 7 is a great game! This app is just for fun, for game nights with family and friends.

**Play here: https://julioo.github.io/flip7group/**

## Why

Game night should be about the cards, not about ads or finding the paper with last week's scores. The goals are simple:

- **Play together.** Everyone can enter scores from their own phone, and all phones update live.
- **Easy to join.** Open an invite link and play. No account and nothing to install.
- **Remember everything.** Names, games and stats are kept from one game night to the next.
- **No ads.**

## How to play

1. Open the app and tap **Make a group**, for example "Family".
2. Add the players. Their names are remembered.
3. Tap **Invite players** and send the link to the family.
4. Start a game. Each round, tap a player and then the cards they flipped. The app adds up the score, including ×2, the + cards, busts and the 15-point Flip 7 bonus.
5. Tap **Stay**, **Freeze** or **Bust** to end that player's round. Use **Save cards, still playing** to show their cards before they stop.
A **Flip 7** ends the round: a message on every phone tells the others to stop and count their cards.
6. When everyone is done, tap **Finish round**. The first to 200 wins, or choose your own target.

Made a mistake? Tap any score to correct it, or undo the last round.

To keep the app on your phone, open your browser's menu and choose **Add to Home screen**. On an iPhone, then paste your invite link into the app under **Join a group**.

## Groups and stats

Each group has its own players, games and ranking, so the family and your friends can each have a champion. **All games** combines the groups on your phone. For every player you can see wins, win rate, average points per round, average and best scores, Flip 7s, busts, stays and freezes.

**Edit group** also lets you leave a group, which only removes it from your phone, or delete it for everyone.

## Privacy

- Names and scores are not stored in this repository. They are kept in a Firebase database.
- Anyone with a group's invite link can see, change and delete that group, so send it only to the players. Please don't post it publicly.
- Save the link somewhere. If a phone's browser data is cleared, the link brings the group back.

## For developers

A static page with no build step, hosted on GitHub Pages.

- `index.html` is the app, `store.js` syncs it with Firestore and `vendor/` holds the Firebase SDK (13.5.1).
- `firestore.rules` controls access. Group ids are long random secrets that cannot be listed.
- `config.js` holds the Firebase web settings, which are meant to be public.

To run your own copy:

1. Create a project in the [Firebase console](https://console.firebase.google.com).
2. In Authentication, turn on the **Anonymous** sign-in method.
3. Create a Firestore database in production mode and publish `firestore.rules` in its **Rules** tab.
4. Add a web app in the project settings and put its `firebaseConfig` values in `config.js`. With `window.FIREBASE = null`, scores stay on one phone.
5. In the GitHub repository settings, under **Pages**, deploy from the `main` branch, root folder.

This is an unofficial fan project, not affiliated with the makers of Flip 7.

## License

Free to use, copy and change under the [MIT license](LICENSE). The Firebase SDK in `vendor/` is by Google and keeps its own Apache 2.0 license.
