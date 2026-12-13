import { CURRENCIES, EventInputSchema, checkInputConsistency } from "./schemas";
import type { ProfileId } from "./profiles";

export type FnRow = { name: string; day: string; guests: string; budget: string };

export type FormValues = {
  category: ProfileId;
  eventType: string;
  eventDate: string;
  budget: string;
  guests: string;
  currency: (typeof CURRENCIES)[number];
  location: string;
  durationDays: string;
  startTime: string;
  endTime: string;
  preferences: string;
  traditions: string;
  functions: FnRow[];
  outstationGuests: string;
  needsTransport: boolean;
  familyRoles: string;
  trackVendorPayments: boolean;
  wantsHampers: boolean;
  hamperCount: string;
  hamperNotes: string;
  liveLookup: boolean;
};

export const EMPTY_FORM: FormValues = {
  category: "educational",
  eventType: "",
  eventDate: "",
  budget: "",
  guests: "",
  currency: "INR",
  location: "",
  durationDays: "1",
  startTime: "10:00",
  endTime: "18:00",
  preferences: "",
  traditions: "",
  functions: [],
  outstationGuests: "",
  needsTransport: false,
  familyRoles: "",
  trackVendorPayments: false,
  wantsHampers: false,
  hamperCount: "",
  hamperNotes: "",
  liveLookup: false,
};

const plusDays = (today: string, n: number) => {
  const d = new Date(today + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export function exampleCollege(today: string): FormValues {
  return {
    ...EMPTY_FORM,
    category: "educational",
    eventType: "College tech fest",
    eventDate: plusDays(today, 45),
    budget: "150000",
    guests: "400",
    location: "Pune, on-campus auditorium",
    startTime: "09:00",
    endTime: "18:00",
    preferences: "Hackathon, two workshops, a keynote and a prize ceremony. Vegetarian food.",
  };
}

export function exampleWedding(today: string): FormValues {
  return {
    ...EMPTY_FORM,
    category: "indian_wedding",
    eventType: "Wedding (Punjabi groom, Gujarati bride)",
    eventDate: plusDays(today, 65),
    budget: "2500000",
    guests: "350",
    location: "Jaipur",
    durationDays: "3",
    startTime: "10:00",
    endTime: "23:00",
    traditions: "Gujarati pheras on the morning of day 3; Punjabi-style sangeet with a DJ; vegetarian food only; no alcohol at the ceremony.",
    functions: [
      { name: "Mehendi", day: "1", guests: "120", budget: "250000" },
      { name: "Haldi", day: "2", guests: "80", budget: "120000" },
      { name: "Sangeet", day: "2", guests: "250", budget: "450000" },
      { name: "Wedding ceremony", day: "3", guests: "350", budget: "900000" },
      { name: "Reception", day: "3", guests: "350", budget: "500000" },
    ],
    outstationGuests: "140",
    needsTransport: true,
    familyRoles: "Bride's uncle Rajesh: transport. Groom's sister Simran: sangeet. Bride's mother: rituals and return gifts.",
    trackVendorPayments: true,
    wantsHampers: true,
    hamperCount: "350",
    hamperNotes: "Welcome hampers for the 140 out-of-town guests at check-in; return gifts for everyone at the reception. Sweets and dry fruits, eco-friendly packaging.",
    preferences: "",
  };
}


/** Friendly wording for schema failures, per field (the rules themselves live in lib/schemas.ts). */
const FRIENDLY: Record<string, string> = {
  eventType: "Tell us what kind of event it is.",
  eventDate: "Pick a date.",
  budget: "Enter a budget greater than 0.",
  guests: "Enter a whole number of guests (1 or more).",
  durationDays: "Duration must be 1–7 days.",
  startTime: "Use a valid start time.",
  endTime: "Use a valid end time.",
  outstationGuests: "Enter a whole number of out-of-town guests.",
  hamperCount: "Enter a whole number of hampers.",
};

/** Map a cross-field consistency message to the form field it belongs to. */
function fieldFor(message: string): string {
  if (/function/i.test(message)) return "functions";
  if (/end time/i.test(message)) return "endTime";
  if (/out-of-town/i.test(message)) return "outstationGuests";
  return "eventDate";
}

/**
 * Client-side validation runs the SAME schema and cross-field rules as the API (single source of truth),
 * so the form can never accept something the server would reject.
 */
export function validate(v: FormValues, today: string): Record<string, string> {
  const errors: Record<string, string> = {};
  const parsed = EventInputSchema.safeParse(toPayload(v));
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const field = String(issue.path[0] ?? "eventType");
      if (errors[field]) continue;
      if (field === "functions") {
        const sub = String(issue.path[2] ?? "");
        errors.functions =
          sub === "name" ? "Give every function a name, or remove empty rows." : sub === "day" ? `Each function needs a day between 1 and ${Number(v.durationDays) || 1}.` : "Check the function rows: guests must be 1 or more.";
      } else {
        errors[field] = FRIENDLY[field] ?? issue.message;
      }
    }
    return errors;
  }
  for (const message of checkInputConsistency(parsed.data, today)) {
    const field = fieldFor(message);
    errors[field] ??= message;
  }
  return errors;
}

/** Convert form strings into the API payload. */
export function toPayload(form: FormValues) {
  return {
    eventType: form.eventType.trim(),
    eventDate: form.eventDate,
    budget: Number(form.budget),
    guests: Number(form.guests),
    currency: form.currency,
    location: form.location.trim(),
    durationDays: Number(form.durationDays),
    startTime: form.startTime,
    endTime: form.endTime,
    preferences: form.preferences.trim(),
    category: form.category,
    traditions: form.traditions.trim(),
    functions: form.functions.map((f) => ({
      name: f.name.trim(),
      day: Number(f.day),
      guests: Number(f.guests) || Number(form.guests),
      ...(f.budget ? { budget: Number(f.budget) } : {}),
    })),
    outstationGuests: Number(form.outstationGuests) || 0,
    needsTransport: form.needsTransport,
    familyRoles: form.familyRoles.trim(),
    trackVendorPayments: form.trackVendorPayments,
    wantsHampers: form.wantsHampers,
    hamperCount: form.wantsHampers ? Number(form.hamperCount) || 0 : 0,
    hamperNotes: form.wantsHampers ? form.hamperNotes.trim() : "",
    ...(form.liveLookup ? { liveLookup: true } : {}),
  };
}
