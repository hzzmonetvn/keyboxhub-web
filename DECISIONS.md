# Architectural Decisions (DECISIONS.md)

## 1. RKP Qualification Criteria
- **Chosen**: A keybox is qualified as RKP (`is_rkp = 1`) if and only if it contains an EC/ECDSA key and certificate, and terminates at Google's Hardware Attestation EC Root (`google_p384_2026` / `Key Attestation CA1`).
- **Considered & Rejected**:
  - *Qualifying any EC certificate as RKP*: Rejected because legacy or non-attestation self-signed/test EC keys are not Remote Key Provisioned keys trusted by Google's hardware attestation.
  - *Requiring RSA + EC dual-key for RKP*: Rejected because pure RKP keyboxes often only contain modern ECDSA keys.

## 2. Keybox Quality Scoring Algorithm
- **Chosen**:
  - Base pass: +500, warn: +200, softban: -300 bonus exclusion.
  - RKP verification: +1000 points.
  - Full certificate chain completeness: +150 per recognized trusted root, +50 per certificate up to 400 max.
  - Dual-key (EC + RSA) presence: +200 bonus.
  - Chain signature validity: +100 bonus.
- **Considered & Rejected**:
  - *Comparing only certificate count*: Rejected because a malformed or low-grade RSA chain with 4 intermediate certs shouldn't beat an authentic 3-cert RKP chain.

## 3. Duplicate Serial Handling & Deduplication
- **Chosen**: In-place upgrade in SQLite (`UPDATE keyboxes SET xml_content = ?, check_result = ?, algorithm = ?, is_rkp = ? WHERE id = ?`). Preserves the primary key `id`, user feedback/report counter, and timestamps, preventing link breakage while upgrading the stored payload.
- **Considered & Rejected**:
  - *Deleting and inserting a new row*: Rejected because it increments the auto-increment ID and wipes out user reports and tracking history.
  - *Skip-only (previous behavior)*: Rejected because crawler discovery of full/better chains for existing keys was being dropped.

## 4. Download Priority Hierarchy (`/api/download`)
- **Chosen**: 4-Tier Selection Hierarchy:
  - Tier 1: `status = 'strong'` AND `is_rkp = 1`
  - Tier 2: `status = 'strong'` (standard keys)
  - Tier 3: `status = 'device'` AND `is_rkp = 1`
  - Tier 4: `status = 'device'` (standard keys)
  Within the active tier, items are sorted by quality score descending, and a random pick is made among the top-scoring keys for load balancing.
- **Considered & Rejected**:
  - *Single SQL query with ORDER BY quality_score DESC LIMIT 1*: Rejected because it would repeatedly serve the single same keybox to all users, causing faster Google rate limiting/blacklisting of that single key.

## 5. Mobile Responsiveness Improvements
- **Chosen**:
  - Added CSS touch-scrolling horizontally (`overflow-x: auto; -webkit-overflow-scrolling: touch; scrollbar-width: none;`) on `.nav-links` so the navigation bar does not overflow the viewport on small mobile devices.
  - Removed rigid `min-width: 740px` and `max-width: 240px` caps that caused horizontal page stretching and text collisions on mobile viewports.
  - Added `.badge-rkp` styling and optimized `.table-actions` buttons to fit comfortably within mobile widths.
- **Considered & Rejected**:
  - *Hiding columns on mobile*: Rejected because users need to see status, algorithm, and action buttons directly.

## 6. Report Device Security & Threshold
- **Chosen**:
  - **Single Report Threshold (`>= 1`)**: 1 report immediately marks a keybox as degraded to `device` integrity.
  - **Shared Token Authentication**: Secures `/api/report` by requiring a valid subscriber access token (using the exact same token hash mechanism as webhook/Telegram subscribers via `getNotificationSubscriber` or admin session).
  - **Removed Public UI Report Button**: Stripped the "Báo Device" button from the public web repository table in `public/app.js` and `public/index.html`. Public unauthenticated users cannot tamper with key status.
- **Considered & Rejected**:
  - *Keeping the UI button with a captcha*: Rejected because public users should not demote keys arbitrarily, and API reporting is intended for authorized client systems / automated testers.
  - *Separate token table for reports*: Rejected in favor of unifying with subscriber tokens (`notification-settings.json`), keeping token management streamlined.

## 7. Extended Keybox Metadata in `/api/status`
- **Chosen**:
  - Added a `keyboxes` array to `/api/status` containing all active (`strong` and `device`) keyboxes ordered by RKP tier and status.
  - Each keybox item provides: `id`, `name` (sanitized `device_id` or `Keybox #{id} ({source})`), `device_id`, `status`, `download_url` (full URL pointing directly to `/api/download?id={id}`), `source`, `uploaded_at`, `is_rkp`, `certificate_count`, `algorithms` (array of algorithm strings), and `certificate_details` (per-key algorithm and certificate counts).
  - Preserved all existing root fields (`status`, `total_valid`, `strong_count`, `device_count`, `banned_count`, `softbanned_count`, `total_keys`, `last_updated`, `last_looted_at`) to guarantee 100% backward compatibility with legacy Kaorios Toolbox versions.
- **Considered & Rejected**:
  - *Replacing `/api/status` with an array*: Rejected because legacy app versions parse root fields and would throw JSONException.
  - *Including banned keyboxes*: Rejected because consumers of status selection only select valid and downloadable keyboxes.
  - *Relative download URLs*: Rejected in favor of full absolute URLs (`https://keybox.hzzmonet.io.vn/api/download?id={id}`) to allow direct downloading or simple extraction.

## 8. Fallback Telegram Bot Architecture
- **Chosen**:
  - Native zero-dependency Telegram bot module (`src/telegram-bot.js`) utilizing Node.js 22 built-in `fetch`, `FormData`, and `Blob`.
  - Outbound long polling (`getUpdates`) by default with initial stale update dropping (`deleteWebhook({ drop_pending_updates: true })`) so the bot functions reliably during web domain outages without requiring incoming HTTPS traffic.
  - Token resolution hierarchy: `process.env.TELEGRAM_BOT_TOKEN` -> first configured subscriber bot token in `data/notification-settings.json`.
  - Command set:
    - `/status`: Real-time system health, strong/device/softban/banned counts, and last attestation timestamp.
    - `/list`: Overview of all active keyboxes with ID, status, RKP/HW tag, sanitized device identifier, and quick-download syntax.
    - `/keybox [none/rkp/hw/device/{id}]`: Direct delivery of watermarked `keybox.xml` document attachments with structured captions.
    - `/start`, `/help`: Interactive usage guide.
  - Group chat compatibility: Strips `@botname` command suffixes and suppresses unknown command warnings in group chats to eliminate noise.
  - Webhook endpoint (`POST /api/telegram/webhook`) exposed on Express for future hybrid or webhook-driven routing once the domain is restored.
