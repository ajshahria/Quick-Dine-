// Pure seating rules. No database access, so every rule can be tested directly.
export interface Table { label:string; seats:number; x:number; y:number; group?:string }
export interface Seating { date:Date; time:string; guests:number; tables?:string[]; durationMinutes?:number }
export interface Venue { totalSeats:number; tables?:Table[]; diningMinutes?:number }
export const DEFAULT_DINING_MINUTES = 90;
export const MAX_GROUP_TABLES = 6;

// Absolute minutes, so a late sitting still blocks its table after midnight.
export function startMinute(date: Date, time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return date.getTime() / 60000 + hours * 60 + minutes;
}
const seatsOf = (tables: Table[]) => tables.reduce((sum, t) => sum + t.seats, 0);

// Every single table, plus every combination inside one group. Groups are capped
// at MAX_GROUP_TABLES, so this is at most 63 combinations per group.
function options(tables: Table[]): Table[][] {
  const groups = new Map<string, Table[]>();
  for (const table of tables) if (table.group) groups.set(table.group, [...(groups.get(table.group) || []), table]);
  const result = tables.map(t => [t]);
  for (const members of groups.values()) {
    for (let mask = 1; mask < 1 << members.length; mask++) {
      const chosen = members.filter((_, i) => mask & (1 << i));
      if (chosen.length > 1) result.push(chosen);
    }
  }
  return result;
}
// Fewest tables first, then fewest empty seats: keep large tables for large parties.
export function chooseTables(free: Table[], guests: number): string[] | null {
  let best: Table[] | null = null;
  for (const option of options(free)) {
    if (seatsOf(option) < guests) continue;
    if (!best || option.length < best.length || (option.length === best.length && seatsOf(option) < seatsOf(best))) best = option;
  }
  return best && best.map(t => t.label);
}
export function freeTables(venue: Venue, seatings: Seating[], date: Date, time: string): Table[] {
  const start = startMinute(date, time);
  const end = start + (venue.diningMinutes || DEFAULT_DINING_MINUTES);
  const busy = new Set<string>();
  for (const s of seatings) {
    const from = startMinute(s.date, s.time);
    const to = from + (s.durationMinutes || venue.diningMinutes || DEFAULT_DINING_MINUTES);
    if (from < end && start < to) s.tables?.forEach(label => busy.add(label));
  }
  return [...(venue.tables || [])].filter(t => !busy.has(t.label));
}
// The largest party that can be seated. Any smaller party fits in the same seats.
export function largestParty(venue: Venue, seatings: Seating[], date: Date, time: string): number {
  if (!venue.tables?.length) {
    const taken = seatings.filter(s => s.time === time && s.date.getTime() === date.getTime()).reduce((sum, s) => sum + s.guests, 0);
    return Math.max(0, venue.totalSeats - taken);
  }
  return Math.max(0, ...options(freeTables(venue, seatings, date, time)).map(seatsOf));
}
// Returns the tables to use ([] for a venue without a table plan), or null when the party does not fit.
export function seat(venue: Venue, seatings: Seating[], date: Date, time: string, guests: number): string[] | null {
  if (!venue.tables?.length) return guests <= largestParty(venue, seatings, date, time) ? [] : null;
  return chooseTables(freeTables(venue, seatings, date, time), guests);
}
// Seats existing bookings on a changed plan. Keeps current tables where possible,
// then tries again from scratch with the largest parties first.
export function replan<T extends Seating>(venue: Venue, seatings: T[]): Map<T, string[]> | null {
  const attempt = (keep: boolean) => {
    const result = new Map<T, string[]>();
    const placed: Seating[] = [];
    const place = (s: T, tables: string[]) => { result.set(s, tables); placed.push({ date:s.date, time:s.time, guests:s.guests, durationMinutes:s.durationMinutes, tables }); };
    // Free tables are measured over this booking's own duration, not the venue's new one.
    // Fields are named because spreading a Mongoose document drops them.
    const free = (s: T) => freeTables({ totalSeats:venue.totalSeats, tables:venue.tables, diningMinutes:s.durationMinutes || venue.diningMinutes }, placed, s.date, s.time);
    if (keep) for (const s of seatings) {
      const current = free(s).filter(t => s.tables?.includes(t.label));
      const joined = current.length < 2 || (!!current[0].group && current.every(t => t.group === current[0].group));
      if (s.tables?.length && current.length === s.tables.length && joined && seatsOf(current) >= s.guests) place(s, s.tables);
    }
    for (const s of [...seatings].sort((a, b) => b.guests - a.guests)) {
      if (result.has(s)) continue;
      const tables = chooseTables(free(s), s.guests);
      if (!tables) return null;
      place(s, tables);
    }
    return result;
  };
  return attempt(true) || attempt(false);
}
