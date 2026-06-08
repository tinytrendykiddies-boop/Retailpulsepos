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
          <p>Your store <strong>${storeName}</strong> is ready on RetailPulse. Your 10-day free trial has started — no credit card needed.</p>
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

export async function sendNewOrderEmail({
  merchantEmail, merchantName, storeName, orderId, customerName, customerEmail,
  customerPhone, deliveryAddress, items, total, notes,
}: {
  merchantEmail: string; merchantName: string; storeName: string; orderId: number;
  customerName: string; customerEmail: string; customerPhone: string | null;
  deliveryAddress: string | null; total: number; notes: string | null;
  items: { name: string; quantity: number; price: number }[];
}) {
  const t = getTransporter();
  if (!t) return;
  const itemRows = items.map(i =>
    `<div class="cred-row"><span class="cred-label">${i.name} × ${i.quantity}</span><span class="cred-val">₦${(i.price * i.quantity).toLocaleString("en-NG", { minimumFractionDigits: 2 })}</span></div>`
  ).join("");
  try {
    await t.sendMail({
      from: FROM,
      to: merchantEmail,
      subject: `🛒 New Online Order #${orderId} — ${storeName}`,
      html: baseTemplate(`
        <div class="header" style="background:linear-gradient(135deg,#065f46,#059669)">
          <h1>📦 New Order!</h1>
          <p>${storeName} — Order #${orderId}</p>
        </div>
        <div class="body">
          <h2>Hi ${merchantName}, you got a new order!</h2>
          <p>A customer just placed an order on your online store. Log in to confirm and process it.</p>
          <div class="cred">
            <div class="cred-row"><span class="cred-label">Order #</span><span class="cred-val">${orderId}</span></div>
            <div class="cred-row"><span class="cred-label">Customer</span><span class="cred-val">${customerName}</span></div>
            <div class="cred-row"><span class="cred-label">Email</span><span class="cred-val">${customerEmail}</span></div>
            ${customerPhone ? `<div class="cred-row"><span class="cred-label">Phone</span><span class="cred-val">${customerPhone}</span></div>` : ""}
            ${deliveryAddress ? `<div class="cred-row"><span class="cred-label">Address</span><span class="cred-val">${deliveryAddress}</span></div>` : ""}
          </div>
          <p style="margin-top:16px;font-weight:600;color:#111827">Items Ordered:</p>
          <div class="cred">${itemRows}
            <div class="cred-row" style="border-top:2px solid #e5e7eb;margin-top:4px;padding-top:8px"><span class="cred-label" style="font-weight:700">Total</span><span class="cred-val" style="font-size:16px;color:#059669">₦${total.toLocaleString("en-NG", { minimumFractionDigits: 2 })}</span></div>
          </div>
          ${notes ? `<p style="font-size:13px;color:#6b7280;margin-top:8px">Customer note: <em>${notes}</em></p>` : ""}
          <a href="${APP_URL}/ecommerce" class="btn" style="background:#059669;margin-top:16px">View Order in Dashboard →</a>
        </div>
      `),
    });
  } catch (err) {
    console.error("Failed to send new order email:", err);
  }
}