- **Considered & Rejected**:
  - *Third-party bot frameworks (`telegraf`, `node-telegram-bot-api`)*: Rejected to keep the codebase minimal, dependency-free, and resilient against supply chain drift.
  - *Webhook-only mode*: Rejected because the current web domain is down; Telegram webhooks fail without valid public HTTPS certificates.
  - *Plain text XML distribution*: Rejected because mobile Android root tools (KernelSU, Magisk, TrickyStore) require importing `.xml` files directly. Document uploads provide a one-tap import experience.

## 9. Google AdSense Integration
- **Chosen**:
  - Embedded Google AdSense client script (`ca-pub-7263466911273897`) in `<head>` of both the root domain `hzzmonet.io.vn` (`/var/www/hanami/index.html` via `bio`) and subdomain `keybox.hzzmonet.io.vn` (`public/index.html`) with `async` and `crossorigin="anonymous"`.
  - Complies with Google AdSense requirement where new sites must be verified at the top-level root domain (`hzzmonet.io.vn`) before subdomains can be activated.
- **Considered & Rejected**:
  - *Embedding only on subdomain `keybox.hzzmonet.io.vn`*: Rejected because Google AdSense site addition requires verifying the root domain (`hzzmonet.io.vn`) first; crawlers reject verification if the snippet is absent from the root domain.
  - *Placing at end of `<body>`*: Rejected because Google AdSense site verification crawler specifically requires the tag to reside within `<head> ... </head>`.
  - *Dynamically injecting via JavaScript*: Rejected to ensure the verification scraper detects the snippet in static HTML parsing passes.

## 10. Modern Developer Tool Bento Grid UI Architecture
- **Chosen**:
  - Full redesign inspired by Linear and Vercel: Deep obsidian palette (`#080b0e`, `#0d1217`, `#131920`), subtle crisp 1px borders (`rgba(255, 255, 255, 0.07)`), and emerald/cyan glowing accents (`--primary: #10b981`, `--rkp-cyan: #06b6d4`).
  - Bento Grid layout: Modular CSS Grid with auto-fit minmax responsive sizing, separating Hero Status Engine, 4 Metric Tiles (Strong Tier 1, Device Tier 2, Revoked Purged, Total Inventory), Quick Operations (Profile Download & Upload Studio), Detailed Inspection Panel, Repository Table, Keybox Repair Studio, Community Sources, Notifications Hub, and API Reference.
  - Dark Mode Only: Exclusively engineered for high-performance developer dark environments with maximum visual contrast and zero glare.
  - Sub-tabs and micro-interactions: Clean pill filters with keyboard navigation (`ArrowLeft`/`ArrowRight`, `Home`, `End`), drag-and-drop zone with animated dashes, and instant clipboard feedback.
- **Considered & Rejected**:
  - *Light mode toggle / dual theme*: Rejected per user preference for an exclusive, highly refined developer dark theme that matches modern terminal & devtool aesthetics.
  - *Accordion or single vertical scroll stack*: Rejected because a single vertical list requires extensive scrolling and obscures system status and metrics on wider displays. Bento Grid provides high information density with immediate clarity.

## 11. Profile-Specific Keybox Provisioning (`/api/download?profile=...`)
- **Chosen**:
  - Extended `/api/download` with `profile=rkp` (Remote Key Provisioning, ECDSA P-256) and `profile=hw` (OEM Hardware keys with dual EC + RSA support), alongside existing quality-prioritized general downloads.
  - Extended `/api/status` to return `total_rkp_valid` and `total_hw_valid`, and added `profile: "rkp" | "hw"` to all items in `keyboxes`.
  - Added dedicated UI download cards for both profiles in the Quick Operations Bento with direct cURL copy commands and download links.
  - Added client-side state handling to disable profile download buttons when no valid keys are present in that profile.
- **Considered & Rejected**:
  - *Separate endpoints `/api/download/rkp` and `/api/download/hw`*: Rejected in favor of query parameter `?profile=...` on the standard `/api/download` endpoint to maintain a unified URL structure compatible with existing clients.
  - *Serving hardware keys when RKP is explicitly requested*: Rejected because clients requesting RKP require Google's EC P-384 root chain specifically; returning an OEM RSA key when RKP was asked would fail client expectations.

## 12. Canonical Keybox XML Synchronization & AOSP KeyBoxManager Compatibility
- **Chosen**:
  - Enforce the official AOSP / Kaorios `KeyBoxManager.java` XML specification across the entire lifecycle (parsing, repairing, storing, and exporting/downloading):
    1. Every `<Key>` node strictly wraps all certificates in `<CertificateChain>` with an explicit `<NumberOfCertificates>` child tag matching the true certificate count.
    2. Any conjoined certificates (multiple PEM blocks concatenated inside a single `<Certificate>` tag) are automatically parsed and separated into individual `<Certificate format="pem">` tags.
    3. Dedicated canonicalizer function `formatCanonicalKeyboxXml` handles XML standardization with clean 4-space indentation and RFC 64-char line-wrapped PEM blocks.
    4. Automatic startup migration in `initDb()` canonicalizes any legacy records in `keyboxes.db`.
    5. Storage (`addKeyboxSkipDuplicate`) and export/download (`applyKeyboxWatermark`) strictly generate canonical XML.
- **Considered & Rejected**:
  - *Allowing raw/unwrapped `<Certificate>` tags without `<CertificateChain>`*: Rejected because AOSP `KeyBoxManager` uses a SAX/XML pull parser with an `inCertificateChain` boolean state flag; certificates outside `<CertificateChain>` are silently ignored, causing attestation initialization failures.
  - *Leaving concatenated PEMs in one `<Certificate>` tag*: Rejected because Java's `CertificateFactory.generateCertificate(InputStream)` parses only the first certificate from the stream unless iterated explicitly; Android KeyBoxManager stops after reading the first cert, losing the intermediate and root CA certificates.
  - *Formatting only at download time and keeping non-standard XML in DB*: Rejected because storing normalized canonical XML ensures database consistency, accurate certificate counting, and uniform hash generation.

