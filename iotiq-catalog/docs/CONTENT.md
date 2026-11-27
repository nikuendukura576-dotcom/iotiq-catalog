# Stage 2: Content (Copywriter / SEO)

- **Source:** the IOTIQ Product Catalogue 2026 PDF only. Text extracted with pdftotext, checked against page renders, written to `seed.json` (4 categories, 39 products, 4 features and 3–4 benefits each). The 16 typo and consistency fixes are listed in the README. An automated test confirms every feature and benefit appears on its product page word for word.
- **Nothing invented:** no prices or specs. Taglines are each product's first catalogue benefit. "What is it" and history texts are short, neutral, general-knowledge lines, all marked **OWNER TO CONFIRM** (the dashboard lists them, and the build reports them).
- **SEO rules (enforced by tests):** unique title < 60 chars, always ending "| IOTIQ CATALOG"; unique meta description 50–155 chars; exactly one H1; no skipped heading levels; clean slugs (`/products/<slug>/`, `/categories/<slug>/`); canonical, Open Graph and Twitter tags on every page; JSON-LD Organization (with ACS Technologies Limited as parent) on every page, BreadcrumbList on every inner page, Product without price/offers on product pages; descriptive alt text on every image; sitemap.xml + robots.txt for the public site only (the owner site sends `X-Robots-Tag: noindex` and disallows all).

## Page inventory (from the built site)

