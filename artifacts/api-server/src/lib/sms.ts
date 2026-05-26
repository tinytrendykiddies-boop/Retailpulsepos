const TERMII_BASE = "https://api.ng.termii.com/api";

export interface SendSmsOptions {
  to: string | string[];
  message: string;
  senderId?: string;
}

export interface TermiiResponse {
  message_id?: string;
  message?: string;
  balance?: number;
  user?: string;
  code?: number;
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.startsWith("0") && digits.length === 11) return "234" + digits.slice(1);
  if (digits.startsWith("234")) return digits;
  return digits;
}

export async function sendSms({ to, message, senderId }: SendSmsOptions): Promise<TermiiResponse | null> {
  const apiKey = process.env.TERMII_API_KEY;
  if (!apiKey) return null;
  const sid = senderId || process.env.TERMII_SENDER_ID || "RetailPulse";
  const recipients = Array.isArray(to) ? to : [to];
  const normalized = recipients.map(normalizePhone).filter(Boolean);
  if (!normalized.length) return null;

  try {
    const res = await fetch(`${TERMII_BASE}/sms/send/bulk`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        to: normalized,
        from: sid,
        sms: message,
        type: "plain",
        channel: "generic",
      }),
    });
    return await res.json() as TermiiResponse;
  } catch {
    return null;
  }
}

export function buildSaleReceiptSms({
  storeName, receiptNumber, total, paymentMethod, balance,
}: {
  storeName: string; receiptNumber: string; total: number; paymentMethod: string; balance?: number;
}): string {
  const method = paymentMethod.charAt(0).toUpperCase() + paymentMethod.slice(1);
  let msg = `${storeName}\nReceipt: ${receiptNumber}\nTotal: NGN ${total.toFixed(2)} (${method})`;
  if (balance && balance > 0) msg += `\nBalance due: NGN ${balance.toFixed(2)}`;
  msg += `\nThank you!`;
  return msg;
}
