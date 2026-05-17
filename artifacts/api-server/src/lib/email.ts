import nodemailer from "nodemailer";
import { logger } from "./logger";

const GMAIL_USER = process.env["GMAIL_USER"]?.trim();
const GMAIL_PASS = process.env["GMAIL_APP_PASSWORD"]?.trim();

let transporter: nodemailer.Transporter | null = null;

if (GMAIL_USER && GMAIL_PASS) {
  transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: GMAIL_USER, pass: GMAIL_PASS },
  });
} else {
  logger.warn("GMAIL_USER or GMAIL_APP_PASSWORD not set — email sending disabled");
}

async function sendMail(to: string, subject: string, html: string): Promise<boolean> {
  if (!transporter || !GMAIL_USER) {
    logger.warn({ to }, "Email sending skipped — no transporter");
    return false;
  }
  try {
    await transporter.sendMail({ from: `"Sohbetix" <${GMAIL_USER}>`, to, subject, html });
    return true;
  } catch (err) {
    logger.error({ err, to }, "Failed to send email");
    return false;
  }
}

export async function sendEmailChangeActivation(
  toEmail: string,
  activationUrl: string,
  lang = "tr"
): Promise<boolean> {
  const subject =
    lang === "tr" ? "Sohbetix — E-posta Değiştirme Aktivasyonu" : "Sohbetix — Email Change Activation";
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:32px 20px;color:#222">
      <h2 style="color:#1a73e8">Sohbetix</h2>
      <hr style="border:none;border-top:2px solid #1a73e8;margin-bottom:24px"/>
      <p style="font-size:16px;line-height:1.6">
        ${lang === "tr" ? "E-posta adresinizi değiştirmek için aşağıdaki butona tıklayın:" : "Click the button below to confirm your email change:"}
      </p>
      <a href="${activationUrl}" style="display:inline-block;background:#1a73e8;color:white;padding:14px 28px;border-radius:6px;text-decoration:none;font-size:15px;font-weight:600;margin:16px 0">
        ${lang === "tr" ? "E-postayı Onayla" : "Confirm Email"}
      </a>
      <p style="font-size:13px;color:#888;margin-top:24px">
        ${lang === "tr" ? "Bu link 24 saat geçerlidir." : "This link is valid for 24 hours."}
      </p>
      <hr style="border:none;border-top:1px solid #eee;margin-top:32px"/>
      <p style="font-size:12px;color:#aaa">© 2026 Sohbetix</p>
    </div>`;
  return sendMail(toEmail, subject, html);
}

export async function sendDeletionEmail(
  toEmail: string,
  nick: string,
  recoveryUrl: string
): Promise<boolean> {
  const subject = "Sohbetix — Hesabınız Silindi";
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:32px 20px;color:#222">
      <h2 style="color:#c62828">Sohbetix</h2>
      <hr style="border:none;border-top:2px solid #c62828;margin-bottom:24px"/>
      <p style="font-size:16px;line-height:1.6">
        Merhaba, <strong>${nick}</strong> nikiyle kayıtlı hesabınız silindi.
      </p>
      <p style="font-size:15px;line-height:1.6;color:#555">
        Nikınızı geri almak ister misiniz? Aşağıdaki butona tıklayarak hesabınızı geri yükleyebilirsiniz.
      </p>
      <a href="${recoveryUrl}" style="display:inline-block;background:#2e7d32;color:white;padding:14px 28px;border-radius:6px;text-decoration:none;font-size:15px;font-weight:600;margin:16px 0">
        Hesabımı Geri Al
      </a>
      <p style="font-size:13px;color:#888;margin-top:24px">
        Bu linke tıklamadıysanız hesabınız kalıcı olarak silinecek ve nikınız kimse tarafından kullanılamayacak.
      </p>
      <hr style="border:none;border-top:1px solid #eee;margin-top:32px"/>
      <p style="font-size:12px;color:#aaa">© 2026 Sohbetix</p>
    </div>`;
  return sendMail(toEmail, subject, html);
}

export async function sendRestoredEmail(toEmail: string, nick: string): Promise<boolean> {
  const subject = "Sohbetix — Hesabınız Geri Alındı!";
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:520px;margin:0 auto;padding:32px 20px;color:#222">
      <h2 style="color:#2e7d32">Sohbetix</h2>
      <hr style="border:none;border-top:2px solid #2e7d32;margin-bottom:24px"/>
      <p style="font-size:16px;line-height:1.6">
        Merhaba <strong>${nick}</strong>! 🎉
      </p>
      <p style="font-size:15px;line-height:1.6;color:#555">
        Chatte nik kaydınız başarı ile geri alındı! Artık aynı nikle chat'e girebilirsiniz.
      </p>
      <a href="https://sohbetix.replit.app" style="display:inline-block;background:#1a73e8;color:white;padding:14px 28px;border-radius:6px;text-decoration:none;font-size:15px;font-weight:600;margin:16px 0">
        Sohbetix'e Git
      </a>
      <hr style="border:none;border-top:1px solid #eee;margin-top:32px"/>
      <p style="font-size:12px;color:#aaa">© 2026 Sohbetix</p>
    </div>`;
  return sendMail(toEmail, subject, html);
}
