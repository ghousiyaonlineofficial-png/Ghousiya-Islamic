import * as nodemailer from "nodemailer";

export interface EmailSendResult {
  sent: boolean;
  reason?: string;
}

export async function sendMailViaSmtp(params: {
  to: string;
  subject: string;
  text: string;
  html: string;
}): Promise<EmailSendResult> {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || "587");
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM?.trim() || user || "";
  const secure = process.env.SMTP_SECURE === "true" || port === 465;

  if (!host || !user || !pass || !from) {
    return {
      sent: false,
      reason: "SMTP environment variables are not configured on the backend.",
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });
    await transporter.sendMail({
      from,
      to: params.to,
      subject: params.subject,
      text: params.text,
      html: params.html,
    });
    return { sent: true };
  } catch (err: unknown) {
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "SMTP delivery failed.",
    };
  }
}
