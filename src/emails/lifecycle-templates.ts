/**
 * Lifecycle (plan / credit / history) account notices.
 * Server-only usage. Short, friendly, no scary wording.
 * Placeholders come from lifecycle_email_queue.payload + profiles.display_name.
 */
import type { EmailResult } from "./templates";

const O = "#FF5A1F";
const R = "#FF3B1F";
const PRICING = "https://motio2edit.com/pricing";
const SUPPORT = "mailto:support@motio2edit.com";

function logo(): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:${R};background-image:linear-gradient(135deg,#FF2D1A,#FF8A1F);width:44px;height:44px;border-radius:12px;text-align:center;color:#fff;font-size:24px;line-height:44px">✦</td><td style="padding-left:10px;font:800 24px Arial,sans-serif;color:#17171c">Motio<span style="color:${O}">2</span>edit</td></tr></table>`;
}

function btn(t: string, u: string): string {
  return `<a href="${u}" style="display:inline-block;background:${O};background-image:linear-gradient(90deg,${R},#FF8A1F);color:#fff;text-decoration:none;font:700 16px Arial,sans-serif;padding:14px 32px;border-radius:12px">${t}</a>`;
}

function h1(t: string): string {
  return `<h1 style="margin:0 0 12px;font:800 26px Arial,sans-serif;color:#17171c">${t}</h1>`;
}

function p(t: string): string {
  return `<p style="margin:0 0 16px;font:15px/1.6 Arial,sans-serif;color:#4a4a55">${t}</p>`;
}

function note(t: string): string {
  return `<p style="margin:16px 0 0;padding:12px 14px;background:#f6f3f1;border-radius:10px;font:13px/1.5 Arial,sans-serif;color:#6b6b76">${t}</p>`;
}

