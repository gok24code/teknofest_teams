/**
 * Türkiye cep telefonu numarasını WhatsApp `wa.me` formatına (`905XXXXXXXXX`) dönüştürür.
 * Desteklenen girdiler: "05XX XXX XX XX", "5XX...", "+90 5XX...", "905XX...", "00905XX...".
 * Geçersizse `null` döner.
 */
export function normalizeWhatsAppPhone(raw: string | undefined): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (!digits) return null;
  let national = digits;
  if (national.startsWith("0090") && national.length === 14) {
    national = national.slice(4);
  } else if (national.startsWith("90") && national.length === 12) {
    national = national.slice(2);
  } else if (national.startsWith("0") && national.length === 11) {
    national = national.slice(1);
  }
  return /^5\d{9}$/.test(national) ? `90${national}` : null;
}

/** Sunucu ortam değişkeninden (`ADMIN_WHATSAPP_PHONE`) yönetici WhatsApp numarasını okur. */
export function getAdminWhatsAppPhone(): string | null {
  return normalizeWhatsAppPhone(process.env.ADMIN_WHATSAPP_PHONE);
}

/** `https://wa.me/...` bağlantı adresi üretir. */
export function buildWhatsAppUrl(waPhone: string, message: string): string {
  return `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`;
}
