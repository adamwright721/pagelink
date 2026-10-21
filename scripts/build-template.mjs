import { fileURLToPath } from "node:url";
import ExcelJS from "exceljs";
import { CAPTION_BIO, CAPTION_BOOK, PAGE_URL_MISSING } from "../js/messages.js";

const LAST_PLANNER_ROW = 40;

function instructions(kind) {
  const subject = kind === "church"
    ? "livestream, service times, and events"
    : "booking link, this month's special, and photos";
  return [
    "PageLink setup (about 10 minutes)",
    "",
    "This is a free test page. It reads this Google Sheet. It does not post to Facebook, and it does not track visitors.",
    "There is no PageLink account. People you invite as editors can change the sheet. Everyone else can only view.",
    "",
    "1. If you uploaded an Excel file, open it and choose File, then Save as Google Sheets. Or in Drive choose Open with Google Sheets.",
    "2. Settings tab: replace the EXAMPLE values in column B. Do not rename column A.",
    "   accent must be pine, navy, or ember.",
    "   timezone should stay America/New_York unless your town uses another zone, such as America/Chicago.",
    "   phone is the Call button. text_number is the Text button. address is the Directions button.",
    `3. Links tab: one row per ${subject}.`,
    "   title is required.",
    "   url must start with https:// or http:// or tel: or sms:.",
    "   start_date and end_date use YYYY-MM-DD, or stay blank to always show the link.",
    "   A link hides the day after end_date, using the timezone in Settings.",
    "   pinned: Y keeps it at the top. Blank or N does not.",
    "   category is an optional short label.",
    "4. Share the sheet so PageLink can read it:",
    "   Share, then General access, then Anyone with the link, then Viewer, then copy the link.",
    "   Strangers still cannot edit. Invite a volunteer as Editor when they should update a link.",
    "   If sharing is blocked: File, Share, Publish to web, publish the whole document, and paste that link.",
    "   The published link contains /spreadsheets/d/e/.",
    "5. Open your PageLink site, paste the link, and press Create my page. Copy the page link and the QR code.",
    "6. Paste the page link into Settings next to page_url so the Planner can write it out.",
    "7. To change a link later, edit the Links tab. The public page updates within 10 minutes.",
    "",
    "Planner tab",
    "List posts you might make this month. has_direct_link is Y when the Facebook post itself contains a link, and N when it does not.",
    "The top counts Y rows dated this month and shows link posts used this month: X of 2.",
    "Facebook's free limit is 2 link posts a month. A third Y turns the bar red and says 3 of 2 link posts planned.",
    "PageLink never reads your Facebook Page and never posts for you. This reminder stays in the sheet.",
    "For each N row, three caption endings appear. Paste one onto a post that has no direct link, and keep the one PageLink in the bio.",
    "Try it: row 4 is N, so the captions are filled in. Rows 5 and 6 are Y. Change row 4 to Y to see the warning.",
    "",
    "Problems",
    "Bad links are skipped on the public page. Add /admin-check to the end of your page link to see why. That check does not change anything.",
    "The public page shows at most 30 current links.",
    "Rows before start_date or after end_date are hidden on purpose. They are not problems.",
    "",
    "Privacy",
    "The page sets no analytics cookies. Do not put passwords or private notes in this sheet. Anyone with the link can read it.",
  ];
}

function styleHeader(sheet) {
  const row = sheet.getRow(1);
  row.font = { bold: true };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7E1D6" } };
}

