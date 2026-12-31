/** Invented data only: this repository is public. */
import type { ProtocolData } from "@/lib/pdf/generate";
import type { ProfileFields } from "@/lib/profiles/schema";

const profile: ProfileFields = {
  firstName: "Zażółć", lastName: "Gęślą-Jaźń", fullName: "Zażółć Gęślą-Jaźń",
  street: "ul. Świętokrzyska 1/2", postalCode: "00-001", city: "Łódź", nip: "1234563218",
  monthlyAmount: 1000, monthlyHours: 160,
  adlookMonthlyAmount: 23450,
  recipientEmail: "recipient@example.com", emailSubject: "Protokół {{month}}.{{year}}", emailBody: "Dzień dobry",
};

const data: ProtocolData = {
  company: "rtb", extras: [],
  issueCity: "Warszawa", issueDate: "2026-10-30", contractDate: "2024-07-01",
  periodStart: "2026-10-01", periodEnd: "2026-10-30", amount: 1000, hours: 160,
  contractor: {
    fullName: profile.fullName, street: profile.street, postalCode: profile.postalCode,
    city: profile.city, nip: profile.nip,
  },
  client: {
    name: "RTB House Services Sp. z o.o.", street: "ul. Złota 61/101", postalCode: "00-819",
    city: "Warszawa", nip: "527-282-32-15",
  },
};

export const sample = { profile, data };
