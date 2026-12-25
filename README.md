# Pailo

A pixel-art daily to-do game. With Node.js 20.19+ (20.x) or 22.12+, run `npm install` once, then `npm run dev` and open the local address Vite prints.

Run `npm run build` to generate the static site in `dist/`. Use `npm run preview` to check that build locally.

Tap any flower or star on an empty day to create a task. Tap numbered flowers or stars, confirm completion and drag your mascot to collect. Finish all tasks on a date to earn one permanent reward. Open **My mascot** in the menu to choose and name a bunny, dog, cat or panda.

Progress is local to this browser. Real online friends and reminders when the website is closed require a backend and notification service; neither is represented as working online yet.

Run `npm test` for the logic tests. Visit `/tests/browser.test.html` on the Vite dev server for the browser integration checks, which use separate test storage. Rebuild source-derived sprites on Windows with `powershell -File scripts/extract-assets.ps1`.

See `plan.md`, `decision.md` and `design.md` for implementation details. Pixelify Sans is distributed under its included OFL license.