| URL | Title (chars) | Meta desc chars | H1 |
|---|---|---|---|
| /about/ | About IOTIQ | IOTIQ CATALOG (27) | 148 | About IOTIQ |
| /categories/comfort-convenience/ | Comfort & Convenience | IOTIQ CATALOG (37) | 84 | Comfort & Convenience |
| /categories/ | Product Categories | IOTIQ CATALOG (34) | 129 | Product Categories |
| /categories/security-access/ | Security & Access | IOTIQ CATALOG (33) | 152 | Security & Access |
| /categories/smart-living-essentials/ | Smart Living Essentials | IOTIQ CATALOG (39) | 148 | Smart Living Essentials |
| /categories/wired-automation-knx/ | Wired Automation (KNX) | IOTIQ CATALOG (38) | 144 | Wired Automation (KNX) |
| /contact/ | Contact & Experience Zone | IOTIQ CATALOG (41) | 125 | Contact IOTIQ |
| /copyright/ | Copyright | IOTIQ CATALOG (25) | 152 | Copyright |
| /disclaimer/ | Disclaimer | IOTIQ CATALOG (26) | 150 | Disclaimer |
| / | IOTIQ CATALOG | Smart Home & Building Automation (48) | 152 | IOTIQ CATALOG |
| /privacy-policy/ | Privacy Policy | IOTIQ CATALOG (30) | 152 | Privacy Policy |
| /products/boom-barrier-anpr/ | Boom Barrier & ANPR | IOTIQ CATALOG (35) | 149 | Boom Barrier & ANPR |
| /products/buzzer-hooter/ | Buzzer (Hooter) | IOTIQ CATALOG (31) | 140 | Buzzer (Hooter) |
| /products/cctv-networking/ | CCTV & Networking | IOTIQ CATALOG (33) | 135 | CCTV & Networking |
| /products/dali-dimming-gateway/ | DALI Dimming Gateway | IOTIQ CATALOG (36) | 154 | DALI Dimming Gateway |
| /products/dimming-light-drivers/ | Dimming Light Drivers | IOTIQ CATALOG (37) | 154 | Dimming Light Drivers |
| /products/door-contact-sensors/ | Door Contact Sensors | IOTIQ CATALOG (36) | 152 | Door Contact Sensors |
| /products/gate-automation/ | Gate Automation | IOTIQ CATALOG (31) | 141 | Gate Automation |
| /products/intrusion-curtain-sensor/ | Intrusion Curtain Sensor | IOTIQ CATALOG (40) | 152 | Intrusion Curtain Sensor |
| /products/ip-interface-voice/ | IP Interface & Voice | IOTIQ CATALOG (36) | 150 | IP Interface & Voice |
| /products/ir-blasters/ | IR Blasters | IOTIQ CATALOG (27) | 116 | IR Blasters |
| /products/key-fob/ | Key Fob | IOTIQ CATALOG (23) | 148 | Key Fob |
| /products/knx-actuators/ | KNX Actuators | IOTIQ CATALOG (29) | 153 | KNX Actuators |
| /products/knx-climate-ac-control/ | KNX Climate & AC Control | IOTIQ CATALOG (40) | 152 | KNX Climate & AC Control |
| /products/knx-keypads/ | KNX Keypads | IOTIQ CATALOG (27) | 154 | KNX Keypads |
| /products/knx-secure/ | KNX Secure | IOTIQ CATALOG (26) | 146 | KNX Secure |
| /products/mobile-app/ | Mobile App | IOTIQ CATALOG (26) | 133 | Mobile App |
| /products/motion-detector-sensor/ | Motion Detector Sensor | IOTIQ CATALOG (38) | 153 | Motion Detector Sensor |
| /products/motion-sensors/ | Motion Sensors | IOTIQ CATALOG (30) | 114 | Motion Sensors |
| /products/panic-button/ | Panic Button | IOTIQ CATALOG (28) | 152 | Panic Button |
| /products/retrofits/ | Retrofits | IOTIQ CATALOG (25) | 150 | Retrofits |
| /products/scenes/ | Scenes | IOTIQ CATALOG (22) | 144 | Scenes |
| /products/shutter-sensor/ | Shutter Sensor | IOTIQ CATALOG (30) | 129 | Shutter Sensor |
| /products/smart-curtains/ | Smart Curtains | IOTIQ CATALOG (30) | 132 | Smart Curtains |
| /products/smart-energy-meter/ | Smart Energy Meter | IOTIQ CATALOG (34) | 127 | Smart Energy Meter |
| /products/smart-locks/ | Smart Locks | IOTIQ CATALOG (27) | 118 | Smart Locks |
| /products/smart-remote/ | Smart Remote | IOTIQ CATALOG (28) | 139 | Smart Remote |
| /products/smart-touch-panels/ | Smart Touch Panels | IOTIQ CATALOG (34) | 153 | Smart Touch Panels |
| /products/touch-panel-12-module/ | Smart Touch Panel (12 Module) | IOTIQ CATALOG (45) | 150 | Smart Touch Panel (12 Module) |
| /products/touch-panel-16-module/ | Smart Touch Panel (16 Module) | IOTIQ CATALOG (45) | 148 | Smart Touch Panel (16 Module) |
| /products/touch-panel-18-module/ | Smart Touch Panel 18 Module | IOTIQ CATALOG (43) | 150 | Smart Touch Panel (18 Module, 16 Switch, 2 Socket) |
| /products/touch-panel-2-module/ | Smart Touch Panel (2 Module) | IOTIQ CATALOG (44) | 153 | Smart Touch Panel (2 Module) |
| /products/touch-panel-3-module/ | Smart Touch Panel (3 Module) | IOTIQ CATALOG (44) | 152 | Smart Touch Panel (3 Module) |
| /products/touch-panel-4-module/ | Smart Touch Panel (4 Module) | IOTIQ CATALOG (44) | 152 | Smart Touch Panel (4 Module) |
| /products/touch-panel-6-module-8-switch/ | Smart Touch Panel (6 Module, 8 Switch) | IOTIQ CATALOG (54) | 153 | Smart Touch Panel (6 Module, 8 Switch) |
| /products/touch-panel-8-module/ | Smart Touch Panel (8 Module) | IOTIQ CATALOG (44) | 148 | Smart Touch Panel (8 Module) |
| /products/vibration-sensor/ | Vibration Sensor | IOTIQ CATALOG (32) | 151 | Vibration Sensor |
| /products/video-door-phone/ | Video Door Phone | IOTIQ CATALOG (32) | 126 | Video Door Phone |
| /products/video-doorbell/ | Video Doorbell | IOTIQ CATALOG (30) | 129 | Video Doorbell |
| /products/water-automation/ | Water Automation | IOTIQ CATALOG (32) | 130 | Water Automation |
| /technical-snapshot/ | Technical Snapshot | IOTIQ CATALOG (34) | 153 | Technical Snapshot |
| /terms/ | Terms & Conditions | IOTIQ CATALOG (34) | 154 | Terms & Conditions |
| /wired-vs-wireless/ | Wired vs Wireless | IOTIQ CATALOG (33) | 152 | Wired vs Wireless |

**Sign-off (Content):** all copy checked 1:1 against the PDF, 16 fixes logged, SEO metadata for 53 pages, legal drafts (DPDP Act 2023 / IT Act, no cookies, consent before any future analytics) marked for owner and counsel review.
