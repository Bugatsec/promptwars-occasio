import type { PlanResult } from "./schemas";
import { addDays } from "./schemas";

/** iCalendar text escaping (RFC 5545 §3.3.11). */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
/** Fold lines longer than 75 octets (RFC 5545 §3.1). */
const fold = (line: string) => line.replace(/(.{74})(?=.)/g, "$1\r\n ");
const ymd = (d: string) => d.replace(/-/g, "");
const hms = (t: string) => t.replace(":", "") + "00";

/**
 * Calendar file for a plan: each schedule item as a timed event (local "floating" time, so it shows at the
 * stated hour wherever the calendar is), and each checklist deadline as an all-day reminder.
 */
export function planToIcs(r: PlanResult, stamp = new Date()): string {
  const dtstamp = stamp.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const uid = (kind: string, id: string) => `${kind}-${id}-${ymd(r.input.eventDate)}@occasio`;
  const lines: string[] = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Occasio//Event Planner 2.0//EN", "CALSCALE:GREGORIAN", `X-WR-CALNAME:${esc(r.input.eventType)}`];
  for (const s of r.plan.schedule) {
    const day = addDays(r.input.eventDate, s.day - 1);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${uid("s", s.id)}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${ymd(day)}T${hms(s.start)}`,
      `DTEND:${ymd(day)}T${hms(s.end)}`,
      `SUMMARY:${esc(s.function ? `${s.function}: ${s.title}` : s.title)}`,
      ...(s.location ? [`LOCATION:${esc(s.location)}`] : []),
      ...(s.details ? [`DESCRIPTION:${esc(s.details)}`] : []),
      "END:VEVENT",
    );
  }
  for (const c of r.plan.checklist) {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${uid("c", c.id)}`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${ymd(c.dueDate)}`,
      `DTEND;VALUE=DATE:${ymd(addDays(c.dueDate, 1))}`,
      `SUMMARY:${esc(`Due: ${c.item}`)}`,
      `DESCRIPTION:${esc(`${c.priority} priority · ${c.owner}`)}`,
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
