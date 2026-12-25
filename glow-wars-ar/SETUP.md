# GLOW WARS AR — Setup and deployment

## What this build does
- Requests the phone's rear camera and uses the live feed as the game background.
- Adds a screen-space HUD, virtual color-pulse effect, shield/energy indicators and player markers.
- Supports friend rooms using Supabase Realtime Presence + Broadcast.
- Includes team-vs-team and free-for-all lobby modes.
- Uses a press-and-hold control with text-selection/context-menu prevention.

## Important technical limitation
This is a **camera-overlay multiplayer prototype**, not full spatially tracked AR. Player markers are screen-space game indicators; they are not anchored to real people or mapped to room geometry. Browser camera access alone cannot determine where friends physically stand. Accurate shared room-scale AR needs a supported AR tracking stack (for example, WebXR where available, or a native ARCore/ARKit app) and shared spatial anchors. iOS browser support for immersive WebXR is limited.

The current prototype synchronizes room presence and game events. For a production competitive game, add server-authoritative hit validation, authentication, rate limits and private room authorization. The current lightweight broadcast prototype should be used with friends, not as an anti-cheat competitive service.

## 1. Create Supabase project
1. Create a free project at https://supabase.com/.
2. Open **Project Settings → API**.
3. Copy the **Project URL** and the **publishable/anon key**.
4. Open `config.js` and replace the two placeholder strings:
   - `PASTE_YOUR_SUPABASE_PROJECT_URL_HERE`
   - `PASTE_YOUR_SUPABASE_ANON_KEY_HERE`
5. Never paste a `service_role` or secret key into `config.js`.

The app uses Supabase Realtime Presence and Broadcast. No database table is needed for this starter. Make sure Realtime is enabled for your project.

## 2. Test locally
Camera access requires a secure context. Do not open the page as `file://` if you want the camera.
- Python: `python -m http.server 8000`
- Open `http://localhost:8000`

## 3. Deploy on GitHub Pages
1. Create a GitHub repository and upload all project files.
2. Open **Settings → Pages**.
3. Choose **Deploy from a branch**, select `main`, folder `/ (root)`, then Save.
4. Wait for the HTTPS site URL.
5. Open it on phones and grant camera permission.

## 4. Deploy on Vercel
1. Push the project to GitHub.
2. In Vercel choose **Add New → Project** and import the repo.
3. Framework preset: **Other**.
4. Build command: leave blank.
5. Output directory: `.`.
6. Deploy and open the HTTPS URL on phones.

## 5. Invite friends
1. All players open the same HTTPS website.
2. One player enters a name and taps **Create Room**.
3. Share the six-character code.
4. Friends enter their names, tap **Join Room**, enter the code and join.
5. Pick Blue or Red. The room creator selects the mode and starts the match.

## Controls
- Hold **HOLD TO TAG** to send repeated virtual color pulses.
- Release to stop.
- Pause button pauses the local view.
- Reload restores pulse energy.
- Team mode filters friendly markers from the opponent view.

## Safety
This is a harmless virtual color-tag game. It does not use real weapons, physical projectiles, or instructions for modifying real devices. Play in a clear, safe area and stay aware of your surroundings.