export async function sendOrderConfirmationEmail({
  customerName, customerEmail, storeName, storeWhatsapp, orderId, items, total, deliveryAddress, notes,
}: {
  customerName: string; customerEmail: string; storeName: string; storeWhatsapp: string | null;
  orderId: number; total: number; deliveryAddress: string | null; notes: string | null;
  items: { name: string; quantity: number; price: number }[];
}) {
  const t = getTransporter();
  if (!t) return;
  const itemRows = items.map(i =>
    `<div class="cred-row"><span class="cred-label">${i.name} × ${i.quantity}</span><span class="cred-val">₦${(i.price * i.quantity).toLocaleString("en-NG", { minimumFractionDigits: 2 })}</span></div>`
  ).join("");
  const waLink = storeWhatsapp
    ? `<a href="https://wa.me/${storeWhatsapp.replace(/\D/g, "")}?text=Hi, I placed order %23${orderId}" style="color:#6b7280">Message seller on WhatsApp</a>`
    : "";
  try {
    await t.sendMail({
      from: FROM,
      to: customerEmail,
      subject: `✅ Order #${orderId} Confirmed — ${storeName}`,
      html: baseTemplate(`
        <div class="header" style="background:linear-gradient(135deg,#065f46,#059669)">
          <h1>✅ Order Confirmed!</h1>
          <p>${storeName} — Order #${orderId}</p>
        </div>
        <div class="body">
          <h2>Thanks, ${customerName}! 🎉</h2>
          <p>Your order has been received by <strong>${storeName}</strong>. The seller will contact you shortly to confirm delivery details.</p>
          <div class="cred">
            <div class="cred-row"><span class="cred-label">Order #</span><span class="cred-val">${orderId}</span></div>
            ${deliveryAddress ? `<div class="cred-row"><span class="cred-label">Delivery to</span><span class="cred-val">${deliveryAddress}</span></div>` : ""}
          </div>
          <p style="margin-top:16px;font-weight:600;color:#111827">Your Order:</p>
          <div class="cred">${itemRows}
            <div class="cred-row" style="border-top:2px solid #e5e7eb;margin-top:4px;padding-top:8px"><span class="cred-label" style="font-weight:700">Total</span><span class="cred-val" style="font-size:16px;color:#059669">₦${total.toLocaleString("en-NG", { minimumFractionDigits: 2 })}</span></div>
          </div>
          ${notes ? `<p style="font-size:13px;color:#6b7280;margin-top:8px">Your note: <em>${notes}</em></p>` : ""}
          <p style="margin-top:16px;font-size:13px;color:#6b7280">Keep this email for your records. ${waLink}</p>
        </div>
      `),
    });
  } catch (err) {
    console.error("Failed to send order confirmation email:", err);
  }
}

export async function sendLowStockAlert({
  merchantEmail, storeName, products,
}: {
  merchantEmail: string; storeName: string;
  products: { name: string; stock: number; reorderLevel: number }[];
}) {
  const t = getTransporter();
  if (!t) return;
  const rows = products.map(p =>
    `<div class="cred-row"><span class="cred-label">${p.name}</span><span class="cred-val" style="color:#dc2626">${p.stock} left (reorder at ${p.reorderLevel})</span></div>`
  ).join("");
  try {
    await t.sendMail({
      from: FROM,
      to: merchantEmail,
      subject: `⚠️ Low Stock Alert — ${products.length} item${products.length > 1 ? "s" : ""} running low at ${storeName}`,
      html: baseTemplate(`
        <div class="header" style="background:linear-gradient(135deg,#92400e,#d97706)">
          <h1>⚠️ Low Stock Alert</h1>
          <p>${storeName}</p>
        </div>
        <div class="body">
          <h2>Stock Running Low!</h2>
          <p>The following ${products.length === 1 ? "product is" : "products are"} at or below their reorder level at <strong>${storeName}</strong>. Time to restock!</p>
          <div class="cred">${rows}</div>
          <a href="${APP_URL}/inventory" class="btn" style="background:#d97706;margin-top:16px">Go to Inventory →</a>
        </div>
      `),
    });
  } catch (err) {
    console.error("Failed to send low stock alert:", err);
  }
}