function addSettings(workbook, rows) {
  const sheet = workbook.addWorksheet("Settings", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = [
    { header: "setting", key: "setting", width: 22 },
    { header: "value", key: "value", width: 78 },
  ];
  for (const [setting, value] of rows) sheet.addRow({ setting, value });
  styleHeader(sheet);
  const accentRow = rows.findIndex(([key]) => key === "accent") + 2;
  sheet.getCell(`B${accentRow}`).dataValidation = {
    type: "list",
    allowBlank: false,
    formulae: ['"pine,navy,ember"'],
    showErrorMessage: true,
    errorTitle: "Accent",
    error: "Use pine, navy, or ember.",
  };
  sheet.getColumn(1).font = { bold: true };
  return sheet;
}

function addLinks(workbook, rows) {
  const sheet = workbook.addWorksheet("Links", { views: [{ state: "frozen", ySplit: 1 }] });
  sheet.columns = [
    { header: "title", width: 36 },
    { header: "url", width: 42 },
    { header: "start_date", width: 16 },
    { header: "end_date", width: 16 },
    { header: "pinned", width: 12 },
    { header: "category", width: 16 },
  ];
  for (const row of rows) sheet.addRow(row);
  styleHeader(sheet);
  for (let r = 2; r <= 60; r++) {
    sheet.getCell(`C${r}`).numFmt = "@";
    sheet.getCell(`D${r}`).numFmt = "@";
    sheet.getCell(`E${r}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: ['"Y,N"'],
    };
  }
  return sheet;
}

function addPlanner(workbook) {
  const sheet = workbook.addWorksheet("Planner", { views: [{ state: "frozen", ySplit: 3 }] });
  sheet.getCell("A1").value = { formula: '"link posts used this month: "&B1&" of 2"' };
  sheet.getCell("B1").value = {
    formula: `COUNTIFS($A$4:$A$${LAST_PLANNER_ROW},">="&DATE(YEAR(TODAY()),MONTH(TODAY()),1),$A$4:$A$${LAST_PLANNER_ROW},"<"&EDATE(DATE(YEAR(TODAY()),MONTH(TODAY()),1),1),$C$4:$C$${LAST_PLANNER_ROW},"Y")`,
  };
  sheet.getCell("C1").value = { formula: 'IF(B1>2,B1&" of 2 link posts planned","")' };
  sheet.getCell("A2").value = 'A red bar and the words "3 of 2 link posts planned" mean a third link post is marked Y this month. Facebook\'s free limit is 2. This reminder stays in the sheet. PageLink does not contact Facebook.';
  sheet.mergeCells("A2:F2");
  sheet.getRow(2).height = 48;
  sheet.getCell("A2").alignment = { wrapText: true, vertical: "middle" };
  sheet.getRow(1).font = { bold: true, size: 14 };
  sheet.getCell("A3").value = "date";
  sheet.getCell("B3").value = "post_idea";
  sheet.getCell("C3").value = "has_direct_link";
  sheet.getCell("D3").value = "caption_1";
  sheet.getCell("E3").value = "caption_2";
  sheet.getCell("F3").value = "caption_3";
  sheet.getRow(3).font = { bold: true };
  sheet.getRow(3).fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFE7E1D6" } };

  for (let row = 4; row <= LAST_PLANNER_ROW; row++) {
    sheet.getCell(`D${row}`).value = { formula: `IF(UPPER(TRIM(C${row}&""))="N","${CAPTION_BIO}","")` };
    sheet.getCell(`E${row}`).value = { formula: `IF(UPPER(TRIM(C${row}&""))="N","${CAPTION_BOOK}","")` };
    sheet.getCell(`F${row}`).value = {
      formula: `IF(UPPER(TRIM(C${row}&""))="N",IF(IFERROR(VLOOKUP("page_url",Settings!A:B,2,FALSE),"")="","${PAGE_URL_MISSING}",VLOOKUP("page_url",Settings!A:B,2,FALSE)),"")`,
    };
    sheet.getCell(`C${row}`).dataValidation = {
      type: "list",
      allowBlank: true,
      formulae: ['"Y,N"'],
    };
    sheet.getCell(`A${row}`).numFmt = "yyyy-mm-dd";
  }

  sheet.getCell("A4").value = { formula: "DATE(YEAR(TODAY()),MONTH(TODAY()),1)" };
  sheet.getCell("B4").value = "EXAMPLE: reminder with no direct link";
  sheet.getCell("C4").value = "N";
  sheet.getCell("A5").value = { formula: "DATE(YEAR(TODAY()),MONTH(TODAY()),8)" };
  sheet.getCell("B5").value = "EXAMPLE: a post that uses one direct link";
  sheet.getCell("C5").value = "Y";
  sheet.getCell("A6").value = { formula: "DATE(YEAR(TODAY()),MONTH(TODAY()),15)" };
  sheet.getCell("B6").value = "EXAMPLE: second direct link this month";
  sheet.getCell("C6").value = "Y";

  sheet.addConditionalFormatting({
    ref: "A1:C1",
    rules: [
      {
        type: "expression",
        formulae: ["$B$1>2"],
        style: {
          fill: { type: "pattern", pattern: "solid", bgColor: { argb: "FFF4C7C3" } },
          font: { bold: true, color: { argb: "FF7F1D1D" } },
        },
      },
    ],
  });

  sheet.getColumn(1).width = 22;
  sheet.getColumn(2).width = 52;
  sheet.getColumn(3).width = 18;
  sheet.getColumn(4).width = 42;
  sheet.getColumn(5).width = 40;
  sheet.getColumn(6).width = 62;
  return sheet;
}

function addInstructions(workbook, kind) {
  const sheet = workbook.addWorksheet("Instructions");
  instructions(kind).forEach((line, index) => {
    const cell = sheet.getCell(`A${index + 1}`);
    cell.value = line;
    cell.alignment = { wrapText: true };
  });
  sheet.getColumn(1).width = 120;
  sheet.getCell("A1").font = { bold: true, size: 16 };
}

async function build({ file, kind, settings, links }) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "PageLink";
  workbook.title = kind === "church" ? "PageLink church template" : "PageLink service template";
  workbook.views = [{ activeTab: 0 }];
  addInstructions(workbook, kind);
  addSettings(workbook, settings);
  addLinks(workbook, links);
  addPlanner(workbook);
  await workbook.xlsx.writeFile(file);
}

const churchSettings = [
  ["org_name", "EXAMPLE Community Church"],
  ["tagline", "Sample service times for a made-up church. Not a real congregation."],
  ["phone", "352-555-0148"],
  ["text_number", "352-555-0199"],
  ["logo_url", ""],
  ["accent", "pine"],
  ["timezone", "America/New_York"],
  ["address", "100 Example Ave, Ocala, FL 34470"],
  ["page_url", ""],
];

const churchLinks = [
  ["EXAMPLE Sunday livestream", "https://example.com/live", "", "", "Y", "livestream"],
  ["EXAMPLE Service times", "https://example.com/times", "", "", "N", "visit"],
  ["EXAMPLE Plan a visit", "https://example.com/visit", "", "", "N", "visit"],
  ["EXAMPLE Future event", "https://example.com/youth", "2099-06-01", "2099-06-02", "N", "event"],
  ["EXAMPLE Past picnic", "https://example.com/picnic", "2020-06-01", "2020-06-02", "N", "event"],
];

const serviceSettings = [
  ["org_name", "EXAMPLE Softwash"],
  ["tagline", "Sample booking page for a made-up one-truck business. Not a real company."],
  ["phone", "352-555-0172"],
  ["text_number", "352-555-0173"],
  ["logo_url", ""],
  ["accent", "ember"],
  ["timezone", "America/New_York"],
  ["address", "200 Example Rd, Ocala, FL 34470"],
  ["page_url", ""],
];

const serviceLinks = [
  ["EXAMPLE Book this week", "https://example.com/book", "", "", "Y", "booking"],
  ["EXAMPLE This month's special", "https://example.com/special", "", "", "N", "special"],
  ["EXAMPLE Before and after", "https://example.com/photos", "", "", "N", "photos"],
  ["EXAMPLE Future offer", "https://example.com/offer", "2099-06-01", "2099-06-02", "N", "offer"],
  ["EXAMPLE Expired coupon", "https://example.com/coupon", "2020-06-01", "2020-06-02", "N", "special"],
];

await build({
  file: fileURLToPath(new URL("../template/pagelink-church.xlsx", import.meta.url)),
  kind: "church",
  settings: churchSettings,
  links: churchLinks,
});

await build({
  file: fileURLToPath(new URL("../template/pagelink-service.xlsx", import.meta.url)),
  kind: "service",
  settings: serviceSettings,
  links: serviceLinks,
});

console.log("Wrote church and service templates");
