# PageLink

PageLink is one link for a Facebook Page bio. It shows the livestream, events, or booking links that are current today. You change those links in a Google Sheet you own. The page reads that sheet. It does not post to Facebook, it does not use Meta's APIs, and it does not track visitors.

This is a free 7-day test. There is no PageLink account and no fee.

The live example is labeled **EXAMPLE**. It is a made-up church, not a real congregation: open `example` on the site (locally, [http://127.0.0.1:8731/example](http://127.0.0.1:8731/example)).

## Set up your page (about 10 minutes)

You need a Google account. You do not need to know GitHub, and you do not create a PageLink login.

### 1. Make your own copy of the sheet

1. Download one template:
   - Church: `template/pagelink-church.xlsx`
   - One-truck or service business: `template/pagelink-service.xlsx`
2. Go to [Google Drive](https://drive.google.com).
3. Click **New**, then **File upload**, and choose the file you downloaded.
4. Open the uploaded file. Click **Open with Google Sheets**.
5. If you only see a preview, that step matters: PageLink needs a real Google Sheet, not the Excel preview.

The sample words all say EXAMPLE. Replace them with yours. The phone numbers in the sample are fake.

### 2. Fill in Settings

Open the **Settings** tab. Edit column B. Do not rename column A.

| Setting | What to put |
|---|---|
| org_name | Church or business name |
| tagline | One short line under the name |
| phone | Number for the **Call** button |
| text_number | Number for the **Text** button |
| logo_url | Optional. An `https://` image address, or leave blank |
| accent | `pine`, `navy`, or `ember` |
| timezone | Leave `America/New_York` unless you know another zone, such as `America/Chicago` |
| address | Street address for the **Directions** button |
| page_url | Leave blank for now. You will paste your page link here in step 5 |

`America/New_York` decides which calendar day an event disappears. An event hides the day after its end date in that timezone.

### 3. Fill in Links

Open the **Links** tab. One row per link. Do not rename the header row.

| Column | Required | What it means |
|---|---|---|
| title | Yes | Words people see |
| url | Yes | Must start with `https://`, `http://`, `tel:`, or `sms:` |
| start_date | No | First day to show it, written `YYYY-MM-DD` (for example `2026-10-20`). Blank means no start |
| end_date | No | Last day to show it, same date style. It hides the day after this date. Blank means no end |
| pinned | No | `Y` keeps it at the top. `N` or blank does not |
| category | No | Short label such as `livestream`, `event`, or `booking` |

Dates can also be typed like `10/20/2026`. Blank start and end means the link stays up.

A row with no title, or a link that is not `http`, `https`, `tel`, or `sms`, is skipped. `javascript:` links are skipped. To see why, add `/admin-check` to the end of your page link. That check only reads the sheet. It does not change anything.

The page shows at most 30 current links. Pinned rows come first, then earlier start dates.

### 4. Let PageLink read the sheet

1. Click **Share** (top right).
2. Under **General access**, choose **Anyone with the link**.
3. Set the role to **Viewer**.
4. Click **Copy link**.

People with that link can read the sheet. They cannot edit it. When a volunteer should change the livestream or the special, click Share again and invite their Google account as **Editor**. They do not need a PageLink account.

If your organization blocks "anyone with the link":

1. In the sheet, choose **File → Share → Publish to web**.
2. Choose **Link** and **Entire document**.
3. Click **Publish**.
4. Copy the published link. It contains `/spreadsheets/d/e/`.
5. Paste that link in the next step.

Publish to web can be slower to show edits. Sharing as Viewer is the way edits show up within 10 minutes. On 2026-10-20, Google's public CSV address answered a browser on another site and sent `cache-control: no-cache`, so the sheet itself is not held for 10 minutes. PageLink waits at most 10 minutes in the visitor's browser before reading it again.

### 5. Create the page and the QR code

1. Open the PageLink site the host gave you.
2. Paste the sheet link into **Google Sheet link**.
3. The short address is optional. Leave it blank and you still get a working link.
4. Press **Create my page**.

You get a page link and a QR code within a few seconds. Put the page link in the Facebook bio. Download the QR PNG for a bulletin or a truck magnet. A phone camera opens the page link from that code.

If the sheet is not shared, the form says:

> PageLink can't read this Sheet. Set sharing to 'anyone with the link can view' and try again.

No page is created until the sheet can be read.

If you typed a short address someone already uses, the form suggests the next one, such as `grace-ocala-2`. The working link still uses your sheet id, so two pages do not collide.

Paste the page link into Settings, next to `page_url`, so the Planner can write it into captions.

### 6. Update it later

Edit the Links tab when the livestream, event, or special changes. Reload the public page after up to 10 minutes. You do not log in to PageLink, and you do not publish again.

If the sheet is later made private, a phone that already opened the page keeps the last good copy for 24 hours, then shows "Links are loading / unavailable." A person who has never opened it sees that message right away. GitHub Pages has no server to store one shared backup.

## Memorial Baptist Church

The first live church page is `memorial-baptist`. It reads Google Sheet `1EMX9zQYWu5XymeVWwLBFmxnTp6Gajq7tK05byHkjHHs` through the gviz CSV addresses for the Links and Settings tabs. The Planner tab stays in the sheet and is not shown on the page.

That sheet is shared as **Anyone with the link → Viewer**, so the page reads the live rows. Hidden rows (`Show` is FALSE) drop off, and the rest sort by `Order`. If sharing is turned off later, the page shows **Links are loading / unavailable**.

Links columns: `Order`, `Show`, `Label`, `Subtitle`, `URL`, `Icon`. Icons: map, clock, heart, message, people, play, live, directions, email, facebook.

Settings rows: `Title`, `Tagline`, `Address`, `Phone`, `HeaderColor`, `LogoURL`, `Website`, `Email`.

On GitHub Pages the church page is [https://adamwright721.github.io/pagelink/memorial-baptist/](https://adamwright721.github.io/pagelink/memorial-baptist/).

### Add another church or business

1. Copy the sheet and share it as Anyone with the link, Viewer.
2. Add a block to `data/config.json` and push:

```json
{
  "slug": "grace-ocala",
  "sheetId": "THE_SHEET_ID",
  "layout": "card",
  "title": "Grace Chapel",
  "tagline": "Sundays at 10",
  "headerColor": "#223855"
}
```

The page is then `/grace-ocala`. The title, tagline, and color in the file are only the standby text while the sheet cannot be read. The sheet wins once it is shared.

You can also open `/?sheet=THE_SHEET_ID` with no config edit. That address works as soon as the sheet is shared.

Zero current links still shows your name plus Call and Text, and the words "No links this week."

## Planner tab

The Planner does not talk to Facebook. It is a reminder inside the sheet.

Columns: `date`, `post_idea`, `has_direct_link`.

- Put `Y` when that Facebook post itself will contain a link.
- Put `N` when it will not.
- The top of the tab says `link posts used this month: X of 2`.
- Only `Y` rows dated this month count. A `Y` from last month does not.
- A third `Y` this month turns the top bar red and says `3 of 2 link posts planned`.
- Each `N` row shows three caption endings:
  1. `Times and links: link in our bio`
  2. `Book online, link on our Page`
  3. Your page link, once `page_url` is filled in on Settings

The sample rows are dated this month on purpose. Row 4 is `N` so you can see the captions. Rows 5 and 6 are `Y`. Change row 4 to `Y` to see the warning. Delete the EXAMPLE rows when you start your real month.

## Try the EXAMPLE page

`data/config.json` points the address `example` at sample CSV files. The name is **EXAMPLE Community Church**. Two rows are bad on purpose (a missing title, and a `javascript:` link) so `/example/admin-check` has something to show. Those rows are not on the public page. A future event and an old picnic are hidden because of their dates.

A page can also run from local CSV files in this repository, with no Google Sheet. Put `links` and `settings` paths in `data/config.json`, the same way the `example` and `aw-softwash` entries do. The files use the same columns as the sheet tabs. A relative URL under `data/` or `assets/` is allowed, so a Save contact button can point at a `.vcf` file in the repo. The A&W Softwash card is [https://adamwright721.github.io/pagelink/aw-softwash/](https://adamwright721.github.io/pagelink/aw-softwash/).

## Host it on GitHub Pages

The site is static. GitHub Pages serves the files as they are. There is no build server and no GitHub Actions workflow.

Checked against GitHub's docs on 2026-10-20 ([GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)):

- Free for a public repository on GitHub Free.
- Published site up to 1 GB. Soft bandwidth limit 100 GB per month.
- Soft limit of 10 builds per hour. This project does not run a build.
- GitHub Pages is not meant to host a paid product or other commercial software service. This 7-day test is free. If you later charge a monthly fee, move the site off GitHub Pages.
- GitHub logs visitor IP addresses for its own security. PageLink does not add analytics and does not set cookies. You do not get that log.

### Steps for @adamwright721

1. Create a **public** repository named `pagelink` on the account `adamwright721`.
2. Put this project on the `main` branch.
3. In the repository, open **Settings → Pages**.
4. Under **Build and deployment**, set **Source** to **Deploy from a branch**.
5. Choose branch **main** and folder **/ (root)**. Save.
6. Leave GitHub Actions off. Do not add a build command.
7. The file `.nojekyll` is already here so GitHub does not run Jekyll.
8. After a minute or two the site is [https://adamwright721.github.io/pagelink/](https://adamwright721.github.io/pagelink/).
9. The example page is [https://adamwright721.github.io/pagelink/example](https://adamwright721.github.io/pagelink/example). The A&W Softwash card is [https://adamwright721.github.io/pagelink/aw-softwash/](https://adamwright721.github.io/pagelink/aw-softwash/).

`index.html` and `404.html` both contain `var REPO_NAME = "pagelink"`. If you name the repository something else, change that quoted name in **both** files to the new repository name, then push again.

If the repository is named `adamwright721.github.io` (a user site at the domain root), set `var REPO_NAME = ""` in both files. The site is then [https://adamwright721.github.io/](https://adamwright721.github.io/).

A volunteer's page does not need a new commit. Their link looks like `https://adamwright721.github.io/pagelink/p/SHEET_ID` and reads the sheet in the browser.

To attach a short address such as `grace-ocala`, add an entry to `data/config.json` and push:

```json
{
  "slug": "grace-ocala",
  "example": false,
  "links": "https://docs.google.com/spreadsheets/d/SHEET_ID/gviz/tq?tqx=out:csv&sheet=Links",
  "settings": "https://docs.google.com/spreadsheets/d/SHEET_ID/gviz/tq?tqx=out:csv&sheet=Settings"
}
```

The short address is then `https://adamwright721.github.io/pagelink/grace-ocala`. Volunteers can skip this. The `/p/SHEET_ID` link already works.

## Preview on your computer

Install Node.js 22 or newer, then from this folder:

```bash
node server.mjs
```

Open [http://127.0.0.1:8731](http://127.0.0.1:8731). No `npm install` is required to preview.

## Tests

```bash
npm install
npm test
```

`npm test` runs the acceptance checks (dates, pinning, bad links, the sharing error, the planner warning, the QR code, the templates) and a headless Chrome check at 360px wide: no horizontal scrolling, buttons at least 44px tall, and no cookies on the example page.

To rebuild the Excel templates after changing planner text:

```bash
npm run build:template
```

## What this test does not do

- It does not post to or read from Facebook, Instagram, or any Meta API.
- It does not count visitors, set tracking cookies, or load analytics.
- It does not take payments or send the draft recruiting messages.
- It does not offer custom domains, accounts, or themes beyond pine, navy, and ember.
- The 24-hour fallback lives in that visitor's browser, not on a shared server.
- Short addresses in `data/config.json` are the only pretty links. The setup form can suggest `name-2` when a short address is taken, and it always returns the working `/p/SHEET_ID` link immediately.

Licenses for the QR library and the test tools are in `DEPENDENCIES.md`. The product spec is `SPEC.md`.
