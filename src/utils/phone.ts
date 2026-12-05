/**
 * Normalizes Indonesian phone numbers to WhatsApp international format (628...).
 * Strips non-digit characters and converts leading 0 or +62 to 62.
 */
export function normalizePhoneNumber(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.startsWith('0')) {
    return `62${digits.slice(1)}`;
  }
  if (digits.startsWith('62')) {
    return digits;
  }
  if (digits.startsWith('8')) {
    return `62${digits}`;
  }
  return digits;
}

/**
 * Builds an official WhatsApp deep link (without tel: fallback per SRS Out-of-Scope).
 */
export function buildWhatsAppUrl(phoneNumber: string, orderCode: string, messagePrefix?: string): string {
  const normalized = normalizePhoneNumber(phoneNumber);
  const text = messagePrefix
    ? `${messagePrefix} (Kode Nota: ${orderCode})`
    : `Halo, saya ingin menanyakan pesanan MyLaundry dengan kode nota ${orderCode}.`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`;
}

/** Calculates estimated laundry order price rounded to integer Rupiah. */
export function calculateEstimatedPrice(weightOrQty: number, pricePerUnit: number): number {
  if (weightOrQty <= 0 || pricePerUnit < 0) {
    return 0;
  }
  return Math.round(weightOrQty * pricePerUnit);
}
