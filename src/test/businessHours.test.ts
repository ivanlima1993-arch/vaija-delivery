import { describe, expect, it } from "vitest";
import { isEstablishmentCurrentlyOpen, isWithinOpeningHours } from "@/lib/businessHours";

const hours = {
  monday: { isOpen: true, openTime: "08:00", closeTime: "22:00" },
  tuesday: { isOpen: false, openTime: "08:00", closeTime: "22:00" },
  wednesday: { isOpen: true, openTime: "22:00", closeTime: "02:00" },
  thursday: { isOpen: false, openTime: "08:00", closeTime: "22:00" },
  friday: { isOpen: false, openTime: "08:00", closeTime: "22:00" },
  saturday: { isOpen: false, openTime: "08:00", closeTime: "22:00" },
  sunday: { isOpen: false, openTime: "08:00", closeTime: "22:00" },
};

describe("business hours", () => {
  it("includes opening time and excludes closing time", () => {
    expect(isWithinOpeningHours(new Date(2026, 11, 21, 8, 0), hours)).toBe(true);
    expect(isWithinOpeningHours(new Date(2026, 11, 21, 22, 0), hours)).toBe(false);
  });

  it("supports overnight hours across midnight", () => {
    expect(isWithinOpeningHours(new Date(2026, 11, 24, 1, 0), hours)).toBe(true);
    expect(isWithinOpeningHours(new Date(2026, 11, 24, 2, 0), hours)).toBe(false);
  });

  it("honors the manual closed switch even during configured hours", () => {
    expect(isEstablishmentCurrentlyOpen(false, hours, new Date(2026, 11, 21, 12, 0))).toBe(false);
    expect(isEstablishmentCurrentlyOpen(true, hours, new Date(2026, 11, 21, 12, 0))).toBe(true);
  });
});
