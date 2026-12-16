// Monthly cabin-fund check-in email. Runs from .github/workflows/monthly-email.yml.
// Reads the shared tally from Firestore (public REST, gated by the fund code) and
// emails a combined-total summary. Never includes who added what.
import nodemailer from "nodemailer";
import { readFileSync } from "node:fs";

const cfg = readFileSync(new URL("../config.js", import.meta.url), "utf8");
const pick = (k) => (cfg.match(new RegExp(k + '\\s*[:=]\\s*"([^"]+)"')) || [])[1];
const PROJECT = pick("projectId"), KEY = pick("FUND_KEY"), API = pick("apiKey");
const SITE = process.env.SITE_URL || "https://40.commsalt.com";
const { SMTP_USER, SMTP_PASS, EMAIL_TO } = process.env;
const DRY = process.argv.includes("--dry");

const base = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents/funds/${KEY}`;
const val = (f) => f == null ? undefined : f.integerValue != null ? +f.integerValue : f.doubleValue ?? f.stringValue ?? (f.arrayValue ? (f.arrayValue.values || []).map(val) : undefined);

async function getJSON(url) {
  const r = await fetch(url + (url.includes("?") ? "&" : "?") + "key=" + API);
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json();
}

async function load() {
  const deps = [];
  let token = "";
  do {
    const j = await getJSON(`${base}/deposits?pageSize=300${token ? "&pageToken=" + token : ""}`);
    for (const d of j?.documents || []) {
      const f = d.fields || {};
      deps.push({ amount: val(f.amount) || 0, date: val(f.date) || "" });
    }
    token = j?.nextPageToken || "";
  } while (token);
  const s = await getJSON(`${base}/meta/settings`);
  const f = s?.fields || {};
  return { deps, goal: val(f.goal) || 0, bookby: val(f.bookby) || "2027-08-01" };
}

const money = (n) => "$" + Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function build({ deps, goal, bookby }, IMG = "cid:cabin@fund") {
  // Dates in America/Chicago
  const now = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Chicago" }));
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const prevKey = `${prev.getFullYear()}-${String(prev.getMonth() + 1).padStart(2, "0")}`;
  const prevName = prev.toLocaleDateString("en-US", { month: "long" });
  const total = deps.reduce((a, d) => a + d.amount, 0);
  const lastMonth = deps.filter((d) => d.date.slice(0, 7) === prevKey).reduce((a, d) => a + d.amount, 0);
  const [by, bm, bd] = bookby.split("-").map(Number);
  const book = new Date(by, bm - 1, bd);
  const months = Math.max(0, (book.getFullYear() - now.getFullYear()) * 12 + book.getMonth() - now.getMonth());
  const pct = goal ? Math.min(100, Math.round((total / goal) * 100)) : 0;
  const left = goal ? Math.max(0, goal - total) : 0;
  const pace = goal && total < goal ? Math.ceil(left / Math.max(1, months)) : 0;
  const bookStr = book.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  const subject = goal
    ? `Cabin fund check-in: ${money(total)} saved, ${pct}% of the way`
    : `Cabin fund check-in: ${money(total)} saved so far`;

  const stat = (big, small) => `<td width="50%" valign="top" style="padding:6px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff;border:1px solid #e3e0d4;border-radius:14px">
    <tr><td style="padding:16px 18px;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif">
      <div style="font-family:Outfit,Segoe UI,Helvetica,Arial,sans-serif;font-size:24px;font-weight:700;color:#17241b;line-height:1.2">${esc(big)}</div>
      <div style="font-size:14px;color:#5b6a5f;margin-top:4px">${esc(small)}</div>
    </td></tr></table></td>`;

  const bar = goal
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-radius:99px;background:#4a6578;margin-top:16px"><tr>
        ${pct > 0 ? `<td width="${pct}%" style="background:#f5b83d;height:14px;border-radius:99px;font-size:0;line-height:0">&nbsp;</td>` : ""}
        ${pct < 100 ? `<td style="height:14px;font-size:0;line-height:0">&nbsp;</td>` : ""}
      </tr></table>`
    : "";

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only"><title>${esc(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Outfit:wght@600;700&family=Inter:wght@400;600&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:#f7f5ef">
<div style="display:none;max-height:0;overflow:hidden">${esc(goal ? `${pct}% of the way to Mom & Dad's cabin trip.` : `Monthly check-in on Mom & Dad's cabin trip.`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f5ef"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;border-radius:18px;overflow:hidden;background:#ffffff">
  <tr><td bgcolor="#20344a" style="background:#20344a;background-image:linear-gradient(#20344a,#3b5b6e);padding:30px 28px 22px;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif;color:#ffffff">
    <div style="font-family:Outfit,Segoe UI,Helvetica,Arial,sans-serif;font-size:28px;font-weight:700;line-height:1.1">Mom &amp; Dad's 40th cabin fund</div>
    <div style="font-size:15px;color:#d7e3dc;margin-top:6px">Your monthly check-in. No pressure, just where things stand.</div>
    <div style="font-family:Outfit,Segoe UI,Helvetica,Arial,sans-serif;font-size:52px;font-weight:700;line-height:1;margin-top:22px">${money(total)}</div>
    <div style="font-size:15px;color:#d7e3dc;margin-top:6px">${goal ? `${pct}% of the ${money(goal)} goal` : `set aside so far, all together`}</div>
    ${bar}
  </td></tr>
  <tr><td style="font-size:0;line-height:0;background:#3b5b6e"><img src="${IMG}" width="600" height="260" alt="A warm-lit cabin in the woods" style="display:block;width:100%;max-width:600px;height:auto;border:0"></td></tr>
  <tr><td style="background:#f7f5ef;padding:18px 16px 6px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
      <tr>${stat(goal ? (left ? money(left) : "Done") : "No goal yet", goal ? (left ? "left to goal" : "goal reached") : "set one on the site")}
          ${stat(pace ? money(pace) : "—", pace ? "a month, all together, gets us there" : "monthly pace")}</tr>
      <tr>${stat(months >= 2 ? `${months} months` : months === 1 ? "1 month" : "Booking time", `until booking (${bookStr})`)}
          ${stat(money(lastMonth), `added in ${prevName}`)}</tr>
    </table>
  </td></tr>
  <tr><td align="center" style="background:#f7f5ef;padding:14px 28px 30px;font-family:Inter,Segoe UI,Helvetica,Arial,sans-serif">
    <a href="${SITE}" style="display:inline-block;background:#2f6a48;color:#ffffff;text-decoration:none;font-weight:600;font-size:16px;padding:14px 26px;border-radius:10px">Add what you've set aside</a>
    <div style="font-size:13px;color:#5b6a5f;margin-top:18px;line-height:1.5">No money moves through the site. It's just a shared tally of what each of us has set aside on our own.<br>${esc(SITE.replace(/^https?:\/\//, ""))}</div>
  </td></tr>
</table></td></tr></table></body></html>`;

  const text = `Mom & Dad's 40th cabin fund: monthly check-in

${money(total)} set aside so far${goal ? ` (${pct}% of the ${money(goal)} goal)` : ""}.
${goal ? (left ? `${money(left)} left to goal. About ${money(pace)} a month, all together, gets us there.\n` : "Goal reached!\n") : ""}Added in ${prevName}: ${money(lastMonth)}
Booking by ${bookStr}.

Add what you've set aside: ${SITE}
No pressure, just where things stand.`;
  return { subject, html, text };
}

const data = await load();
const mail = build(data, DRY ? "email-cabin.png" : undefined);
if (DRY) {
  const { writeFileSync } = await import("node:fs");
  writeFileSync("email-preview.html", mail.html);
  console.log(mail.subject + "\n\n" + mail.text);
} else {
  if (!SMTP_USER || !SMTP_PASS || !EMAIL_TO) throw new Error("Missing SMTP_USER, SMTP_PASS or EMAIL_TO secret");
  const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user: SMTP_USER, pass: SMTP_PASS } });
  const to = process.env.TEST_ONLY ? [SMTP_USER] : EMAIL_TO.split(",").map((s) => s.trim()).filter(Boolean);
  await t.sendMail({ from: `"Cabin fund" <${SMTP_USER}>`, to, subject: (process.env.TEST_ONLY ? "[Test] " : "") + mail.subject, html: mail.html, text: mail.text,
    attachments: [{ filename: "cabin.png", path: new URL("../email-cabin.png", import.meta.url).pathname, cid: "cabin@fund", contentDisposition: "inline" }] });
  console.log(`Sent "${mail.subject}" to ${to.length} recipients`);
}
