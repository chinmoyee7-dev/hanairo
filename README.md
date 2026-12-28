# Hanairo

A pixel-art daily to-do game. With Node.js 22.12 or newer, run `npm install` once, then `npm run dev` and open the local address Vite prints.

Run `npm run build` to generate the static site in `dist/`. Use `npm run preview` to check that build locally.

New players get a skippable walkthrough when Hanairo opens. To replay it, choose **How to play** on the main screen. Numbered task flowers appear on the date and time you schedule, using your device’s local clock. Leave the time blank to make a task available all day.

Tap an unnumbered flower to create a task, even after you finish for the day. Tap a numbered one, confirm completion, and move your mascot with a drag or the arrow keys to catch it. A miss gives you one automatic retry. A second miss completes the task without collecting the flower. Catch every task flower for the day to earn one flower for your garden. Open **My mascot** to choose and name a companion, or use **Sound** to control the wind and collection sounds.

Tasks and preferences stay in this browser. You can play as a guest. Use **Log in / Sign up** on the main screen, or **My account** to log out. Earned flowers are saved only while signed in and sync to your account when online.

Completed tasks disappear from the task list 24 hours after completion. Their activity history and earned rewards stay saved.

Tap the flower bunch at the bottom right to visit your garden. Swipe right or tap your mascot to return to the main screen. The mascot gives a friendly reminder every five seconds. Tap empty space in either scene for a little encouragement.

The sky follows the device’s local time. Morning starts at 6 a.m. with the sun in the east. Afternoon starts at noon with the sun in the center. At 6 p.m. the moon appears. The supplied daytime recording plays from 6 a.m. to 6 p.m. and the nighttime recording plays from 6 p.m. to 6 a.m. when Sound is enabled. Tap the upper part of the garden for morning rain, afternoon leaves, or nighttime snow. Achievements show flower badges. The activity heat map has a separate view for each month.

The earlier [Bird singing recording by Jc Guan](https://commons.wikimedia.org/wiki/File:Bird_singing.ogg), released into the public domain, is retained in the audio assets.

## Online accounts

1. Apply the migrations in `supabase/migrations/` to the Supabase project.
2. Set the [Supabase Site URL](https://supabase.com/dashboard/project/qtguxijvecdalavfgjgi/auth/url-configuration) to `https://hanairo.pages.dev/`.
3. Enable email and password sign-in and turn off **Confirm email** if players should start immediately after registration. Keep custom SMTP configured for the **Reset password** link. Existing code-only players can use **Forgot password?** to set a password on their existing account.
4. Enable phone confirmation, connect an SMS provider, and set the password policy to a minimum of eight characters with digits and a special character.

Vite uses Hanairo’s public browser configuration by default. To point the app at a different Supabase project, copy `.env.example` to `.env.local` and set that project’s URL and publishable key. Keep provider credentials in Supabase.

The first signed-in account can adopt existing local progress on the same site address. Later accounts use separate progress. Players can discover other signed-in players by display name or share a friend code. Your chosen mascot appears as your profile picture. Accepted friends can visit each other’s gardens and see their positions on the flower leaderboard. Tied players share a rank. A red dot on the menu marks incoming friend requests, which appear in Notifications alongside task reminders.

Run `npm test` for the logic tests. Visit `/tests/browser.test.html` on the Vite dev server for the browser integration checks, which use separate test storage. Rebuild source-derived sprites on Windows with `powershell -File scripts/extract-assets.ps1`.

See `plan.md`, `decision.md` and `design.md` for implementation details. Pixelify Sans is distributed under its included OFL license.