## 13. Dark Premium Visual Refresh
- **Chosen**:
  - Visual-only refresh of the existing section order and grid layout; retain all element IDs, frontend handlers, API contracts, and existing language selection.
  - Ink blue canvas (`#101622`), slate surfaces (`#182131`, `#1e293c`), periwinkle action accent (`#acbaff`), muted cyan profile accents, and separate labeled success/warning/error states.
  - Be Vietnam Pro for readable Vietnamese interface text; retain JetBrains Mono for commands, XML, and identifiers. Inventory values use neutral text and tabular numerals rather than colored numbers.
  - Preserve the status panel as the visual focal point, with a stronger top border; keep surrounding surfaces quiet, without glowing effects or decorative gradients.
  - Wrap navigation at narrower widths, keep metrics in two columns on mobile, stack form controls and download profiles, and contain wide tables inside horizontal scroll regions without hiding columns.
  - Retain keyboard focus indicators, provide reduced-motion overrides, and bump the stylesheet query version to avoid stale cached styles.
- **Considered & Rejected**:
  - Sidebar navigation, reordered sections, or new interaction flows: rejected because the requested scope preserves the existing layout.
  - Light theme, translation changes, new dependencies, and backend modifications: outside the requested visual refresh.
  - Emerald glow styling: replaced with a quieter blue/periwinkle palette to distinguish the refresh from the previous theme.
- **Verification**:
  - Existing local server returned the new stylesheet byte-for-byte; `node --check public/app.js` passed.
  - Source review checked frontend class bindings and responsive rules; added matching danger-button and refresh-spinner styles.
  - Browser verification was attempted but blocked because the configured Chrome binary is absent. Visual appearance, real-device overflow, and browser interaction checks remain unverified.

## 14. Central Administration, Shared Notifications and Expressive Appearance
- **Chosen**:
  - Dedicated `/admin` interface reuses the existing administrator password and expiring bearer session. Session credentials remain in page memory, not browser storage; logout clears sensitive form and token contents.
  - Administrators manage shared Webhook/Telegram settings, keybox deletion, source CRUD, independent recheck/source/browser refresh intervals, and per-IP limits for downloads, uploads/repair, operations, login and reports.
  - Legacy subscriber records remain for API authorization, but individual delivery is disabled. Shared delivery starts disabled rather than borrowing a user's existing bot/chat credentials. Saving settings does not send a test message; no test-send control is exposed.
  - Media is configured with direct HTTPS URLs, independently for desktop and mobile, with separate video poster URLs. Background video is muted; reduced-motion visitors use its poster or a solid fallback. Administration never previews remote media or plays music.
  - Music starts only after visitor interaction; preference is a per-device convenience stored defensively in browser storage. Browser autoplay restrictions and unavailable media leave a usable manual control.
  - Material 3 Expressive-inspired tonal surfaces, pill controls and varied rounded geometry retain the public section order. Administrators select light/dark content, accent color, card opacity and background dimming.
  - Bright-background browser checks initially motivated a 90% opacity floor; section 15 supersedes that floor at the user's request. Primary action ink is chosen from black/white using relative luminance. Accent colors do not replace normal text ink.
- **Considered & Rejected**:
  - Upload storage and new account/password systems: rejected in favor of URL-only media and existing administrator authentication, as requested.
  - Keeping subscriber notification delivery alongside shared delivery: rejected to avoid duplicate or unwanted group messages. Existing secrets are retained, not migrated into a shared destination.
  - Automatic music with sound and uncontrolled transparency: rejected because autoplay is restricted and variable image/video brightness can make text unreadable.
  - Public source mutation and expensive scan controls: moved to authenticated administration rather than leaving public controls that cannot perform their actions.
- **Operational assumptions**:
  - Limits apply to shared IPs collectively and are process-local; restarting resets counters. Only the local reverse proxy is trusted for client-IP forwarding.
  - Defaults are 60 downloads, 10 uploads/repairs, 3 scans/checks, 5 login attempts and 10 reports per IP per minute; they can be adjusted in administration. Server recheck and source schedules default to 60 minutes; browser data refresh defaults to 60 seconds.
  - The running service is not restarted during development. Backend activation requires a deliberate deployment/restart after verification; no existing notification destination is exercised by verification.
- **Verification**:
  - Full isolated suite: 54 tests passed, zero failed. Coverage includes settings validation, administrator authorization/CRUD, shared notification redaction and disabled legacy delivery, per-IP limit isolation, Retry-After, expiry and capacity.
  - Isolated Chromium checks passed at widths 320, 375, 768 and 1440: no page overflow, public tabs/language, admin login/settings persistence across tabs, key deletion, source creation, notification save, token issuance and logout cleanup.
  - Media checks used intercepted local fixtures: desktop image/mobile poster selection, reduced motion, unavailable audio, light/dark content over white backgrounds. No production Webhook or Telegram test messages were sent.
  - Browser API responses were mocked; backend behavior was exercised separately by the isolated test suite. Real Android/iOS playback and production reverse-proxy integration remain deployment checks.

## 15. Full Appearance Effect Ranges (2026-10-30)
- **Chosen**: Allow card opacity and background dimming from 0 to 1, and add card backdrop blur from 0 to 100px. Remove the CSS opacity floor, including on the hero card. Preserve saved values; legacy settings without blur use the previous 24px default.
- **Considered & Rejected**: Retaining the 90% opacity floor was rejected following explicit approval of full transparency and its readability tradeoff. Unbounded blur was rejected in favor of the agreed 100px maximum; rate limits and other security constraints are unchanged.
- **Verification**: Focused settings test passed, including saving/reloading both extremes, legacy blur fallback, and rejection outside the agreed ranges. Frontend syntax and diff whitespace checks passed. No live settings or notification destinations were changed; this update needs a backend restart.
- **Nested surface follow-up**: Apply the shared opacity to navigation, nested download/upload panels, form fields, code blocks, table headers/hover rows, filters, secondary controls and floating feedback. Keep primary actions and status colors distinct rather than fading text with element-level opacity. Chromium computed-style checks passed for eight representative surfaces at 0%, 50% and 100% opacity in both light and dark themes. Stylesheet cache version updated; no backend restart needed for this CSS follow-up.