export async function sendDailySummaryEmail({
  name, email, storeName, date,
  revenue, salesCount, prevRevenue,
  expenses, topProducts,
}: {
  name: string; email: string; storeName: string; date: string;
  revenue: number; salesCount: number; prevRevenue: number;
  expenses: number; topProducts: { name: string; qty: number; revenue: number }[];
}) {
  const t = getTransporter();
  if (!t) return;

  const net = revenue - expenses;
  const pctChange = prevRevenue > 0 ? ((revenue - prevRevenue) / prevRevenue) * 100 : null;
  const arrow = pctChange === null ? "" : pctChange >= 0 ? "▲" : "▼";
  const changeColor = pctChange === null ? "#6b7280" : pctChange >= 0 ? "#059669" : "#dc2626";
  const changeLabel = pctChange === null
    ? "No sales yesterday"
    : `${arrow} ${Math.abs(pctChange).toFixed(1)}% vs day before`;

  const fmt = (n: number) => `₦${n.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  const productRows = topProducts.length > 0
    ? topProducts.map((p, i) => `
        <div class="cred-row">
          <span class="cred-label">${i + 1}. ${p.name}</span>
          <span class="cred-val">${p.qty} sold · ${fmt(p.revenue)}</span>
        </div>`).join("")
    : `<div class="cred-row"><span class="cred-label" style="color:#9ca3af">No products sold yesterday</span></div>`;

  try {
    await t.sendMail({
      from: FROM,
      to: email,
      subject: `📊 ${storeName} — Daily Summary for ${date}`,
      html: baseTemplate(`
        <div class="header" style="background:linear-gradient(135deg,#1e1b4b,#312e81);padding:28px 40px">
          <h1 style="color:#fff;margin:0;font-size:20px;font-weight:700">📊 Daily Business Summary</h1>
          <p style="color:#a5b4fc;margin:6px 0 0;font-size:14px">${storeName} · ${date}</p>
        </div>
        <div class="body">
          <p style="color:#6b7280;font-size:14px;margin:0 0 20px">Good morning ${name}! Here's how <strong>${storeName}</strong> performed yesterday.</p>

          <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px">
            <tr>
              <td style="width:50%;padding-right:8px;vertical-align:top">
                <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:10px;padding:16px;text-align:center">
                  <p style="margin:0;font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:.5px">Revenue</p>
                  <p style="margin:6px 0 4px;font-size:22px;font-weight:800;color:#111827">${fmt(revenue)}</p>
                  <p style="margin:0;font-size:11px;font-weight:600;color:${changeColor}">${changeLabel}</p>
                </div>
              </td>
              <td style="width:50%;padding-left:8px;vertical-align:top">
                <div style="background:#fefce8;border:1px solid #fde68a;border-radius:10px;padding:16px;text-align:center">
                  <p style="margin:0;font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:.5px">Sales</p>
                  <p style="margin:6px 0 4px;font-size:22px;font-weight:800;color:#111827">${salesCount}</p>
                  <p style="margin:0;font-size:11px;color:#6b7280">transaction${salesCount === 1 ? "" : "s"}</p>
                </div>
              </td>
            </tr>
          </table>

          <p style="font-size:13px;font-weight:600;color:#111827;margin:0 0 8px">Top Products Yesterday</p>
          <div class="cred" style="margin-bottom:20px">${productRows}</div>

          <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:20px">
            <tr>
              <td style="width:50%;padding-right:8px;vertical-align:top">
                <div style="background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;padding:14px;text-align:center">
                  <p style="margin:0;font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.5px">Expenses</p>
                  <p style="margin:6px 0 0;font-size:18px;font-weight:700;color:#ea580c">${fmt(expenses)}</p>
                </div>
              </td>
              <td style="width:50%;padding-left:8px;vertical-align:top">
                <div style="background:${net >= 0 ? "#f0fdf4" : "#fef2f2"};border:1px solid ${net >= 0 ? "#bbf7d0" : "#fecaca"};border-radius:10px;padding:14px;text-align:center">
                  <p style="margin:0;font-size:11px;color:#6b7280;text-transform:uppercase;letter-spacing:.5px">Net Profit</p>
                  <p style="margin:6px 0 0;font-size:18px;font-weight:700;color:${net >= 0 ? "#059669" : "#dc2626"}">${fmt(net)}</p>
                </div>
              </td>
            </tr>
          </table>

          <a href="${APP_URL}/dashboard" class="btn" style="background:#312e81;width:100%;text-align:center;display:block;box-sizing:border-box">Open Dashboard →</a>
          <p style="margin-top:16px;font-size:12px;color:#9ca3af;text-align:center">You're receiving this because daily summaries are enabled for ${storeName}.</p>
        </div>
      `),
    });
  } catch (err) {
    console.error("Failed to send daily summary:", err);
  }
}

export async function sendSubscriptionExpiryReminder({
  name, email, storeName, plan, expiresAt, daysLeft, isTrialExpiry,
}: {
  name: string; email: string; storeName: string; plan: string;
  expiresAt: Date; daysLeft: number; isTrialExpiry: boolean;
}) {
  const t = getTransporter();
  if (!t) return;
  const planLabel = plan === "trial" ? "Free Trial" : plan.charAt(0).toUpperCase() + plan.slice(1);
  const expiryDateStr = expiresAt.toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" });
  const urgencyColor = daysLeft <= 3 ? "#dc2626" : daysLeft <= 7 ? "#d97706" : "#2563eb";
  const ctaText = isTrialExpiry ? "Subscribe Now to Keep Access" : "Renew Subscription";
  try {
    await t.sendMail({
      from: FROM,
      to: email,
      subject: `⏰ ${daysLeft} day${daysLeft === 1 ? "" : "s"} left on your RetailPulse ${isTrialExpiry ? "free trial" : "subscription"} — ${storeName}`,
      html: baseTemplate(`
        <div class="header" style="background:linear-gradient(135deg,${urgencyColor},${urgencyColor}cc)">
          <h1>⏰ ${daysLeft} Day${daysLeft === 1 ? "" : "s"} Left</h1>
          <p>${isTrialExpiry ? "Free Trial Expiring" : "Subscription Expiring"} — ${storeName}</p>
        </div>
        <div class="body">
          <h2>Hi ${name},</h2>
          <p>Your <strong>${planLabel}</strong> ${isTrialExpiry ? "free trial" : "subscription"} at <strong>${storeName}</strong> expires on <strong>${expiryDateStr}</strong>.</p>
          ${isTrialExpiry
            ? `<p>After your trial ends, you won't be able to record sales, manage inventory, or access your data until you subscribe. Your data will be safely preserved.</p>`
            : `<p>After your subscription ends, access to your dashboard will be paused until you renew. All your data is safely preserved.</p>`
          }
          <div class="cred">
            <div class="cred-row"><span class="cred-label">Store</span><span class="cred-val">${storeName}</span></div>
            <div class="cred-row"><span class="cred-label">Current Plan</span><span class="cred-val" style="text-transform:capitalize">${planLabel}</span></div>
            <div class="cred-row"><span class="cred-label">Expires</span><span class="cred-val" style="color:${urgencyColor}">${expiryDateStr} (${daysLeft} day${daysLeft === 1 ? "" : "s"})</span></div>
          </div>
          <a href="${APP_URL}/subscribe" class="btn" style="background:${urgencyColor};margin-top:16px">${ctaText} →</a>
          <p style="margin-top:20px;font-size:13px;color:#6b7280">Plans start from ₦7,500/month. Cancel anytime. If you have any questions, reply to this email.</p>
        </div>
      `),
    });
  } catch (err) {
    console.error("Failed to send expiry reminder:", err);
  }
}

export async function sendNewSignupNotification({
  storeName, ownerName, ownerEmail, businessType, trialEndsAt,
}: { storeName: string; ownerName: string; ownerEmail: string; businessType: string | null; trialEndsAt: Date }) {
  const adminEmail = process.env.ADMIN_NOTIFY_EMAIL || process.env.SMTP_USER;
  if (!adminEmail) return;
  const t = getTransporter();
  if (!t) return;
  const trial = trialEndsAt.toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" });
  const biz = businessType ? businessType.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()) : "Not specified";
  try {
    await t.sendMail({
      from: FROM,
      to: adminEmail,
      subject: `🆕 New Signup: ${storeName} — RetailPulse`,
      html: baseTemplate(`
        <div class="header" style="background:linear-gradient(135deg,#1e3a5f,#2563eb)">
          <h1>🆕 New Store Signed Up</h1>
          <p>RetailPulse Admin Notification</p>
        </div>
        <div class="body">
          <h2>A new store just joined RetailPulse!</h2>
          <p>Here are the details:</p>
          <div class="cred">
            <div class="cred-row"><span class="cred-label">Store Name</span><span class="cred-val">${storeName}</span></div>
            <div class="cred-row"><span class="cred-label">Owner</span><span class="cred-val">${ownerName}</span></div>
            <div class="cred-row"><span class="cred-label">Email</span><span class="cred-val">${ownerEmail}</span></div>
            <div class="cred-row"><span class="cred-label">Business Type</span><span class="cred-val">${biz}</span></div>
            <div class="cred-row"><span class="cred-label">Trial Ends</span><span class="cred-val">${trial}</span></div>
          </div>
          <a href="${APP_URL}/admin" class="btn" style="background:#2563eb;margin-top:16px">View in Admin Dashboard →</a>
        </div>
      `),
    });
  } catch (err) {
    console.error("Failed to send new signup notification:", err);
  }
}

export async function sendStaffInviteEmail({
  name, email, storeName, inviterName, role, tempPassword,
}: { name: string; email: string; storeName: string; inviterName: string; role?: string; tempPassword?: string }) {
  const t = getTransporter();
  if (!t) return;
  const credRows = tempPassword
    ? `<div class="cred">
        <div class="cred-row"><span class="cred-label">Email</span><span class="cred-val">${email}</span></div>
        <div class="cred-row"><span class="cred-label">Temporary Password</span><span class="cred-val">${tempPassword}</span></div>
      </div>
      <p style="margin-top:8px;font-size:13px;color:#6b7280">Please change your password after your first login for security.</p>
      <a href="${APP_URL}/login" class="btn">Log In Now</a>`
    : `<div class="cred">
        <div class="cred-row"><span class="cred-label">Store</span><span class="cred-val">${storeName}</span></div>
        <div class="cred-row"><span class="cred-label">Your Role</span><span class="cred-val" style="text-transform:capitalize">${role ?? "Staff"}</span></div>
        <div class="cred-row"><span class="cred-label">Added by</span><span class="cred-val">${inviterName}</span></div>
      </div>
      <p style="margin-top:16px">Your manager will share login details with you directly.</p>
      <a href="${APP_URL}" class="btn">Visit RetailPulse</a>`;
  try {
    await t.sendMail({
      from: FROM,
      to: email,
      subject: tempPassword
        ? `You've been invited to ${storeName} on RetailPulse`
        : `You've been added to ${storeName} on RetailPulse`,
      html: baseTemplate(`
        <div class="header">
          <h1>🛒 RetailPulse</h1>
          <p>You've been ${tempPassword ? "invited" : "added"} as staff!</p>
        </div>
        <div class="body">
          <h2>Hi ${name}! 👋</h2>
          <p><strong>${inviterName}</strong> has added you as a <strong>${role ?? "staff"}</strong> member at <strong>${storeName}</strong> on RetailPulse.</p>
          ${credRows}
          <p style="margin-top:20px;font-size:13px;color:#6b7280">If you were not expecting this, please contact your store manager.</p>
        </div>
      `),
    });
  } catch (err) {
    console.error("Failed to send staff invite email:", err);
  }
}

