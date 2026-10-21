# SPEC.md: PageLink (week 2026-43), clean-room spec
Status: Adam said GO for a **7-day test only**. Spec Writer output. Nothing has been built, posted or sent.
Inputs: strategy.md, pain.md, competitors.md. No investigation.md exists. No proprietary code, assets or UI copy from Linktree, Carrd, Beacons or Meta is used or described beyond public behavior.

## 1. Problem and JTBD
Meta now limits many Facebook business Pages to links in 2 organic posts or comments per month unless they pay for Meta One ($14.99–$499.99/mo, as shown in RNZ/NetSource; see pain.md). Churches and one-truck service businesses use those links for livestreams, events and booking, and the "link in the comments" workaround now counts too.
**JTBD:** "When I post on my Page, give me one link that always shows people this week's livestream, events and booking info, so I don't pay Meta or waste my 2 free links."

## 2. Users and beachhead
- **Church media/office volunteers:** they update weekly (service time, livestream link, events), rotate often and aren't technical. They need helpers who can update without a new account.
- **One-truck service owners** (soft wash, lawn, cleaning): they need a "Book / Call / Text" link, this month's special and before/after posts.
- **Beachhead:** Pages Adam can reach personally (Ocala/Marion County churches, trade owners) plus r/churchtech readers (outreach only with Adam's approval).

## 3. Platforms
Web only (a mobile-first public page). Editing happens in Google Sheets, which works on any phone or computer. No native apps.

## 4. MVP scope (must have)
**A. Link page**
1. One public page per org at a stable URL, e.g. `<host>/<slug>`.
2. The page reads a Google Sheet the org owns (tab `Links`, columns: `title | url | start_date | end_date | pinned | category`).
3. It shows only rows where today is within start/end (blank means always), pinned rows first, then by start_date ascending.
4. Header from tab `Settings` (org name, tagline, phone, text number, logo URL, accent color from 3 presets).
5. Fixed buttons when filled in: Call (`tel:`), Text (`sms:`), Directions (maps link).
6. Changes in the Sheet appear on the page within 10 minutes. There's no PageLink login: editing rights are just Google Sheet sharing.
7. A downloadable QR code (PNG) for the page URL, for bulletins and truck magnets.
8. Bad rows (missing title, or a URL that isn't http/https/tel/sms) are skipped and listed in a `Problems` note at the bottom of the Sheet's `Settings` tab, or on an `/admin-check` view that doesn't change anything (pick one at build time).

**B. 2-link planner**
9. Tab `Planner` in the same Sheet. The owner lists planned posts for the month (`date | post_idea | has_direct_link (Y/N)`).
10. The planner shows "link posts used this month: X of 2" and warns when a 3rd row is marked Y.
11. For posts without a direct link, it offers 3 caption endings that point to the page (plain text). Examples: "Times and links: link in our bio", "Book online, link on our Page", or the short page URL written out.
12. The planner is advisory only. It never reads from or posts to Facebook.

**C. Setup**
13. A copyable Google Sheet template (church version and service-business version) with sample rows.
14. Setup takes 5 minutes or less: copy the template, fill in Settings, share it as "anyone with the link can view" (or publish to web), paste the Sheet link into a one-field form, and get the page URL plus QR code.

## 5. Out of scope (non-goals for the test)
- Posting to or reading from Facebook, Instagram or any Meta API. Scraping Meta.
- Payments, stores, tipping, email lists, analytics dashboards beyond a simple view count.
- Custom domains, accounts/logins, a drag-and-drop editor, themes beyond 3 presets.
- Multi-language, ChMS integrations (Planning Center etc.), booking calendars.
- Anything that copies Linktree, Carrd or Beacons UI, copy or assets.
- Storing personal data beyond what the org puts in its own Sheet. No visitor tracking cookies.

## 6. Observable behavior and edge cases
| case | expected behavior |
|---|---|
| Sheet not shared or published | Setup form shows "PageLink can't read this Sheet. Set sharing to 'anyone with the link can view' and try again." No page is created. |
| Sheet later made private | The page shows the last good version for up to 24h, then a neutral "Links are being updated" message. |
| 0 active rows | The page shows header plus Call/Text buttons and "No links this week". |
| More than 30 active rows | Shows the first 30 and notes the overflow in Problems. |
| Expired event | Hidden automatically the day after end_date (org's timezone from Settings; default America/New_York). |
| Malicious URL scheme (`javascript:` etc.) | Row skipped and flagged. |
| Duplicate slug | The setup form suggests `<slug>-2`. |

## 7. Acceptance tests (Given / When / Then)
1. **Given** a shared template Sheet with 3 valid rows, **when** the owner submits the Sheet link, **then** a page URL and a QR PNG are returned within 30 seconds and the page shows those 3 rows.
2. **Given** a live page, **when** a row is added in the Sheet, **then** it appears on the page within 10 minutes without anyone touching PageLink.
3. **Given** a row with end_date yesterday, **when** the page loads, **then** that row isn't shown.
4. **Given** a row with start_date tomorrow, **when** the page loads today, **then** it isn't shown. Tomorrow it is.
5. **Given** two rows with pinned=Y, **when** the page loads, **then** they appear above unpinned rows.
6. **Given** a row with URL `javascript:alert(1)`, **when** the page builds, **then** the row isn't rendered and appears under Problems.
7. **Given** Settings has a phone and text number, **when** the page loads on a phone, **then** the Call and Text buttons open `tel:` and `sms:` with those numbers.
8. **Given** a private (unshared) Sheet, **when** submitted, **then** the setup form shows the sharing instruction and creates no page.
9. **Given** the Planner tab with 2 rows marked Y this month, **when** a 3rd row is marked Y, **then** the Sheet shows a visible warning ("3 of 2 link posts planned").
10. **Given** a Planner row marked N, **then** 3 caption endings that mention the page are shown for that row.
11. **Given** the QR PNG, **when** it's scanned by a phone camera, **then** it opens the page URL.
12. **Given** the page on a 360px-wide phone screen, **then** there's no horizontal scrolling and all buttons are at least 44px tall (manual check).
13. **Given** any page, **then** it sets no third-party tracking cookies (manual check in browser dev tools).
14. **Given** a church template copy, **when** a volunteer with only Sheet edit access changes the livestream URL, **then** the page updates (no PageLink account needed).

## 8. Cheapest free-tool build path
**Option A (recommended, about $0):**
- Google Sheets template. The Planner math, warning (conditional formatting) and caption endings are Sheet formulas, no code.
- Page: one static HTML/JS page hosted free on **Cloudflare Pages** or **GitHub Pages**. The page fetches the org's Sheet as CSV through Google's "publish to web" CSV URL at load time, with a 10-minute browser/edge cache. The org config (slug → CSV URL) is a small JSON file in the repo for the 5–10 test Pages, so there's no database.
- QR: generated client-side with an open-source QR library (MIT; record it in DEPENDENCIES.md).
- Setup form: for the test, a **Google Form** that collects the Sheet link and slug. The builder adds the entry to the JSON by hand (concierge MVP, 10 Pages or fewer).
- Domain: use the free `*.pages.dev` / `*.github.io` subdomain for the test.

**Option B (fallback):** a Google Apps Script web app bound to a master Sheet (free, stays inside Google). It has slower page loads and Google-branded URLs.

The free-tier limits of these hosts haven't been verified for this spec. Confirm them at build time.

## 9. Dependencies allowed
Open-source only, with licenses listed: e.g. a QR library (MIT) and a CSV parser (MIT). No paid APIs. No Meta APIs.

## 10. The 7-day experiment
- **Day 0:** Adam dogfoods on A&W Softwash and one faith/church Page (these don't count toward the 5).
- **Days 1–2:** recruit (see §11). The builder sets up each Page concierge-style.
- **PASS (all three must be true):**
  1. **5 outside Pages** (not Adam's) have a live PageLink linked from their Page bio or a post by Day 3.
  2. **3 of those 5 are still using it on Day 10** (7 days after setup). "Using it" means the link is still on their Page AND the Sheet was edited at least once after setup (from the Sheet's version history, with their permission, or by asking them).
  3. **At least 1 owner says yes** to "Would you pay $3–5/mo to keep this?" (a stated yes in writing is enough; no money is collected during the test).
- **FAIL:** any of the three is missed. Then KILL and log it in SCOREBOARD.md and MEMORY.
- **Also record (not pass/fail):** setup minutes per Page, number of edits, page views (optional count only), and quotes on what they'd change.

## 11. Recruiting plan
Targets (10 to get 5): Ocala/Marion churches Adam knows, fellow soft wash and trade owners in his network, and r/churchtech (one post, only if Adam approves the text). Order: warm 1:1 messages first, then the community post. Nothing is sent until Adam approves the exact text and recipient. Adam sends from his own accounts, or approves an agent sending each one.

**DRAFT (for Adam's approval, not sent): 1:1 text/DM to a church contact**
> Hey [Name], it's Adam Wright. Facebook started limiting Pages to 2 posts with links a month unless you pay. I'm testing a free fix: one link for your Page that always shows your livestream, service times and events, and you update it from a simple Google Sheet. I'll set it up for you in about 10 minutes, free. Want to try it for a week and tell me what you think?

**DRAFT (for Adam's approval, not sent): 1:1 message to a trade owner**
> Hey [Name], Adam from A&W Softwash. Have you hit Facebook's new 2-links-a-month limit on your business Page yet? I'm testing a free one-link page with your Book / Call / Text buttons and this month's special that updates from a Google Sheet. I'll set it up for you for free. Interested in a 1-week test?

**DRAFT (for Adam's approval, not sent): r/churchtech post**
> Title: Free test: one auto-updating link for your Page after the Meta One link limit
> Body: After the 2-link limit hit our Pages, I built a simple free page that pulls your livestream/events/links from a Google Sheet your volunteers already edit (no new logins). Looking for 5 churches to try it for a week and give honest feedback. I'll set it up for you. Comment or DM if interested. (Check r/churchtech self-promotion rules before posting.)

**DRAFT (for Adam's approval, not sent): Day 10 check-in**
> Thanks for testing PageLink this week! Two quick questions: (1) Are you still using it, and what would you change? (2) If it stayed $3–5 a month after the test, would you keep it? An honest no helps just as much.

## 12. Open questions for Adam (answer before Builder starts)
1. Hosting: Cloudflare Pages or GitHub Pages (both need an account Adam controls)?
2. Product name and URL slug format OK ("PageLink", `<host>/<slug>`)?
3. Who sends outreach: Adam personally, or should an agent send each approved message?
4. Do Adam's own two Pages count only as dogfood (current spec), not toward the 5?
5. Is "edited the Sheet at least once" the right bar for "still using it"?

## 13. Out of bounds
No copying proprietary code, assets or UI copy. No Meta scraping or API use. No DRM/ToS bypass. No collecting visitor personal data. No posting or outreach without Adam's explicit approval of text and recipient.