## 16. Repository Release and Public Contributions (2026-10-30)
- **Chosen**: Publish the current source changes on a feature branch, with sanitized desktop/mobile README previews. Move the existing background into `public/images/bg.jpg`; accept local `/images/` media paths and switch the server's background configuration without changing other settings.
- **Data boundary**: Untrack SQLite/WAL and trust cache while preserving server files. Ignore runtime site/notification settings and local architecture notes; never stage credentials. Existing tracked dependencies remain unchanged to avoid unrelated repository churn. Old database snapshots remain in Git history; no history rewrite was authorized.
- **Public sources**: Supersedes the source-add restriction in section 14: anonymous visitors may add validated HTTPS sources, rate-limited per IP without immediate fetching. Editing/deleting/scanning remains administrator-only.
- **Mobile**: Reduce vertical gaps, profile-card stretching, upload-zone padding and footer spacing while retaining touch target sizes and table scrolling.
- **Rejected**: Shipping live database/configuration files, reusing live data for previews, or triggering a scan during anonymous submission. Previews use illustrative API fixtures with outbound requests blocked.
- **Clean startup fix**: Removing tracked runtime data exposed the database path being captured before test isolation and missing `data/` on fresh setups. Resolve/create the data directory inside `initDb`; retain runtime files on the server.
- **Verification**: Full suite passed 54/54 from a new external temporary working directory after fixing clean database startup. Earlier attempts failed on missing data directory and a corrected local path variable. Sanitized Chromium previews passed at 375px and 1440px with no horizontal page overflow; source syntax, diff checks and credential scans passed. No real test notifications sent.

## 17. GitHub Links and Ad Integration (2026-10-31)
- **Chosen**:
  - Add repository links to `https://github.com/hzzmonetvn/keyboxhub-web` in both the main header navigation actions (`.nav-actions`) and the footer (`.footer-content`).
  - Use responsive text display with `.btn-label` to collapse link text to an icon button on narrow mobile screens while preserving minimum touch target dimensions (36x40px).
  - Add Monetag service worker `public/sw.js` and loader script `public/ads.js` for ad zone integration, keeping them strictly excluded from git tracking in `.gitignore`.
- **Considered & Rejected**:
  - Placing GitHub link in the scrollable tab navigation bar: rejected to keep core operational navigation clear.
  - Committing ad scripts and service workers to source control: rejected to keep repository clean and avoid shipping third-party network scripts into the open-source repository.
- **Verification**:
  - Full test suite passed (54/54).
  - Verified local server response on port 8098 for navbar and footer links.
  - Changes pushed to `origin/main`.

## 18. Standardized Community Keybox Sources and Database Sanitization (2026-10-31)
- **Chosen**:
  - Standardize default 3rd-party community sources to include active verified endpoints: Specter Catalog, Yurikey (Yurii0307), AlwaysStrong (@evokerr), Evolution X, ZKOS Database (zuri1503), dare-devil-ex, TrickBox (GueRapii), GreyElaina, and mywoopies/mejson.
  - In `initDb()`, use `INSERT OR IGNORE` to incrementally seed any missing default sources across updates without overwriting existing administrator modifications.
  - Automatically disable known defunct sources returning HTTP 404/502 (FREECAMK, AnhTran1006, davidepalma, corsfix proxy, plain HTTP AlwaysStrong) and purge dummy test URLs (`example.test/community`) to eliminate noise and wasted timeouts in periodic cron loot cycles.
  - Safely synchronize the persistent `data/keybox.db` database file before service restart to ensure zero key loss and smooth process handover.
- **Considered & Rejected**:
  - Resetting or truncating the database sources table: rejected to preserve any user-added community sources and operational metadata.
  - Leaving defunct 404/502 endpoints enabled: rejected to prevent periodic looter cycles from spamming error logs.
- **Verification**:
  - Full test suite passed (54/54).
  - Service restarted (`systemctl restart keybox`); verified clean looter cycle completing in 7 seconds with zero 404/502 errors and 2 active valid keyboxes intact.

## 19. PC Video Background and Audio Separation (2026-10-31)
- **Chosen**:
  - Download high-definition video from X (tweet 2116367064436998250).
  - Split into a muted progressive H.264 MP4 video (`public/media/bg.mp4`), a 192kbps stereo MP3 audio track (`public/media/bg.mp3`), and a video poster frame (`public/media/bg-poster.jpg`).
  - Extend `mediaUrl()` validation in `src/site-settings.js` and `public/admin.js` to allow `/media/` paths in addition to `/images/` with path-traversal prevention.
  - Update `public/admin.html` input types from `type="url"` to `type="text"` to allow submitting repo-relative media paths without browser validation conflicts.
  - Configure desktop interface in `data/site-settings.json` to use `desktop_url: "/media/bg.mp4"`, `desktop_type: "video"`, `desktop_poster: "/media/bg-poster.jpg"`, and `music_url: "/media/bg.mp3"`.
- **Considered & Rejected**:
  - Keeping audio inside the background video file: rejected because modern browsers block or throttle autoplay for video elements with audio tracks. Stripping audio allows flawless muted background video autoplay while preserving audio for user-controlled background music.
  - Relying on external CDN/streaming URLs: rejected in favor of self-hosting the media assets directly inside `public/media/` for zero third-party latency, offline resilience, and guaranteed byte-range support.
- **Verification**:
  - Test suite passed 54/54 tests, including new unit test assertions for `/media/` path validation and directory traversal prevention.
  - Service restarted (`systemctl restart keybox.service`); verified HTTP 200 OK, `video/mp4`, `audio/mpeg`, and `image/jpeg` byte-range headers on port 8098.

## 20. AdBlock Detection and Polite Skip Modal (2026-10-31)
- **Chosen**:
  - Implement dual-layer AdBlock detection combining a standard DOM bait element (`.adsbox`, `.pub_300x250`, etc.) and a non-cors network probe to detect both cosmetic element blocking and network request filters.
  - Delay detection by 1.5 seconds after page load to prevent blocking initial rendering and ensure accurate filter evaluation.
  - Present a theme-aware glassmorphic modal inspired by the MiFirm design with a polite apology, emoji, and explanation that ad revenue sustains the free server.
  - Provide two straightforward actions:
    - Primary button ("Đã hiểu, tôi đã tắt" / "Understood, I turned it off") to reload the page when the user disables their blocker.
    - Dismissive text button ("Bỏ qua, tôi không muốn giúp" / "I do not want to help") saving dismissal state in `sessionStorage` so users can proceed unhindered without being nagged again during the session.
  - Integrate dynamic bilingual translations (Vietnamese and English) syncing automatically with the site language switch.
