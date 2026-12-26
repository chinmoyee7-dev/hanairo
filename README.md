# Hanairo

A pixel-art daily to-do game. With Node.js 22.12 or newer, run `npm install` once, then `npm run dev` and open the local address Vite prints.

Run `npm run build` to generate the static site in `dist/`. Use `npm run preview` to check that build locally.

Tap an unnumbered flower or star to create a task, even after you finish for the day. Tap a numbered one, confirm completion, and move your mascot with a drag or the arrow keys to catch it. A miss gives you one automatic retry. A second miss completes the task without collecting the item. Finish catching the day’s task items in Day or Night theme to earn a flower or a star. Each theme can award one reward per day. Open **My mascot** to choose and name a companion, or use **Sound** to control the wind and collection sounds.

Tasks and preferences stay in this browser. You can play as a guest. Use **Log in / Sign up** on the main screen, or **My account** to log out. Earned flowers and stars are saved only while signed in and sync to your account when online.

Completed tasks disappear from the task list 24 hours after completion. Their activity history and earned rewards stay saved.

Tap the reward bunch at the bottom right to visit your garden or night sky. Swipe right or use **Tasks** to return to the main screen.

Tap the upper sky in the garden for rain or in the star collection for snow. Achievements show the current theme's collection badges. Flower and star rewards contribute to the same badge milestones. The activity heat map has a separate view for each month.

## Online accounts

1. Apply the migrations in `supabase/migrations/` to the Supabase project.
2. Set the [Supabase Site URL](https://supabase.com/dashboard/project/qtguxijvecdalavfgjgi/auth/url-configuration) to `https://hanairo.pages.dev/`.
3. In [Authentication email settings](https://supabase.com/dashboard/project/qtguxijvecdalavfgjgi/auth/templates), use `supabase/templates/email-code.html` for both **Confirm signup** and **Magic link**. Set the subject to **Your Hanairo sign-in code** and configure custom SMTP using a verified sender.
4. Enable phone confirmation, connect an SMS provider, and set the password policy to a minimum of eight characters with digits and a special character.

Vite uses Hanairo’s public browser configuration by default. To point the app at a different Supabase project, copy `.env.example` to `.env.local` and set that project’s URL and publishable key. Keep provider credentials in Supabase.

The first signed-in account can adopt existing local progress on the same site address. Later accounts use separate progress. Players can discover other signed-in players by display name or share a friend code. Accepted friends can visit each other’s Garden and Sky and see their positions on the leaderboard. Positions use total flowers and stars, and tied players share a rank. Notifications show incoming friend requests and task reminders.

Run `npm test` for the logic tests. Visit `/tests/browser.test.html` on the Vite dev server for the browser integration checks, which use separate test storage. Rebuild source-derived sprites on Windows with `powershell -File scripts/extract-assets.ps1`.

See `plan.md`, `decision.md` and `design.md` for implementation details. Pixelify Sans is distributed under its included OFL license.


