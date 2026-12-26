# Hanairo design specification

## Visual direction
Full-viewport pixel-art world, not a generic dashboard. The logo sits at top left; a hamburger is at top right. The original bunny and wooden bucket sit at the bottom center. A small collection destination sits at bottom right. Open task flowers and stars are scattered in the sky. The daytime sun peeks out from behind the middle cloud, just left of center. The sky and mascot move gently when reduced motion is off. The mascot's idle dance pauses during dragging and collection. Forms and details open in compact panels.

## Tokens
- Day sky: #e0f8fc; cloud blue: #acd9eb; ink: #243b37.
- Night sky: #172260 to #2055a2; bright stars: #eef8ff; night text: #f3f5ff.
- Sage: #789367; cream: #fff9ed; peach: #f0d1bd; pink: #d99aa7.
- Pixelify Sans, bundled variable TTF; headings 24–32px, controls 16–18px.
- Soft rounded paper panels, thin borders, subtle shadows. Pixel-art objects retain hard edges.

## Interaction
- Unnumbered flowers and stars open today's task form, including after all tasks are complete. Numbered sprites ask for confirmation.
- A confirmed sprite falls. Drag the mascot or use the arrow keys to catch it. A miss automatically starts one retry. After two misses, the task stays complete and the item stays out of the collection.
- My mascot offers the original bunny plus dog, cat and panda cutouts. The selected mascot and optional name are saved locally.
- Catch all of a day's task items to earn a permanent reward in the current theme. Each theme can award one reward per day.
- The reward bunch slides the task scene left to reveal a full-screen collection. Earned flowers sway on the rounded green hill, and earned stars drift in the night sky. Garden and Sky can be opened independently of the task theme. Heat map, achievements and settings open in panels.
- Tapping the upper part of a collection brings light rain in the garden or snow in the sky. The heat map shows one calendar month at a time. Collection milestones use combined reward progress and display the artwork for the current theme.
- Mobile: use a compact header, smaller sprites and scrollable panels. Maintain touch targets and accessible focus.

## Asset usage
Supplied logo, bunny art, day/night mockups and four badge sheets are copied verbatim from the matching local originals. The bunny, cloud and star sprites are extracted by `scripts/extract-assets.ps1`. The ten daytime flowers use the pixel colors of the supplied flower artworks, and the daytime scene uses the supplied smiling sun. The ambient night sky is drawn separately so tasks and the mascot stay interactive.