function wrap(preheader: string, body: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head><body style="margin:0;background:#efeae6"><div style="display:none;max-height:0;overflow:hidden">${preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#efeae6"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fff;border-radius:20px;overflow:hidden">
<tr><td style="height:6px;background:${R};background-image:linear-gradient(90deg,#FF2D1A,#FF8A1F)"></td></tr>
<tr><td style="padding:28px 32px 8px">${logo()}</td></tr>
<tr><td style="padding:16px 32px 32px">${body}</td></tr>
<tr><td style="padding:20px 32px;background:#17171c;text-align:center;font:12px/1.6 Arial,sans-serif;color:#9a9aa6">This is an account notice. <a href="${SUPPORT}" style="color:#FF8A1F">support@motio2edit.com</a><br>© Motio2edit · powered by Motion2AI</td></tr>
</table></td></tr></table></body></html>`;
}

export type LifecycleKind =
  | "plan_expiring_3d"
  | "plan_expiring_30d"
  | "plan_expiring_7d"
  | "plan_expired"
  | "history_deletion_3d"
  | "history_deleted"
  | "credits_expiring_30d"
  | "credits_expired";

export type LifecyclePayload = {
  date?: string;
  expires_on?: string;
  expired_on?: string;
  delete_on?: string;
  credits?: string | number;
  n?: string | number;
  interval?: string;
  [key: string]: unknown;
};

function nameOf(displayName: string | null | undefined): string {
  const n = (displayName || "").trim();
  if (!n) return "there";
  return n.split(/\s+/)[0] || "there";
}

function str(v: unknown, fallback = ""): string {
  if (v === null || v === undefined) return fallback;
  return String(v);
}

/** Build subject + html for a lifecycle kind. Returns null if kind unknown. */
export function buildLifecycleEmail(
  kind: string,
  displayName: string | null | undefined,
  payload: LifecyclePayload = {},
): EmailResult | null {
  const name = nameOf(displayName);
  const date = str(payload.date || payload.expires_on || payload.expired_on);
  const deleteOn = str(payload.delete_on);
  const credits = str(payload.credits ?? payload.n, "0");
  const expiresOn = str(payload.expires_on || payload.date);

  switch (kind as LifecycleKind) {
    case "plan_expiring_3d": {
      const body =
        h1("Your plan ends in 3 days") +
        p(`Hi ${name}, your Motio2edit plan ends on <b>${date}</b>. Renew to keep your history and uploads.`) +
        `<p style="margin:20px 0;text-align:center">${btn("Renew", PRICING)}</p>` +
        note(`Questions? <a href="${SUPPORT}" style="color:${O}">support@motio2edit.com</a>`);
      return {
        subject: "Your plan ends in 3 days",
        html: wrap("Your Motio2edit plan ends soon", body),
      };
    }
    case "plan_expiring_30d": {
      const body =
        h1("Your yearly plan ends in 30 days") +
        p(`Hi ${name}, your yearly plan ends on <b>${date}</b>. Renew any time to continue without a break.`) +
        `<p style="margin:20px 0;text-align:center">${btn("Renew", PRICING)}</p>` +
        note(`Questions? <a href="${SUPPORT}" style="color:${O}">support@motio2edit.com</a>`);
      return {
        subject: "Your yearly plan ends in 30 days",
        html: wrap("Yearly plan reminder", body),
      };
    }
    case "plan_expiring_7d": {
      const body =
        h1("Your yearly plan ends in 7 days") +
        p(`Hi ${name}, one week left. Your yearly plan ends on <b>${date}</b>. Renew to keep your history and uploads.`) +
        `<p style="margin:20px 0;text-align:center">${btn("Renew", PRICING)}</p>` +
        note(`Questions? <a href="${SUPPORT}" style="color:${O}">support@motio2edit.com</a>`);
      return {
        subject: "Your yearly plan ends in 7 days",
        html: wrap("One week left on your yearly plan", body),
      };
    }
    case "plan_expired": {
      const body =
        h1("Your plan has ended") +
        p(`Hi ${name}, your plan ended on <b>${date}</b>. Your history stays available until <b>${deleteOn}</b>. Renew to keep it, or download what you need.`) +
        `<p style="margin:20px 0;text-align:center">${btn("Renew", PRICING)}</p>` +
        note(`Questions? <a href="${SUPPORT}" style="color:${O}">support@motio2edit.com</a>`);
      return {
        subject: "Your plan has ended",
        html: wrap("Your Motio2edit plan has ended", body),
      };
    }
    case "history_deletion_3d": {
      const body =
        h1("3 days left to keep your history") +
        p(`Hi ${name}, your history will be removed on <b>${deleteOn}</b>. Renew or download your creations before then.`) +
        `<p style="margin:20px 0;text-align:center">${btn("Renew", PRICING)}</p>` +
        note(`Questions? <a href="${SUPPORT}" style="color:${O}">support@motio2edit.com</a>`);
      return {
        subject: "3 days left to keep your history",
        html: wrap("History removal reminder", body),
      };
    }
    case "history_deleted": {
      const body =
        h1("Your history was removed") +
        p(`Hi ${name}, as explained earlier, your history was removed after your plan ended. Your account is safe. You can create again any time.`) +
        `<p style="margin:20px 0;text-align:center">${btn("Open Motio2edit", "https://motio2edit.com")}</p>` +
        note(`Questions? <a href="${SUPPORT}" style="color:${O}">support@motio2edit.com</a>`);
      return {
        subject: "Your history was removed",
        html: wrap("History removed — account is safe", body),
      };
    }
    case "credits_expiring_30d": {
      const body =
        h1("Your credits expire in 30 days") +
        p(`Hi ${name}, your <b>${credits}</b> credits expire on <b>${expiresOn}</b>. Use them or buy more to restart the 1-year validity.`) +
        `<p style="margin:20px 0;text-align:center">${btn("Buy credits", PRICING)}</p>` +
        note(`Questions? <a href="${SUPPORT}" style="color:${O}">support@motio2edit.com</a>`);
      return {
        subject: "Your credits expire in 30 days",
        html: wrap("Credits expiring soon", body),
      };
    }
    case "credits_expired": {
      const body =
        h1("Your credits have expired") +
        p(`Hi ${name}, your <b>${credits}</b> credits reached their 1-year limit and expired. You can buy new credits any time.`) +
        `<p style="margin:20px 0;text-align:center">${btn("Buy credits", PRICING)}</p>` +
        note(`Questions? <a href="${SUPPORT}" style="color:${O}">support@motio2edit.com</a>`);
      return {
        subject: "Your credits have expired",
        html: wrap("Credits expired", body),
      };
    }
    default:
      return null;
  }
}
