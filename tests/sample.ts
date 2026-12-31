/** Invented data only: this repository is public. */
import type { ProtocolData } from "@/lib/pdf/generate";
import type { ProfileFields } from "@/lib/profiles/schema";

const profile: ProfileFields = {
  profileName: "Test", firstName: "Zażółć", lastName: "Gęślą-Jaźń", fullName: "Zażółć Gęślą-Jaźń",
  street: "ul. Świętokrzyska 1/2", postalCode: "00-001", city: "Łódź", nip: "1234563218",
  clientName: "RTB House Services Sp. z o.o.", clientStreet: "ul. Złota 61/101",
  clientPostalCode: "00-819", clientCity: "Warszawa", clientNip: "527-282-32-15",
  contractDate: "2024-07-01", monthlyAmount: 1000, monthlyHours: 160,
  recipientEmail: "recipient@example.com", emailSubject: "Protokół {{month}}.{{year}}", emailBody: "Dzień dobry",
};

const data: ProtocolData = {
  issueCity: "Warszawa", issueDate: "2026-10-30", contractDate: "2024-07-01",
  periodStart: "2026-10-01", periodEnd: "2026-10-30", amount: 1000, hours: 160,
  contractor: {
    fullName: profile.fullName, street: profile.street, postalCode: profile.postalCode,
    city: profile.city, nip: profile.nip,
  },
  client: {
    name: profile.clientName, street: profile.clientStreet, postalCode: profile.clientPostalCode,
    city: profile.clientCity, nip: profile.clientNip,
  },
};

export const sample = { profile, data };
