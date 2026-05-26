import nodemailer from "nodemailer";

function getTransporter() {
  if (!process.env.SMTP_HOST) return null;
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === "true",
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

const FROM = process.env.EMAIL_FROM || process.env.SMTP_FROM || "RetailPulsePOS <noreply@retailpulsepos.com>";
const APP_URL = `https://${process.env.EMAIL_DOMAIN || "retailpulsepos.com"}`;
const EMAIL_DOMAIN = process.env.EMAIL_DOMAIN || "retailpulsepos.com";

function baseTemplate(content: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>RetailPulsePOS</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f4f5f7;margin:0;padding:0}.wrap{max-width:560px;margin:40px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.08)}.header{background:linear-gradient(135deg,#312e81,#4338ca);padding:32px 40px;text-align:center}.header h1{color:#fff;margin:0;font-size:22px;font-weight:700;letter-spacing:-.3px}.header p{color:#c7d2fe;margin:6px 0 0;font-size:14px}.body{padding:32px 40px}.body h2{font-size:20px;font-weight:700;color:#111827;margin:0 0 8px}.body p{color:#4b5563;font-size:15px;line-height:1.6;margin:0 0 16px}.cred{background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:16px 20px;margin:20px 0}.cred-row{display:flex;justify-content:space-between;padding:6px 0;font-size:14px;border-bottom:1px solid #f3f4f6}.cred-row:last-child{border-bottom:none}.cred-label{color:#6b7280}.cred-val{font-weight:600;color:#111827;font-family:monospace}.btn{display:inline-block;background:#4338ca;color:#fff;text-decoration:none;padding:12px 28px;border-radius:8px;font-size:15px;font-weight:600;margin:8px 0}.footer{background:#f9fafb;border-top:1px solid #e5e7eb;padding:20px 40px;text-align:center;font-size:12px;color:#9ca3af}</style>
</head>
<body><div class="wrap">${content}<div class="footer">RetailPulsePOS · POS &amp; Inventory for Nigerian Retailers · <a href="${APP_URL}" style="color:#6b7280">${EMAIL_DOMAIN}</a></div></div></body>
</html>`;
}

export async function sendWelcomeEmail({
  name, email, storeName, password,
}: { name: string; email: string; storeName: string; password: string }) {
  const t = getTransporter();
  if (!t) return;
  try {
    await t.sendMail({
      from: FROM,
      to: email,
      subject: `Welcome to RetailPulse — Your free trial has started! 🎉`,
      html: baseTemplate(`
        <div class="header">
          <h1>🛒 RetailPulse</h1>
          <p>POS &amp; Inventory Management</p>
        </div>
        <div class="body">
          <h2>Welcome, ${name}! 🎉</h2>
          <p>Your store <strong>${storeName}</strong> is ready on RetailPulse. Your 7-day free trial has started — no credit card needed.</p>
          <p>Here are your login credentials. Keep them safe:</p>
          <div class="cred">
            <div class="cred-row"><span class="cred-label">Email</span><span class="cred-val">${email}</span></div>
            <div class="cred-row"><span class="cred-label">Password</span><span class="cred-val">${password}</span></div>
          </div>
          <a href="${APP_URL}" class="btn">Open RetailPulse</a>
          <p style="margin-top:20px;font-size:13px;color:#6b7280">You can change your password after logging in. If you didn't create this account, please ignore this email.</p>
        </div>
      `),
    });
  } catch (err) {
    console.error("Failed to send welcome email:", err);
  }
}

export async function sendPasswordResetEmail({
  name, email, resetLink,
}: { name: string; email: string; resetLink: string }) {
  const t = getTransporter();
  if (!t) return false;
  try {
    await t.sendMail({
      from: FROM,
      to: email,
      subject: `Reset your RetailPulse password`,
      html: baseTemplate(`
        <div class="header">
          <h1>🔐 RetailPulse</h1>
          <p>Password Reset Request</p>
        </div>
        <div class="body">
          <h2>Hi ${name},</h2>
          <p>We received a request to reset the password for your RetailPulse account. Click the button below to choose a new password:</p>
          <a href="${resetLink}" class="btn">Reset My Password</a>
          <p style="margin-top:20px;font-size:13px;color:#6b7280">This link expires in <strong>1 hour</strong>. If you didn't request a password reset, you can safely ignore this email — your password won't change.</p>
          <div class="cred" style="margin-top:16px">
            <div class="cred-row"><span class="cred-label">Account</span><span class="cred-val">${email}</span></div>
          </div>
        </div>
      `),
    });
    return true;
  } catch (err) {
    console.error("Failed to send password reset email:", err);
    return false;
  }
}

export async function sendWaitlistConfirmationEmail({
  name, email,
}: { name: string; email: string }) {
  const t = getTransporter();
  if (!t) return;
  try {
    await t.sendMail({
      from: FROM,
      to: email,
      subject: `You're on the RetailPulse E-Commerce Waitlist! 🎉`,
      html: baseTemplate(`
        <div class="header" style="background:linear-gradient(to bottom right,#0a3d62,#3c6382)">
          <h1>🛒 RetailPulse E-Commerce</h1>
          <p>Coming Soon — You're In!</p>
        </div>
        <div class="body">
          <h2 style="color:#f6b93b">Thank You for Joining, ${name}!</h2>
          <p>Your details have been saved successfully. You're now on the <strong>RetailPulse E-Commerce Waitlist</strong>.</p>
          <p>We'll notify you by email once the platform launches. Early members get <strong>reduced platform fees for life</strong>.</p>
          <div class="cred" style="background:#f0f7ff;border-color:#c7d2fe">
            <div class="cred-row"><span class="cred-label">Your spot</span><span class="cred-val">Confirmed ✓</span></div>
            <div class="cred-row"><span class="cred-label">Revenue share</span><span class="cred-val">70% to you, always</span></div>
            <div class="cred-row"><span class="cred-label">Setup fee</span><span class="cred-val">₦0</span></div>
          </div>
          <p style="margin-top:16px">In the meantime, manage your in-store operations with RetailPulse POS — your inventory will sync automatically when E-Commerce launches.</p>
          <a href="${APP_URL}/signup" class="btn" style="background:#f6b93b;color:#0a3d62">Start Your Free POS Trial →</a>
          <p style="margin-top:20px;font-size:13px;color:#6b7280">Together, we're empowering retailers and communities online.</p>
        </div>
      `),
    });
  } catch (err) {
    console.error("Failed to send waitlist confirmation email:", err);
  }
}

