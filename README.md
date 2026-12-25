# Pailo

A pixel-art daily to-do game. Open `index.html` in a modern browser, or serve this folder with `python -m http.server 8000` and open `http://localhost:8000`.

Tap any flower or star on an empty day to create a task. Tap numbered flowers or stars, confirm completion and drag your mascot to collect. Finish all tasks on a date to earn one permanent reward. Open **My mascot** in the menu to choose and name a bunny, dog, cat or panda.

Progress is local to this browser. Real online friends and reminders when the website is closed require a backend and notification service; neither is represented as working online yet.

Run logic tests: `node tests/core.test.js`. Open `tests/browser.test.html` for the automated browser integration checks (uses separate test storage). Rebuild source-derived sprites on Windows with `powershell -File scripts/extract-assets.ps1` (the generated assets are already included).

See `plan.md`, `decision.md` and `design.md` for implementation details. Pixelify Sans is distributed under its included OFL license.