- **Considered & Rejected**:
  - Persistent localStorage cooldown or hard wall blocking keybox downloads: rejected in accordance with user choice to always allow skipping without degrading keybox lookup or download capabilities.
  - Third-party bloated adblock detection libraries: rejected in favor of lightweight (~40 lines) zero-dependency vanilla JS directly inside `public/app.js`.
- **Verification**:
  - Full test suite passed (54/54).
  - Validated syntax with `node --check public/app.js`.
  - Service restarted and static assets verified.

## 21. Revert PC Background to Static Image (2026-10-31)
- **Chosen**:
  - Revert PC desktop background to the previous high-quality static image `/images/bg.jpg` (`desktop_type: "image"`).
  - Clear `music_url` and remove the unused 2.3MB media files (`public/media/bg.mp4`, `public/media/bg.mp3`, `public/media/bg-poster.jpg`) to keep the repository lean.
  - Maintain the generic `/media/` URL validation support in `src/site-settings.js` and `public/admin.js` for future media usage.
- **Verification**:
  - Full test suite passed (54/54).
  - Re-verified `/api/site-settings` and static image asset delivery HTTP 200 OK on port 8098.

## 22. Unslop Interface Overhaul (2026-11-01)
- **Chosen**:
  - Execute a comprehensive 9-pass design unslopping across `public/style.css`, `public/app.js`, and `public/index.html`.
  - **Spacing**: Snap all paddings, margins, gaps, and heights to a strict 4px grid. Normalize header height from an oversized 84px to a compact 60px app bar. Container padding set to 24px desktop and 16px mobile.
  - **Color**: Eliminate hardcoded hex values (`#202d47`, `#43577e`, `#151e2e`, `#1f2b3f`, `#586985`, `#101622f5`). Introduce a unified Ink neutral dark ramp (`#0b0d14` canvas, `#11141c` surface, `#1a1e28` elevated, `#222836` subtle) with quiet 8% hairline borders and a single focused accent.
  - **Icons**: Remove casual emojis (`😥`, `👍`, `😔`) from the AdBlock modal and replace them with crisp, standardized SVG line icons and a dedicated icon wrap badge.
  - **Copy**: Adopt calm, professional, technical phrasing. Remove trailing exclamation marks from status messages and toasts. Refactor AdBlock messaging from guilt-inducing phrasing to respectful developer-focused explanations.
  - **Typography**: Eliminate extreme weights (700/800) in favor of 400/500 with 600 reserved for primary headings. Remove sub-10px unreadable fonts and enforce tabular numbers for metric counters.
  - **Nested Radius Math**: Replace random 9999px pills and oversized 32px borders with mathematical nested radii (`R_inner = max(4px, R_outer - padding)`): 16px cards, 8px inputs/controls, and 6px tags/badges.
  - **Visuals & Motion**: Standardize easing to `cubic-bezier(0.22, 1, 0.36, 1)`, hovers to 150ms, and maintain strict reduced-motion safeguards.
- **Considered & Rejected**:
  - Retaining arbitrary border radii and heavy border-top colored accents: rejected to avoid visual noise and ensure consistency across dense data views.
  - Generic template re-skinning: rejected in favor of an exact technical hardware-security console aesthetic tailored to Android attestation and X.509 verification.
- **Verification**:
  - 54/54 automated tests passing.
  - Validated syntax with `node --check public/app.js`.
  - Service restarted (`systemctl restart keybox.service`) and verified live HTTP 200 responses on port 8098.





## 23. Banned Status and Recent System Log (2026-11-02)
- **Chosen**:
  - Label the revoked-count metric `BANNED`; keep RKP reserved for the key profile classification.
  - Create a SQLite `keybox_logs` event table and record only events from installation onward: accepted keys as `added`, transitions to `device`, and rejected/deleted revoked keys as `banned`. Store Device ID, one serial value (blank when unavailable), status, and event timestamp; expose only the newest 10 events across the whole installation at public `GET /api/logs`.
  - Write banned events before rejecting an upload or deleting a previously stored key, preserving its identifiers after the key row is purged.
- **Considered & Rejected**:
  - Reconstructing prior history from current key rows: rejected because purged keys have no durable source data and the requested history starts when this feature is installed.
  - Per-user logs or an unbounded audit table: rejected because the log is system-wide and must retain at most 10 entries.
  - Requiring admin authentication for the display: rejected because the main dashboard log is public-facing and holds only key metadata already exposed by the public key listing.

## 24. Comprehensive Design Unslopping Pass (2026-11-11)
- **Chosen**:
  - Full execution of the unslop methodology across `public/style.css`, `public/app.js`, and `public/index.html`.
  - **Grid & Dimensions**: Enforced strict 4px grid across all interactive controls and card layouts. Standardized control heights (`.studio-tab-btn`, `.input-styled`, `.search-input`, `.adblock-btn-confirm`) to 36px, with `.btn-micro` at 24px (replacing inline styles). Corrected `scroll-padding-top` to 112px.
  - **Hairline Neutral Borders**: Replaced high-contrast neon/colored borders on status badges and tags (`.badge-strong`, `.badge-device`, `.badge-banned`, `.badge-rkp`, `.status-badge.*`) with calm hairlines (`var(--border)`).
  - **Iconography Standardization**: Unified SVG stroke widths across the entire application interface to a consistent 1.8. Replaced colored icon wraps with neutral elevated surfaces (`var(--bg-surface-elevated)`).
  - **Typography Normalization**: Stripped heavy weights (700/800) from Google Fonts imports for Be Vietnam Pro and JetBrains Mono, enforcing typographic hierarchy through scale (12px, 14px, 16px, 18px, 26px) and color contrast rather than extreme bold weights.
  - **Sentence Case & Copy Calming**: Eliminated shouty all-caps tags (`TIER 1` → `Tier 1`, `FALLBACK` → `Fallback`, `BANNED` → `Banned`, `INVENTORY` → `Inventory`), removed `text-transform: uppercase` from `.section-eyebrow`, and stripped all exclamation marks (`!`) from user-facing toasts and notifications in both Vietnamese and English.
  - **Inline Style Extraction**: Eradicated all scattered inline `style="..."` attributes from `public/index.html` and extracted them into semantic CSS utility classes (`.action-footer-wrap`, `.flex-1`, `.m-0`, `.panel-analysis`, `.modal-header-row`, `.panel-title`, `.table-title-group`, `.table-title`, `.empty-cell`, `.repair-meta-info`, `.repair-device-id`, `.repair-meta-actions`, `.repair-fixes-wrap`, `.repair-fixes-title`, `.footer-github-link`).
  - **Asset Versioning**: Bumped asset cache query parameters to `v=8.7` for `style.css` and `app.js`.
