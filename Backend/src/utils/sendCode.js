import nodemailer from 'nodemailer';
import { CODE_TTL_MINUTES } from '../models/VerificationCode.js';

const PURPOSE_TEXT = {
  reset_password: 'reset your MoneyMate password',
  change_password: 'change your MoneyMate password',
};

export const emailConfigured = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
export const smsConfigured = () =>
  Boolean(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_FROM_NUMBER);

let transporter;
function getTransporter() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

function emailHtml(name, code, purposeText) {
  return `
  <div style="font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:auto;padding:32px;border-radius:16px;background:#f6f8fe">
    <h2 style="margin:0 0 4px;color:#0a1a3f">Money<span style="color:#ef233c">Mate</span></h2>
    <p style="color:#4a5573">Hi ${name},</p>
    <p style="color:#4a5573">Use this code to ${purposeText}:</p>
    <p style="font-size:34px;letter-spacing:10px;font-weight:700;color:#1f56d8;margin:24px 0">${code}</p>
    <p style="color:#8a93ad;font-size:13px">It expires in ${CODE_TTL_MINUTES} minutes. If you didn't ask for this, you can ignore this email — your password stays the same.</p>
  </div>`;
}

async function sendSms(to, body) {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ To: to, From: process.env.TWILIO_FROM_NUMBER, Body: body }),
  });
  if (!res.ok) throw new Error(`Twilio error ${res.status}: ${await res.text()}`);
}

/**
 * Sends a verification code by email or SMS.
 * If the provider isn't configured and we're in development, the code is printed to the
 * server console and returned as `devCode` so the flow can still be tested locally.
 */
export async function sendVerificationCode(user, channel, code, purpose) {
  const purposeText = PURPOSE_TEXT[purpose];
  const configured = channel === 'email' ? emailConfigured() : smsConfigured();

  if (!configured) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(`${channel === 'email' ? 'Email' : 'SMS'} delivery is not configured on the server.`);
    }
    console.log(`\n📨 [DEV] ${channel.toUpperCase()} code for ${user.email}: ${code}  (to ${purposeText})\n`);
    return { devCode: code };
  }

  if (channel === 'email') {
    await getTransporter().sendMail({
      from: process.env.MAIL_FROM || process.env.SMTP_USER,
      to: user.email,
      subject: `Your MoneyMate code: ${code}`,
      text: `Your MoneyMate code is ${code}. Use it to ${purposeText}. It expires in ${CODE_TTL_MINUTES} minutes.`,
      html: emailHtml(user.firstName, code, purposeText),
    });
  } else {
    await sendSms(user.phone, `MoneyMate code: ${code}. Use it to ${purposeText}. Expires in ${CODE_TTL_MINUTES} min.`);
  }
  return {};
}

/** Masks an email / phone so we can say where the code went without revealing it fully. */
export function maskDestination(user, channel) {
  if (channel === 'sms') return `${user.phone.slice(0, 4)}••••${user.phone.slice(-3)}`;
  const [name, domain] = user.email.split('@');
  return `${name.slice(0, 2)}${'•'.repeat(Math.max(1, name.length - 2))}@${domain}`;
}

/** Sends a short plain-text email. Does nothing (beyond a dev log) when email isn't configured. */
export async function sendPlainEmail(to, subject, text) {
  if (!emailConfigured()) {
    if (process.env.NODE_ENV !== 'production') console.log(`\n✉️  [DEV] email to ${to}: ${subject}\n`);
    return false;
  }
  await getTransporter().sendMail({ from: process.env.MAIL_FROM || process.env.SMTP_USER, to, subject, text });
  return true;
}
