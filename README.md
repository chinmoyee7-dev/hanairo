# Hanairo

A pixel-art daily to-do game. With Node.js 22.12 or newer, run `npm install` once, then `npm run dev` and open the local address Vite prints.

Run `npm run build` to generate the static site in `dist/`. Use `npm run preview` to check that build locally.

Tap an unnumbered flower or star to create a task, even after you finish for the day. Tap a numbered one, confirm completion, and move your mascot with a drag or the arrow keys to catch it. A miss gives you one automatic retry. A second miss completes the task without collecting the item. Finish catching the day’s task items in Day or Night theme to earn a flower or a star. Each theme can award one reward per day. Open **My mascot** to choose and name a companion, or use **Sound** to control the wind and collection sounds.

Tasks and preferences stay in this browser. You can play as a guest. Open **My account** to sign in, create an account, or log out. Earned flowers and stars are saved only while signed in and sync to your account when online. Signed-in players can share reward totals with accepted friends and send private messages.

Completed tasks disappear from the task list 24 hours after completion. Their activity history and earned rewards stay saved.

Tap the reward bunch at the bottom right to visit your garden or night sky. Swipe right or use **Tasks** to return to the main screen.

Tap the upper sky in the garden for rain or in the star collection for snow. Achievements show the current theme's collection badges. Flower and star rewards contribute to the same badge milestones. The activity heat map has a separate view for each month.

## Online accounts

1. Apply the SQL migration in `supabase/migrations/` to a dedicated Supabase project.
2. Enable email authentication and set the Magic Link and Confirm Signup email templates to include `{{ .Token }}` so users receive a code. Configure custom SMTP for delivery to players.
3. Enable phone authentication and confirmation, connect an SMS provider, and set the backend password policy to a minimum of eight characters with digits and symbols.
4. Copy `.env.example` to `.env.local` and set the project URL and publishable key. Restart Vite. Production builds need the same two environment variables at build time.

This workspace keeps its Supabase connection in `.env.online.local`. Run `npm run dev -- --mode online` to enable **My account** locally. Deployments built from GitHub Actions read the two Vite settings from repository variables.

The first signed-in account can adopt existing local progress on the same site address. Later accounts use separate progress. Friends connect by sharing a friend code, and chat and reward totals are available once the request is accepted.

Run `npm test` for the logic tests. Visit `/tests/browser.test.html` on the Vite dev server for the browser integration checks, which use separate test storage. Rebuild source-derived sprites on Windows with `powershell -File scripts/extract-assets.ps1`.

See `plan.md`, `decision.md` and `design.md` for implementation details. Pixelify Sans is distributed under its included OFL license.


