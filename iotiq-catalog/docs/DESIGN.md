# Stage 1: Design (UX/UI)

Layout and retro window style taken from the pixel-web reference. Nothing copied: no "Netscape" name, no browser logos, no dog. IOTIQ uses its real logo, an original mascot "Qbit" (a small pixel robot), an original pixel touch-panel hero, pixel rooms and an icon set. All of it is drawn in code (`public-site/src/pixel.mjs`).

## Design system

Palette is the IOTIQ brand palette (owner instruction), with two derived shades for depth and accessible text:

| Token | Value | Use |
|---|---|---|
| Forest green | #11271C | page background (faint pixel grid), window title bars, text on light bands |
| Premium gold | #C39C67 | "IOTIQ" in the hero, buttons, About band, links on dark, focus ring, 3D glow |
| Warm ivory | #F4EFE2 | "CATALOG" in the hero, window bodies, Categories band, text on dark |
| Soft cream | #F1EDE1 | Featured Products band (green halftone dots), owner site background |
| Deep green (derived) | #1B3A2A | footer band, 3D stage, badges |
| Dark gold (derived) | #7A5A2E | outline buttons and text on ivory (AA contrast) |

The IOTIQ logo (supplied file) is used in the header, footer, owner site, favicon/touch icon (O-mark on forest green) and the social-share card.

- **Type:** headings use Press Start 2P (chunky pixel); body uses VT323 at 22 px (pixel mono). Both are self-hosted, Latin-subset woff2 (8.6 KB + 13.4 KB), preloaded, `font-display: optional` (no layout shift). No Google Fonts requests.
- **Window card:** 2 px forest-green border, hard 6 px offset shadow (no blur), forest-green title bar with a gold rule with three square boxes (decorative, hidden from screen readers), ivory body.
- **Buttons:** pixel font, uppercase, 2 px border, hard 4 px shadow; press moves 2 px. Solid = gold; outline = gold (dark gold inside windows).
- **Bands:** full-width gold → ivory → cream → deep green, in the reference's rhythm. Spacing scale 0.5 / 1 / 1.5 / 2.5 rem.
- **Pixel art:** every pixel image uses `image-rendering: pixelated`. Large art ships as tiny PNGs (hero 44×40 px) scaled up crisply; icons are inline crisp-edge SVG.
- **Accessibility:** WCAG AA contrast (Lighthouse a11y 100), 3 px gold focus ring (green on light areas), skip link, one H1 per page, reduced motion respected, all controls reachable by keyboard.

## Layouts (mobile-first)

Screenshots of the built site are in `docs/layouts/` (home, category, product, owner dashboard at 360, 768 and 1280 px).

- **360:** header = logo + ENTER, nav on its own row; hero title fills the width, buttons stack, pixel panel below; badges 2×2; one window per row.
- **768:** windows 2-up; thumbnails 4–5 per row; nav still on its own row.
- **1280:** nav inline; hero 2 columns with side icon nav (from 1200 px); badges in a row beside the intro; product head 2 columns (3D window + name/photo/call).

## 3D and the before/after storyboard

One Three.js module builds every model from `model.preset` + parameters in seed.json (18 presets: panel, box, cube, puck, meter, phone, handheld, curtain, tank, gatemotor, lock, screen, camera, button, siren, contact, barrier, rail). Toon shading with 3 hard steps, rendered at 1/3 resolution and scaled up pixelated. Every part has an explode vector.

The before/after renders one room twice, split by the slider. Left: dim, flat light, product missing, a red "!" where the trouble is. Right: warm light, product in place with a gold glow ring. The pixel fallback uses the same rooms and anchors. Captions show no statistics.

| Room | Before | After | Spot | Products |
|---|---|---|---|---|
| living | Walking to every switch. Lights left on in empty rooms. Flat, dull light. | One touch sets the whole room. Soft, even light, just the way you like it. | wall, ceiling, table, panel | Smart Touch Panels, Retrofits, Smart Touch Panel (2 Module), Smart Touch Panel (3 Module), Smart Touch Panel (4 Module), Smart Touch Panel (6 Module, 8 Switch), Smart Touch Panel (8 Module), Smart Touch Panel (12 Module), Smart Touch Panel (16 Module), Smart Touch Panel (18 Module, 16 Switch, 2 Socket), Dimming Light Drivers, Scenes, Mobile App, KNX Keypads, KNX Actuators, DALI Dimming Gateway |
| living | A pile of remotes. Getting up to switch every device by hand. | Your phone or voice runs everything. One place, every device. | table, panel | IR Blasters, Smart Remote, IP Interface & Voice |
| living | Feeling for the switch in the dark. | Lights come on as you walk in. | ceiling | Motion Sensors |
| utility | The electricity bill is a surprise every month. | See your power use live and catch problems early. | panel | Smart Energy Meter |
| bedroom | Getting up to pull every curtain, every day. | Curtains open and close on their own schedule. | window | Smart Curtains |
| utility | Climbing up to check the tank. Overflow. A pump running dry. | The pump stops on time and the tank stays in check. | tank | Water Automation |
| outdoor | Stopping the car and pushing the gate by hand. | The gate opens for you and closes behind you. | gate | Gate Automation, Boom Barrier & ANPR |
| entrance | Who is at the door? Keys lost again. No idea if the door is shut. | See, speak and unlock from anywhere. Know the moment a door moves. | door, window | Smart Locks, Video Door Phone, Video Doorbell, Door Contact Sensors, Vibration Sensor |
| entrance | No one watching while you are away. Trouble found too late. | Instant alerts reach you, wherever you are. | ceiling, window, wall, table, corner, door | CCTV & Networking, Intrusion Curtain Sensor, Panic Button, Key Fob, Motion Detector Sensor, Buzzer (Hooter), Shutter Sensor |
| bedroom | ACs left running in empty rooms. | Cool only when needed, set once for every room. | wall | KNX Climate & AC Control |
| utility | An open system anyone on the network could change. | Protected, authorised control that keeps working locally. | panel | KNX Secure |

**Sign-off (Design):** delivered the design system, the layouts at 3 widths, the original logo/mascot/hero/icons/rooms, and the storyboards above. Fixed in review: B02 (nav hidden), B03 (product hidden behind sofa), B04 (narrow feature windows).
