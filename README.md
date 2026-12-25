# Glow Tag AR

A mobile-first, browser-based camera AR-inspired arcade game. This project uses the camera as the background and overlays glowing targets in the browser. It is an original, non-violent color-tag game.

## Run locally
- Open `index.html` in a modern browser for Demo Mode.
- Camera access generally requires a secure context: `https://` or `http://localhost`.
- For local camera testing, run a simple server from this folder:
  - Python: `python -m http.server 8000`
  - Then open `http://localhost:8000`

## Deploy to GitHub Pages
1. Create a new GitHub repository.
2. Upload `index.html`, `style.css`, `game.js`, and this README.
3. Open **Settings → Pages**.
4. Under Build and deployment, choose **Deploy from a branch**.
5. Select `main` and `/ (root)`, then Save.
6. Open the published HTTPS URL on your phone and allow camera access.

## Deploy to Vercel
1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New → Project** and import the repository.
3. Framework preset: **Other**. Build command: leave blank. Output directory: `.`.
4. Deploy. Open the HTTPS URL on your phone and allow camera access.

## Controls
- **Hold HOLD TO TAG:** repeatedly sends color pulses; closest visible orb is tagged.
- **Pause:** pauses the round and stops active pulses.
- **Reload:** restores the energy meter.
- **Demo Mode:** plays without camera access.

## Important notes
- Camera permission is requested only after pressing **START WITH CAMERA**.
- Camera AR here is a browser overlay experience, not world-tracked 3D AR. Targets are positioned in the screen view and do not anchor to physical surfaces.
- Use only in a safe, open area. Be aware of people, pets, furniture, roads, and your surroundings.