export async function sendEmailVerificationCode({
  name, email, code,
}: { name: string; email: string; code: string }) {
  const t = getTransporter();
  if (!t) return;
  try {
    await t.sendMail({
      from: FROM,
      to: email,
      subject: `${code} — Your RetailPulse verification code`,
      html: baseTemplate(`
        <div class="header">
          <h1>🛒 RetailPulse</h1>
          <p>Email Verification</p>
        </div>
        <div class="body">
          <h2>Hi ${name},</h2>
          <p>Enter this code to verify your email address and complete your RetailPulse signup:</p>
          <div class="cred" style="text-align:center;padding:24px">
            <span style="font-size:36px;font-weight:800;letter-spacing:8px;color:#312e81;font-family:monospace">${code}</span>
          </div>
          <p style="font-size:13px;color:#6b7280">This code expires in <strong>10 minutes</strong>. If you didn't request this, you can safely ignore this email.</p>
        </div>
      `),
    });
  } catch (err) {
    console.error("Failed to send verification email:", err);
  }
}

export async function sendStaffInviteEmail({
  name, email, storeName, inviterName, tempPassword,
}: { name: string; email: string; storeName: string; inviterName: string; tempPassword: string }) {
  const t = getTransporter();
  if (!t) return;
  try {
    await t.sendMail({
      from: FROM,
      to: email,
      subject: `You've been invited to ${storeName} on RetailPulse`,
      html: baseTemplate(`
        <div class="header">
          <h1>🛒 RetailPulse</h1>
          <p>You've been invited!</p>
        </div>
        <div class="body">
          <h2>Hi ${name}! 👋</h2>
          <p><strong>${inviterName}</strong> has invited you to join <strong>${storeName}</strong> on RetailPulse as a staff member.</p>
          <p>Use these credentials to log in. You can change your password after your first login:</p>
          <div class="cred">
            <div class="cred-row"><span class="cred-label">Email</span><span class="cred-val">${email}</span></div>
            <div class="cred-row"><span class="cred-label">Temporary Password</span><span class="cred-val">${tempPassword}</span></div>
          </div>
          <a href="${APP_URL}/login" class="btn">Log In Now</a>
          <p style="margin-top:20px;font-size:13px;color:#6b7280">Please change your password after your first login for security.</p>
        </div>
      `),
    });
  } catch (err) {
    console.error("Failed to send invite email:", err);
  }
}
