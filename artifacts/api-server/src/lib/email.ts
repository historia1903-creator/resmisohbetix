import nodemailer from "nodemailer";
import { logger } from "./logger";

const GMAIL_USER = process.env["GMAIL_USER"]?.trim();
const GMAIL_PASS = process.env["GMAIL_APP_PASSWORD"]?.trim();

let transporter: nodemailer.Transporter | null = null;

if (GMAIL_USER && GMAIL_PASS) {
  transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
      user: GMAIL_USER,
      pass: GMAIL_PASS,
    },
  });
} else {
  logger.warn("GMAIL_USER or GMAIL_APP_PASSWORD not set — email sending disabled");
}

export async function sendEmailChangeActivation(
  toEmail: string,
  activationUrl: string,
  lang: string = "tr"
): Promise<boolean> {
  if (!transporter || !GMAIL_USER) {
    logger.warn({ toEmail }, "Email sending skipped — no transporter");
    return false;
  }
  const subject =
    lang === "tr"
      ? "Sohbetix — E-posta Değiştirme Aktivasyonu"
      : "Sohbetix — Email Change Activation";

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:32px 20px;color:#222">
      <h2 style="color:#1a73e8;margin-bottom:8px">Sohbetix</h2>
      <hr style="border:none;border-top:2px solid #1a73e8;margin-bottom:24px"/>
      <p style="font-size:16px;line-height:1.6">
        ${lang === "tr"
          ? "E-posta adresinizi değiştirmek için aşağıdaki butona tıklayın:"
          : "Click the button below to confirm your email address change:"}
      </p>
      <a href="${activationUrl}"
         style="display:inline-block;background:#1a73e8;color:white;padding:14px 28px;border-radius:6px;text-decoration:none;font-size:15px;font-weight:600;margin:16px 0">
        ${lang === "tr" ? "E-postayı Onayla" : "Confirm Email"}
      </a>
      <p style="font-size:13px;color:#888;margin-top:24px">
        ${lang === "tr"
          ? "Bu link 24 saat geçerlidir. Eğer bu talebi siz yapmadıysanız bu e-postayı yoksayın."
          : "This link is valid for 24 hours. If you did not request this, please ignore this email."}
      </p>
      <hr style="border:none;border-top:1px solid #eee;margin-top:32px"/>
      <p style="font-size:12px;color:#aaa">© 2026 Sohbetix</p>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: `"Sohbetix" <${GMAIL_USER}>`,
      to: toEmail,
      subject,
      html,
    });
    return true;
  } catch (err) {
    logger.error({ err, toEmail }, "Failed to send activation email");
    return false;
  }
}
