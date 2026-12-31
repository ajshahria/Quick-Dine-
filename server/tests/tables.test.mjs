import { describe, test, expect } from "@jest/globals";
import { chooseTables, freeTables, largestParty, replan, seat } from "../dist/services/tables.js";
const at = value => new Date(`${value}T00:00:00Z`);
const D = at("2027-01-10");
const t = (label, seats, group) => ({ label, seats, x:0, y:0, group });
const venue = { totalSeats:14, diningMinutes:90, tables:[t("A",2), t("B",4,"g"), t("C",4,"g"), t("D",4)] };
const taken = (time, tables, guests = 2, date = D, durationMinutes = 90) => ({ date, time, guests, tables, durationMinutes });

describe("table allocation", () => {
  test("uses the smallest table that fits", () => {
    expect(chooseTables(venue.tables, 1)).toEqual(["A"]);
    expect(chooseTables(venue.tables, 3)).toEqual(["B"]);
  });
  test("joins tables only inside one group", () => {
    expect(chooseTables(venue.tables, 8)).toEqual(["B","C"]);
    expect(chooseTables([t("A",4), t("D",4)], 5)).toBeNull();
    expect(chooseTables(venue.tables, 9)).toBeNull();
  });
  test("prefers one table over a tighter combination", () => {
    expect(chooseTables([t("X",2,"g"), t("Y",3,"g"), t("Z",8)], 5)).toEqual(["Z"]);
  });
  test("an earlier sitting blocks its table until the meal ends", () => {
    const seated = [taken("18:00", ["A"])];
    expect(freeTables(venue, seated, D, "19:00").map(x => x.label)).not.toContain("A");
    expect(freeTables(venue, seated, D, "19:30").map(x => x.label)).toContain("A");
    expect(freeTables(venue, seated, D, "17:00").map(x => x.label)).not.toContain("A");
    expect(freeTables(venue, seated, D, "16:30").map(x => x.label)).toContain("A");
  });
  test("a late sitting still blocks its table after midnight", () => {
    const seated = [taken("23:30", ["A"])];
    expect(freeTables(venue, seated, at("2027-01-11"), "00:30").map(x => x.label)).not.toContain("A");
    expect(freeTables(venue, seated, at("2027-01-11"), "01:00").map(x => x.label)).toContain("A");
  });
  test("largest party reflects what can really be seated, not loose chairs", () => {
    expect(largestParty(venue, [], D, "18:00")).toBe(8);
    expect(largestParty(venue, [taken("18:00", ["B"])], D, "18:00")).toBe(4);
    expect(largestParty(venue, [taken("18:00", ["A","B","C","D"])], D, "18:00")).toBe(0);
  });
  test("a venue without tables keeps an independent seat pool per slot", () => {
    const pool = { totalSeats:5 };
    expect(largestParty(pool, [taken("18:00", [], 3)], D, "18:00")).toBe(2);
    expect(largestParty(pool, [taken("18:00", [], 3)], D, "18:30")).toBe(5);
    expect(seat(pool, [taken("18:00", [], 3)], D, "18:00", 3)).toBeNull();
    expect(seat(pool, [], D, "18:00", 5)).toEqual([]);
  });
  test("replanning keeps valid tables, moves the rest and refuses impossible plans", () => {
    const stay = taken("18:00", ["A"]), move = taken("18:00", ["OLD"], 6);
    const result = replan(venue, [stay, move]);
    expect(result.get(stay)).toEqual(["A"]);expect(result.get(move)).toEqual(["B","C"]);
    expect(replan({ ...venue, tables:[t("A",2)] }, [stay, move])).toBeNull();
    // Keeping the pair on the big table would strand the six; starting again solves it.
    const pair = taken("18:00", ["BIG"]), six = taken("18:00", ["GONE"], 6);
    const again = replan({ totalSeats:8, diningMinutes:90, tables:[t("BIG",6), t("S",2)] }, [pair, six]);
    expect(again.get(six)).toEqual(["BIG"]);expect(again.get(pair)).toEqual(["S"]);
  });
  test("random bookings never share a table at the same time", () => {
    let seed = 7;const next = n => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    const seated = [];
    for (let i = 0; i < 400; i++) {
      const time = `${17 + next(5)}:${next(2) ? "30" : "00"}`, guests = 1 + next(8);
      const tables = seat(venue, seated, D, time, guests);
      if (!tables) { expect(largestParty(venue, seated, D, time)).toBeLessThan(guests); continue; }
      expect(tables.reduce((s, l) => s + venue.tables.find(x => x.label === l).seats, 0)).toBeGreaterThanOrEqual(guests);
      seated.push(taken(time, tables, guests));
    }
    const minute = s => { const [h, m] = s.time.split(":").map(Number); return h * 60 + m; };
    expect(seated.length).toBeGreaterThan(4);
    for (const a of seated) for (const b of seated) if (a !== b && a.tables.some(l => b.tables.includes(l))) expect(Math.abs(minute(a) - minute(b))).toBeGreaterThanOrEqual(90);
  });
});
