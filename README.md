# Futsal Finder

A React Native (Expo) app for futsal players.

- Post a team requirement: futsal place, area, date, time, players needed, skill level and fee.
- Players in a chosen area and range (1 km – 25 km or any) search for open games.
- A player sends a join request. The request stays in the app. The host accepts or declines it.
- The player sees the answer, and gets the host's phone number after the request is accepted.

## Project layout

- `App.tsx`, `src/` – Expo React Native app (iOS, Android and web).
- `server/` – small Node.js API with a JSON data file. No extra dependencies.
  - `server/areas.js` – areas in the Kathmandu Valley with coordinates.
  - `server/db.js` – seed data and file storage (`server/data/db.json`).
  - `server/index.js` – REST API and static file server for the web build.

## Run it

```bash
npm install

# 1. Start the API (port 3000)
npm run server

# 2. Start the app
npm run web        # opens in the browser
npm run android    # Android emulator / device
npm run ios        # iOS simulator (macOS only)
```

For the browser dev server (`npm run web`, port 8081) the app calls the API on port 3000 of the
same host. For a real phone, set the API address before you start Expo:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.20:3000 npm run start
```

Use the computer's LAN address. The phone and the computer must be on the same network.

## Web build (single server)

```bash
npm run build:web   # exports the app to dist/
npm run serve       # serves dist/ and the API on http://localhost:3000
```

## Put the app on phones

The app on a phone cannot call `localhost`. It needs the API on a public address that the phone
can reach. Set that address first (for example `https://futsal-api.example.com`), then build.

### Option 1: Expo Go (fast test, no install file)

1. Host the API somewhere public (see "Host the API" below), or run it on your computer.
2. Start Expo with the API address:
   ```bash
   EXPO_PUBLIC_API_URL=http://192.168.1.20:3000 npx expo start
   ```
3. Install **Expo Go** from Google Play or the App Store.
4. Scan the QR code. The phone and the computer must be on the same Wi-Fi when you use a LAN
   address.

### Option 2: Prebuilt Android APK

The file `futsal-finder.apk` (in the release files, not inside this zip) is a ready release APK for
Android phones with `arm64-v8a` or `armeabi-v7a` CPUs. Copy it to the phone, allow "Install unknown
apps", and open the file. It is signed with the Android debug key, so use it for testing and direct
sharing only. Google Play needs your own release key (use EAS production below).

On first launch the phone cannot reach `localhost`. The app shows a **Server address** field.
Enter your public `https://` API address there. Android blocks plain `http://` in this build.

### Option 3: EAS Build (real Android and iOS app files)

EAS Build builds the app on Expo's cloud servers. It needs a free Expo account.

1. Create an account at https://expo.dev and install the CLI:
   ```bash
   npx eas-cli@latest login
   ```
2. Open `eas.json` and replace `https://REPLACE-WITH-YOUR-API-URL` with your real API address.
3. Android APK (share the download link and install on phones):
   ```bash
   npx eas-cli@latest build -p android --profile preview
   ```
   The first build asks to create an Expo project. Android phones must allow "Install unknown
   apps" for the browser or file manager you use to open the APK.
4. iOS:
   ```bash
   npx eas-cli@latest build -p ios --profile preview
   ```
   An iPhone install needs an Apple Developer account (paid, 99 USD per year). EAS asks you to
   sign in with Apple and to register each test device. Without that account you can only test on
   iOS with Expo Go (Option 1).
5. For the stores, use `--profile production` (Android `.aab` for Google Play) and
   `npx eas-cli@latest submit`.

App IDs: Android package and iOS bundle ID are `com.futsalfinder.app`. Change them in `app.json`
if you need another ID. The app icon is `assets/icon.png`.

### Host the API

The `Dockerfile` runs the API alone (no build step, no dependencies):

```bash
docker build -t futsal-api .
docker run -p 3000:3000 futsal-api
```

Any host that runs a Node 24 container works. Set `PORT` if the host needs it. The data file
`server/data/db.json` is inside the container, so data is lost when the container is replaced.
Attach a disk or move the data to a database before a real launch.

## API

| Method | Path | What it does |
| --- | --- | --- |
| GET | `/api/areas` | List of areas with coordinates |
| GET | `/api/listings?lat=&lng=&radiusKm=&q=&userId=` | Search open games inside a range, with distance |
| POST | `/api/listings` | Create a game listing |
| GET | `/api/listings/:id?userId=` | Listing detail with requests (all requests for the host, own request for a player) |
| PATCH | `/api/listings/:id` | Host closes or reopens a listing |
| POST | `/api/listings/:id/requests` | Send a join request |
| PATCH | `/api/requests/:id` | Host accepts or declines; player cancels a pending request |
| GET | `/api/users/:userId/listings` | Listings of a host with their requests |
| GET | `/api/users/:userId/requests` | Requests of a player with listing info |

## Notes

- If the app cannot reach the API on first launch, it shows a **Server address** field. Enter
your API address (for example `https://futsal-api.example.com`) and tap
**Save address and try again**. The app saves the address on the device and uses it for all
later API calls. This lets one APK work with any API host without a rebuild. On Android, enter an
`https://` address, because the release build blocks plain `http://`.

- There is no password login. The app makes a user ID on the device and saves the profile with
  AsyncStorage. Anyone who knows a user ID can act as that user, so add real sign-in before a
  public release.
- Data lives in `server/data/db.json`. Delete that file and restart the server to load fresh seed
  data.
- "Use my location" uses `expo-location`. On the web it needs HTTPS or localhost.
- The phone number of the host is hidden until the host accepts the request.