export async function sendAdminExpiryAlert({
  expiredStores, adminEmail,
}: { expiredStores: { name: string; email: string; plan: string; expiredAt: Date }[]; adminEmail: string }) {
  const t = getTransporter();
  if (!t || !expiredStores.length) return;
  const rows = expiredStores.map(s =>
    `<tr><td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;font-weight:600">${s.name}</td><td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;color:#6b7280">${s.email}</td><td style="padding:8px 12px;border-bottom:1px solid #f3f4f6">${s.plan}</td><td style="padding:8px 12px;border-bottom:1px solid #f3f4f6;color:#ef4444">${s.expiredAt.toLocaleDateString("en-NG")}</td></tr>`
  ).join("");
  try {
    await t.sendMail({
      from: FROM,
      to: adminEmail,
      subject: `⚠️ ${expiredStores.length} store${expiredStores.length > 1 ? "s" : ""} expired on RetailPulse`,
      html: baseTemplate(`
        <div class="header">
          <h1>🛒 RetailPulse Admin</h1>
          <p>Subscription Expiry Alert</p>
        </div>
        <div class="body">
          <h2>⚠️ ${expiredStores.length} Store${expiredStores.length > 1 ? "s" : ""} Expired</h2>
          <p>The following store${expiredStores.length > 1 ? "s have" : " has"} just been marked as expired. Their access is now blocked until they subscribe.</p>
          <table style="width:100%;border-collapse:collapse;margin:16px 0;font-size:14px">
            <thead><tr style="background:#f9fafb">
              <th style="padding:8px 12px;text-align:left;color:#6b7280;font-weight:600">Store</th>
              <th style="padding:8px 12px;text-align:left;color:#6b7280;font-weight:600">Email</th>
              <th style="padding:8px 12px;text-align:left;color:#6b7280;font-weight:600">Plan</th>
              <th style="padding:8px 12px;text-align:left;color:#6b7280;font-weight:600">Expired</th>
            </tr></thead>
            <tbody>${rows}</tbody>
          </table>
          <p>You can extend their trial or update their status from the Admin panel.</p>
          <a href="${APP_URL}/admin" class="btn">Open Admin Panel</a>
        </div>
      `),
    });
  } catch (err) {
    console.error("Failed to send admin expiry alert:", err);
  }
}