- **Considered & Rejected**:
  - *Retaining bold font weights (700/800)*: Rejected because heavy bold weights distort Vietnamese diacritics and create typographic visual clutter in dense technical consoles.
  - *Keeping colored borders on status badges*: Rejected because colored borders draw excessive eye focus away from primary data content, violating the "single bright element / quiet chrome" principle.
- **Verification**:
  - 56/56 automated unit/integration tests passing.
  - Clean syntax checks with `node --check public/app.js`.
  - Service restarted (`systemctl restart keybox.service`) and verified live HTTP response.

## 25. Automatic & Toggle Dark/Light Mode with OS prefers-color-scheme (2026-11-11)
- **Chosen**:
  - Implement dynamic automatic dark/light mode synchronization matching visitor operating system preferences (`prefers-color-scheme: light/dark`) with live update listeners (`matchMedia.addEventListener('change')`).
  - Introduce a 3-state visitor theme control (`Auto` → `Light` → `Dark` → `Auto`) in the navigation bar (`#btn-theme-toggle`), persisted via `localStorage.keybox_theme`.
  - Provide an inline anti-FOUC initialization script in `<head>` of `public/index.html` to eliminate flash of wrong theme on first paint.
  - Native CSS fallback via `@media (prefers-color-scheme: light)` for `:root:not([data-theme="dark"])` in `public/style.css`.
  - Dynamic overlay adaptation (`--overlay-bg: #ffffff` in light mode, `#000000` in dark mode) ensuring background canvas images maintain high legibility under both modes.
  - Luminance contrast safeguard: dynamically adjusting `--primary` and `--border-focus` to accessible indigo (`#4f5be8`) in light mode if the administrator's custom accent was tuned for dark mode.
  - Standardized SVG icons (Monitor for Auto, Sun for Light, Moon for Dark) strictly conforming to `stroke-width="1.8"`.
  - Full bilingual i18n integration in Vietnamese and English for labels, tooltips, aria-labels, and toast feedback.
  - Bumped asset cache versions: `style.css?v=8.8`, `site-ui.js?v=1.2`, and `app.js?v=8.8`.
- **Considered & Rejected**:
  - *Binary Light/Dark toggle without Auto*: Rejected because users expect automated system-level synchronization by default.
  - *Forcing server settings over visitor choice*: Rejected because client accessibility and viewing conditions require user-level preference precedence, with server mode serving as the graceful default.
  - *Waiting for `/api/site-settings` before theme paint*: Rejected to avoid visual flickering (FOUC).
- **Verification**:
  - 56/56 automated unit/integration tests passing (`npm test`).
  - Syntax verified with `node --check public/app.js` and `node --check public/site-ui.js`.
  - Service restarted (`systemctl restart keybox.service`) and confirmed HTTP 200 response on port 8098.

## 26. Public homepage inspired by Harness (2026-11-24)
- **Chosen**: A centered introduction and repository link above a single live status panel. The status summary and four labeled values share one frame instead of competing as separate cards. A steel-blue backdrop, quieter controls, and consistent section headings carry the layout through the tools, tables, and API reference.
- **Preserved**: Existing dashboard data bindings, API routes, administrator-managed accent and background media, the Auto/Light/Dark cycle, and a separate admin interface. Mobile navigation wraps within the screen; wide tables keep their own scroll areas.
- **Considered & Rejected**: A static product preview would duplicate the real dashboard and could drift from the current state. Forcing the reference's dark theme would discard visitor preferences. Replacing the existing navigation and form logic was unnecessary for the visual change.
- **Verification**: 56 automated tests passed. An isolated Chromium run checked live status and table data, the repository anchor, search and filtering, upload and repair tab switching, both languages, theme persistence and OS-driven switching. Navigation was checked from 320 to 1440 pixels at ten viewport widths.

## 27. Compact homepage navigation on scroll (2026-11-24)
- **Chosen**: Past 96px, switch to a translucent 48px bar inset 8px from the top. Wide screens keep the navigation inline in a narrower frame; narrow screens keep the brand and a disclosure button. The existing links and controls serve both layouts.
- **Considered & Rejected**: Shrinking the header's space in the page would move content during the transition. Duplicating the navigation would require synchronizing active links and controls. A fixed compact frame also keeps keyboard focus inside the open panel from scrolling the document back to the top.
- **Verification**: 56 automated tests passed. Chromium checked eight viewport widths in Vietnamese dark mode and English light mode, stable page layout, menu focus and dismissal, anchor visibility, and theme and language controls.
- **Visual follow-up**: Increased the navigation links' corner radius from 6px to 12px, keeping action buttons pill-shaped. Reduced the compact bar's background opacity from 85% to 70% without fading its text or changing the backdrop blur. Applying opacity to the entire bar would also fade its controls.

## 28. Copy API examples (2026-11-24)
- **Chosen**: Add a bilingual copy button to each API example header. Reuse the existing clipboard helper and toast, reading the full displayed code so multi-line examples keep their formatting.
- **Considered & Rejected**: Storing commands again in button attributes would allow the copied and displayed versions to drift.
- **Verification**: 56 automated tests passed. Chromium verified all four clipboard values, keyboard activation, both languages, layouts at 320px and 1440px, and feedback when clipboard access was denied or unavailable.

## 29. Refresh README previews (2026-11-24)
- **Chosen**: Replace the two existing screenshots with the current homepage in desktop dark mode and mobile light mode with the compact navbar showing.
- **Considered & Rejected**: Capturing the public site could include real data and custom appearance settings. The previews use an isolated local database with demo rows and no outbound requests.
- **Verification**: Inspected both Chromium screenshots and confirmed the expected theme, demo counts, mobile compact navbar, and no horizontal page overflow at 1440px and 375px.

## 30. R2 custom domain for downloads (2026-12-11)
- **Chosen**: Set `KEYBOX_CDN_PUBLIC_URL` to `https://keybox.hzzmo.net` in the server environment. Preserve the R2 bucket, object paths, and S3 upload endpoint.
- **Considered & Rejected**: Changing the S3 endpoint or hardcoding the domain in application code was unnecessary. The existing public URL setting controls download redirects independently.
- **Verification**: After restarting `keybox.service`, a HEAD request to `/api/download` returned HTTP 302 to the custom domain, and the target returned HTTP 200 with `Content-Type: application/xml; charset=utf-8`.

