# Pailo

A pixel-art daily to-do game. With Node.js 20.19+ (20.x) or 22.12+, run `npm install` once, then `npm run dev` and open the local address Vite prints.

Run `npm run build` to generate the static site in `dist/`. Use `npm run preview` to check that build locally.

Tap an unnumbered flower or star to create a task, even after you finish for the day. Tap a numbered one, confirm completion, and move your mascot with a drag or the arrow keys to catch it. A miss gives you one automatic retry. A second miss completes the task without collecting the item. Finish catching the day’s task items in Day or Night theme to earn a flower or a star. Each theme can award one reward per day. Open **My mascot** to choose and name a companion, or use **Sound** to control the wind and collection sounds.

Progress is local to this browser. Real online friends and reminders when the website is closed require a backend and notification service; neither is represented as working online yet.

Tap the reward bunch at the bottom right to visit your garden or night sky. The collection shows the flowers and stars you've earned over time.

Run `npm test` for the logic tests. Visit `/tests/browser.test.html` on the Vite dev server for the browser integration checks, which use separate test storage. Rebuild source-derived sprites on Windows with `powershell -File scripts/extract-assets.ps1`.

See `plan.md`, `decision.md` and `design.md` for implementation details. Pixelify Sans is distributed under its included OFL license.


