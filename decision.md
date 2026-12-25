# Pailo decisions

- Use vanilla HTML, CSS and JavaScript. One static application with accessible panels, no frontend framework.
- Use the supplied pixel artwork and bundled Pixelify Sans (OFL). The home scene follows the supplied light and night compositions, with live sprites rather than a baked screenshot.
- Local dates use the device timezone. A task has a stable daily sequence number. A confirmed task remains ready to collect if the player misses a falling item.
- The reward ledger has one entry per date; only a nonempty day whose tasks have all been collected qualifies. Theme at award decides flower or star; changing theme cannot award another reward. A claimed reward stays earned if later tasks are added.
- Opening streak and all-done streak are independent consecutive-day counts. Award badges permanently at their thresholds.
- LocalStorage stores progress on this device. Online friends require a separately configured backend; the page explicitly reports offline/unconnected status. No fake friend requests or accounts.
- Reminders work while the page is open; closed-page delivery requires service-worker/push infrastructure. Sound uses short original synthesized effects, not music.
- Accessibility: keyboard equivalents for drag and collection, labeled interactive sprites, reduced-motion support, proper dialog controls.
