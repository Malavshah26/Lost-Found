import { describe, expect, it } from "vitest";
import { findPhone, whatsappLink } from "@/lib/lost-found/phone";

describe("phone number in 'How to reach'", () => {
  it.each([
    ["98765 43210", "919876543210"],
    ["9876543210", "919876543210"],
    ["Asha, WhatsApp 98765-43210, room B-204", "919876543210"],
    ["+91 98765 43210", "919876543210"],
    ["91 98765 43210", "919876543210"],
    ["098765 43210", "919876543210"],
    ["+1 (415) 555-0132", "14155550132"],
    ["Call 7012345678 after 6pm", "917012345678"],
  ])("%s → %s", (text, digits) => {
    expect(findPhone(text)?.digits).toBe(digits);
  });

  it.each([
    "Hostel room B-204",
    "Ask at the PGP office",
    "a@iimk.ac.in",
    "Room 1204, block 3",
    "12345 67890", // not a mobile number
    "Demo post (not a real person)",
    "",
  ])("no number in %j", (text) => {
    expect(findPhone(text)).toBeNull();
  });

  it("builds call and WhatsApp links", () => {
    const p = findPhone("98765 43210")!;
    expect(p.tel).toBe("+919876543210");
    expect(whatsappLink(p, "Hi, about LF-AB12C")).toBe("https://wa.me/919876543210?text=Hi%2C%20about%20LF-AB12C");
  });
});
