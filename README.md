# flip7group

An ad-free score keeper for the card game Flip 7: groups of players, live scoring from several phones, history and stats.
It is a static page with no build step. Friends need only an invite link, not an account.

## Set up

1. In the [Firebase console](https://console.firebase.google.com), create a project.
2. **Authentication → Sign-in method:** turn on **Anonymous**.
3. **Firestore Database:** create a database in production mode, then paste `firestore.rules` into its **Rules** tab and publish.
4. **Project settings → Your apps:** add a web app and copy its `firebaseConfig` values into `config.js`.
5. **GitHub → Settings → Pages:** deploy from the `main` branch, root folder. On a free GitHub plan the repository has to be public.

## How it works

- `index.html` is the app, `store.js` syncs it with Firestore and `vendor/` holds the Firebase SDK (13.5.1).
- Each group has a long random id, which is the secret in its invite link. Anyone with the link can read and score that group, so share it only with the players.
- A phone remembers the groups it joined. If its browser data is cleared, open the invite link again to get a group back.
- Until `config.js` is filled in, everything stays on the one phone. It is uploaded once Firebase is connected.