## 31. Temporary maintenance during the redesign (2026-12-16)
- **Chosen**: Use the Keybox site block in Caddy to return non-cacheable HTTP 503 responses for the public site and API. Keep the admin page, its assets, and admin API routes on the existing backend and authentication. The admin download button uses the public API and is paused too. Direct R2 downloads are unchanged.
- **Considered & Rejected**: Stopping the app would also disable admin access; adding application middleware would require a code change and restart for a temporary operational setting.
- **Verification**: The public homepage, status, download, and upload returned 503. The admin page and assets returned 200, and unauthenticated admin requests were rejected with 401. A direct R2 HEAD request returned 200 with an XML content type.
- **Reopen**: Restore only the Keybox block from `/etc/caddy/Caddyfile.keybox-pre-maintenance-2026-12-16`, validate the configuration, and reload Caddy. Keep newer changes for other hosts.
- **Notice**: The public page and API maintenance messages are in English. The page links to the free direct download at `https://keybox.hzzmo.net/keybox.xml`. Verified that the page and download API still return 503, `/admin` returns 200, and the direct link returns 200 with an XML content type.

## 32. Expiration and origin download handling (2026-12-16)
- **Chosen**: Rechecks report `banned` only for confirmed revocation, `expired` for expiration alone, and `invalid` for other failures. Failed keys remain unavailable. The log migration preserves existing entries without guessing why a past key was removed. `/api/status` reports an empty pool as `unavailable` and omits `banned_count`.
- **Considered & Rejected**: Leaving `direct=1` or XML in JSON responses would retain an origin download path. `/api/download` uses existing synced CDN URLs or returns an error with no key contents. No new CDN objects or download filters were introduced.
- **Verification**: 71 automated tests passed with synthetic certificates and mocked CDN. A separate temporary SQLite test verified migration from the old log schema, preservation of existing entries, and both new statuses after reopening the database. Application changes were not deployed.

## 33. Read-only public reopening (2026-12-17)
- **Chosen**: Serve a dedicated read-only status page from `/var/www/keybox-readonly` through Caddy. Allow only GET/HEAD for public status and logs. Map `/api/status` to the link-free `/api/update` response. Leave the existing backend and authenticated administration in place.
- **Considered & Rejected**: Restoring the old application proxy would also restore download and upload endpoints. A narrow proxy policy avoids restarting the backend and leaves the unrelated worktree changes untouched.
- **Verification**: Public homepage, status, update and logs returned 200; download, upload, repair, source listing and webhook requests returned 403; the admin page returned 200 and unauthenticated admin settings returned 401. The public status response contains no download links.
- **Rollback**: Restore only the Keybox block from `/etc/caddy/Caddyfile.keybox-pre-readonly-2026-12-17`, validate, then reload Caddy.

## 34. Full public reopening with the CDN build (2026-12-17)
- **Chosen**: Deploy the pending worktree (CDN/R2 offload, `telegram_channel` sources, `expired`/`invalid` recheck statuses) and restore the Keybox Caddy block to a plain `reverse_proxy 127.0.0.1:8098`. Deploying first means the public edge never serves a half-updated state. The admin download button works again because it calls the public `/api/download`.
- **Considered & Rejected**: Reopening Caddy without restarting the service would keep the 11 December build, which has no CDN redirect and no Telegram sources, so `keybox.xml` would be served from the origin again. Enabling `?direct=1` or restoring XML bodies was rejected in #32 and not revisited.
- **Migration rehearsal**: `initDb()` was run twice against a copy of the production database. The `keybox_logs` rebuild preserved all 10 rows, added `expired`/`invalid` to the CHECK, left no `keybox_logs_legacy`, and was a no-op on the second run. Seeding is `INSERT OR IGNORE`, so it added the two new defaults without reviving sources an admin had deleted.
- **Verification**: 71 automated tests passed. Caddy reported a valid configuration and reloaded; the only warning is the pre-existing formatting one on the `dns.` block. Public `/`, `/index.html`, `/app.js`, `/style.css`, `/api/status`, `/api/update`, `/api/logs`, `/api/site-settings`, `/api/sources`, `/api/keys` and `/admin` returned 200, `/api/download` returned 302 to `https://keybox.hzzmo.net/keybox.xml`, an empty `/api/upload` returned 400 rather than 403/404, and unauthenticated `/api/admin/settings` and `/api/admin/keys` returned 401. The public status payload contains the full keybox list and CDN links, and the service log had no errors after restart.
- **Backups**: Database and settings in `/home/opc/keybox-backups/20261217T024729Z`, taken with the SQLite backup API so the 4 MB WAL was included.
- **Rollback**: Restore the Keybox block from `/etc/caddy/Caddyfile.keybox-pre-readonly-2026-12-17` for read-only, or from `Caddyfile.keybox-pre-maintenance-2026-12-16` for the 503 maintenance page, validate, then reload Caddy. Restore `keybox.db` from the backup only if the log migration must be undone, and note that the schema change is not reversible in place.

## 35. Manufacturer column from the RKP attestation extension (2026-12-17)
- **Chosen**: Read the manufacturer from the leaf certificate's RKP attestation extension (OID `1.3.6.1.4.1.11129.2.1.30`) and surface it as a column on the public and admin keybox tables. The extension is a CBOR map whose key 3 is the vendor name. `parseCertificateDer` now collects the extension list, `parseRkpManufacturer` decodes that map, and `analyzeKeybox` copies the value to the key, keybox and result levels. The value lands in the existing `check_result` JSON, so no schema migration was needed.
- **Considered & Rejected**: Deriving the vendor from the source or filename was rejected — it is guesswork and already wrong in the live pool (`integrity box` turned out to be OnePlus, while `Evolution X (Gitea)` is Xiaomi). A nullable `manufacturer` column edited by hand was rejected because it needs manual entry for every key and drifts from the certificate. Searching for the OID bytes and reading the ASCII that follows was rejected: key 2 (the device ID) is 64 ASCII characters and sits before key 3, so byte scanning picks up the wrong string.
- **Data note**: The value is recorded by the device that produced the key, so it is authoritative for the certificate, not a claim about where the key was leaked. `1.3.6.1.4.1.11129.2.1.30` is present on all seven current keys; a chain without it yields `null` and the table shows a dash.
- **Backfill**: The seven existing rows were updated in place by re-running the analyzer and merging `manufacturer` into their stored `check_result`, leaving the rest of each record untouched. Future rechecks and uploads fill the field on their own, and the CDN `status.json` picked it up on the next sync.
- **Verification**: 77 automated tests passed, including six new cases in `test/manufacturer.test.js` covering a real leaf certificate, Xiaomi/realme/OnePlus payloads, a device ID that looks like text, and missing or malformed extensions. The public API, the admin API and the CDN `status.json` all report realme, Xiaomi and OnePlus for the expected keys. Chromium showed the header and every cell in both languages, a stable ten-column table, no page overflow from 1440px down to 375px, and no console errors beyond a missing favicon.
- **Layout note**: The table was already wider than its container at 1648px and scrolls inside `.table-responsive`; the new column does not change that, but on a 375px screen the manufacturer sits outside the initial viewport and needs a horizontal scroll.

