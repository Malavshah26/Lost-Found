/**
 * Finds a phone number in a free-text "How to reach" field (e.g. "Asha, 98765 43210, Room B-204")
 * so the post view can offer one-tap WhatsApp and Call buttons. Indian numbers are assumed when no
 * country code is given. Returns null when there is no usable number (a hostel room, an email).
 */
export type Phone = { digits: string; tel: string; whatsapp: string };

export function findPhone(text: string | null | undefined): Phone | null {
  if (!text) return null;
  // Runs of digits that may contain spaces, dashes, dots or brackets, optionally starting with +.
  for (const m of text.matchAll(/\+?\d[\d\s().-]{6,18}\d/g)) {
    const raw = m[0];
    let d = raw.replace(/\D/g, "");
    if (raw.startsWith("+")) {
      if (d.length < 8 || d.length > 15) continue;
    } else if (d.length === 10 && /^[6-9]/.test(d)) {
      d = "91" + d; // Indian mobile without a country code
    } else if (d.length === 11 && d.startsWith("0") && /^[6-9]/.test(d.slice(1))) {
      d = "91" + d.slice(1);
    } else if (d.length === 12 && d.startsWith("91") && /^[6-9]/.test(d.slice(2))) {
      // already has the country code
    } else if (d.length === 13 && d.startsWith("091")) {
      d = d.slice(1);
    } else {
      continue;
    }
    return { digits: d, tel: "+" + d, whatsapp: "https://wa.me/" + d };
  }
  return null;
}

/** WhatsApp link with a short first message filled in. */
export function whatsappLink(p: Phone, message: string): string {
  return p.whatsapp + "?text=" + encodeURIComponent(message);
}
