# Hanairo decisions

- Use vanilla HTML, CSS and JavaScript. One static application with accessible panels, no frontend framework.
- Use the supplied pixel artwork and bundled Pixelify Sans (OFL). The home scene follows the supplied light and night compositions, with live sprites rather than a baked screenshot.
- Local dates use the device timezone. A task has a stable daily sequence number. A confirmed task remains ready to collect if the player misses a falling item.
- The reward ledger allows one flower and one star per date. Each is earned by catching a task item in its theme with all of that day's tasks collected. Switching themes alone does not award a reward. Earned rewards stay collected when tasks are added, and earning both counts as one day for streaks.
- Opening streak and all-done streak are independent consecutive-day counts. Award badges permanently at their thresholds.
- LocalStorage stores progress on this device. Online friends require a separately configured backend; the page explicitly reports offline/unconnected status. No fake friend requests or accounts.
- Reminders work while the page is open; closed-page delivery requires service-worker/push infrastructure. Sound uses short original synthesized effects, not music.
- Accessibility: keyboard equivalents for drag and collection, labeled interactive sprites, reduced-motion support, proper dialog controls.