## 36. Manufacturer summary in the status APIs (2026-12-17)
- **Chosen**: Add a `manufacturers` object to `/api/status` and `/api/update`, shaped as vendor name to key count (`{"realme":1,"Xiaomi":4,"OnePlus":2}`), counted over the downloadable keys only. Keys whose certificate carried no RKP extension are grouped under `Unknown`. The per-key `manufacturer` field from #35 stays as it was.
- **Considered & Rejected**: Returning an array of `{name, count}` was rejected because a plain object is easier to read for a count and the vendor names are unique. Adding the summary only to `/api/status` was rejected since `/api/update` is the endpoint that small clients poll and it would have to fetch the full status to get the same number. Counting every row, including banned ones, was rejected because the other totals in these responses already count only valid keys.
- **Verification**: 77 automated tests passed with new assertions on both endpoints. On production the summary is `{"realme":1,"Xiaomi":4,"OnePlus":2}`, its values sum to `total_valid`, and the same object appears in `/api/status`, `/api/update` and the CDN `status.json`. Chromium loaded the homepage with all seven rows and no console errors.

## 37. Say which keybox sits behind each profile link (2026-12-17)
- **Chosen**: Record the keybox id chosen for each profile file during the CDN sync and expose it as `cdn_download_details` in `/api/status`: `{default: {url, key_id, manufacturer}, rkp: {...}, hw: null}`. `keybox.xml`, `rkp.xml` and the other profile files each hold a single randomly picked keybox, so this is the only way to tell what a profile download will contain without fetching and parsing the file.
- **Considered & Rejected**: Adding the vendor to the XML itself was rejected: it changes files that devices parse and the value would still be invisible until the file is opened. Documenting the existing `download_url` per keybox was rejected as an answer to this request because the profile links are separate objects from `by-id/<id>.xml` and were the part that gave no answer. Making profile files hold every key was rejected as a behaviour change nobody asked for.
- **State note**: The map lives in memory next to the other sync state, so it is populated on the first sync after a restart and cleared by `resetCdnState`. A profile with no eligible key returns `null`, and a recorded id whose key has since left the pool reports `key_id` with a `null` manufacturer rather than a stale vendor.
- **Verification**: 77 automated tests passed, with new assertions that the sync records `key_id` for the profile it uploads and that an absent profile reports `null`. On production `keybox.xml` serves DeviceID `cc1a391f…`, which `/api/status` maps to #360 realme, and `rkp.xml` serves `Integrity Box v53`, mapped to #358 OnePlus — both confirmed by reading the uploaded files.

## 38. Manufacturer in the Telegram bot, in richer messages (2026-12-17)
- **Chosen**: Show the manufacturer in all three bot views: a per-vendor bar list in `/status`, a tag on each row in `/list`, and a manufacturer line in the caption of the file sent by `/keybox`. `getKeyboxWithManufacturer` reads the value out of the stored `check_result`, since `getKeyboxByFilter` and `getKeyboxById` return raw database rows that never carried it. The messages were also rebuilt with Telegram HTML: a divider, a status dot, a `<blockquote>` for the counts, and inline buttons on `/status` and `/list`.
- **Considered & Rejected**: Adding a `manufacturer` column to `keyboxes` was rejected — the value already lives in `check_result` and is refreshed on every recheck, so a column would be a second copy to keep in sync. Buttons without a `callback_query` handler were rejected: Telegram would show them and silently do nothing, so a handler was added in the same polling loop. Markdown was rejected in favour of the HTML parse mode already in use.
- **Bot data note**: The profile caption uses the key actually attached, not the profile file, so it cannot disagree with the document the user receives.
- **Verification**: 79 automated tests passed, including new checks for the manufacturer line in the caption, the bar list in `/status`, the tag in `/list`, the presence of `reply_markup` on `/status`, and a `callback_query` for `list` rendering the list. Against production data the bot renders 7 keys as Xiaomi 4, OnePlus 2, realme 1, and the `/keybox rkp` caption reports OnePlus for key #357. `getMe` for the configured token returns `@keyboxtrackerbot` and `getWebhookInfo` shows no pending updates or errors. No message was sent to the live chat from here.

## 39. Notifications carry enough to update status on their own (2026-12-17)
- **Chosen**: Enrich the outgoing webhook payload with `manufacturer`, `is_rkp`, `last_checked_at`, `serials`, and a `certificate` block (`overall`, `root`, `root_level`, `chain_valid`, `leaf_serial`, `expires_at`, `revocation`). A receiver can now act on an event without calling `/api/status` afterwards, which is what "update status from the webhook" needs.
- **Considered & Rejected**: Pushing the whole `check_result` was rejected — it is large and repeats the certificate chain on every event; the summary carries the fields that change. Adding a new inbound endpoint was rejected as a duplicate of `/api/report`, which already covers reporting. Re-sending the XML was rejected in #13 and stays rejected: the payload must not carry key material.
- **Bug fixed on the way**: when a recheck rejected a key, the notification reused the stored `check_result`, which was the last successful check. A revoked key therefore went out with `revocation: "pass"`. The snapshot now carries the analysis that produced the rejection. The new assertion fails against the old code and passes against the fix.
- **Verification**: 79 automated tests passed. Against key #360 the payload reports manufacturer realme, is_rkp true, three serials, and a certificate block naming the Google P-384 root with `revocation: "pass"` and an expiry, at 865 bytes. A scan of the serialised payload finds no `PRIVATE KEY`, no attestation XML and no `created_ip`.
