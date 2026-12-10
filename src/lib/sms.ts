import "server-only";

const NETGSM_SEND_URL = "https://api.netgsm.com.tr/sms/rest/v2/send";
const NETGSM_SUCCESS_CODES = new Set(["00", "01", "02"]);
const SMS_TIMEOUT_MS = 10_000;

/**
 * Türkiye cep telefonu numarasını 10 haneli standart biçime (5XXXXXXXXX) dönüştürür.
 * Desteklenen girdiler: "05XX XXX XX XX", "5XX...", "+90 5XX...", "905XX...", "00905XX...".
 * Geçersizse `null` döner.
 */
export function normalizeTrPhone(raw: string | undefined): string | null {
  const digits = (raw ?? "").replace(/\D/g, "");
  let national = digits;
  if (national.startsWith("0090") && national.length === 14) {
    national = national.slice(4);
  } else if (national.startsWith("90") && national.length === 12) {
    national = national.slice(2);
  } else if (national.startsWith("0") && national.length === 11) {
    national = national.slice(1);
  }
  return /^5\d{9}$/.test(national) ? national : null;
}

/** 10 haneli numarayı maskeli biçimde gösterir (ör. `0532 *** ** 67`). */
export function maskTrPhone(normalized10: string): string {
  if (!/^5\d{9}$/.test(normalized10)) return "***";
  return `0${normalized10.slice(0, 3)} *** ** ${normalized10.slice(-2)}`;
}

export class SmsConfigError extends Error {}
export class SmsDeliveryError extends Error {}

export interface SmsSendResult {
  mode: "netgsm" | "dev";
  jobId?: string;
}

/**
 * Netgsm REST v2 API üzerinden SMS gönderir.
 *
 * Yerel geliştirmede (`NODE_ENV !== "production"`) Netgsm ortam değişkenleri
 * tanımlı değilse mesaj konsola yazdırılır; böylece gerçek SMS harcamadan tam
 * akış test edilebilir. Production'da Netgsm değişkenleri zorunludur.
 */
export async function sendSms(normalizedPhone10: string, message: string): Promise<SmsSendResult> {
  if (!/^5\d{9}$/.test(normalizedPhone10)) {
    throw new SmsDeliveryError("Geçersiz telefon numarası.");
  }

  const usercode = process.env.NETGSM_USERCODE?.trim();
  const password = process.env.NETGSM_PASSWORD?.trim();
  const msgheader = process.env.NETGSM_MSGHEADER?.trim();

  if (!usercode || !password || !msgheader) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`\n[TTS SMS TEST] Alıcı: 0${normalizedPhone10}\n[TTS SMS TEST] Mesaj: ${message}\n`);
      return { mode: "dev" };
    }
    throw new SmsConfigError("SMS servisi yapılandırılmamış (NETGSM_USERCODE / NETGSM_PASSWORD / NETGSM_MSGHEADER).");
  }

  const auth = Buffer.from(`${usercode}:${password}`, "utf-8").toString("base64");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), SMS_TIMEOUT_MS);

  try {
    const res = await fetch(NETGSM_SEND_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${auth}`,
      },
      body: JSON.stringify({
        msgheader,
        encoding: "TR",
        messages: [{ msg: message, no: normalizedPhone10 }],
      }),
      signal: controller.signal,
      cache: "no-store",
    });

    const text = await res.text();
    let parsed: { code?: string; jobid?: string; description?: string } | null = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = null;
    }

    const code = parsed?.code !== undefined ? String(parsed.code) : "";
    if (!res.ok || !NETGSM_SUCCESS_CODES.has(code)) {
      console.error("[TTS SMS] Netgsm hata yanıtı:", { status: res.status, code, description: parsed?.description ?? text.slice(0, 200) });
      throw new SmsDeliveryError("SMS gönderilemedi. Lütfen daha sonra tekrar deneyin.");
    }

    return { mode: "netgsm", jobId: parsed?.jobid };
  } catch (err) {
    if (err instanceof SmsDeliveryError || err instanceof SmsConfigError) throw err;
    console.error("[TTS SMS] Netgsm bağlantı hatası:", err);
    throw new SmsDeliveryError("SMS servisine ulaşılamadı. Lütfen daha sonra tekrar deneyin.");
  } finally {
    clearTimeout(timer);
  }
}
