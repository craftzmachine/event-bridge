import { describe, expect, it } from "vitest";
import { cleanSeats, namedCount, SEATS, seatsText } from "./foodSeating";
import { cleanSeats as serverClean } from "../../server/foodSeating";

describe("food seating", () => {
  it("keeps only the thirty seats and tidy names, the same in the browser and on the server", () => {
    expect(SEATS).toHaveLength(30);
    expect(namedCount(Object.fromEntries(SEATS.map((s) => [s.id, "A"])))).toBe(30);
    const raw = { t1: "  Arjun\n Menon ", b15: "x".repeat(90), t2: "   ", t16: "No seat", b0: "No seat", b3: 7 };
    expect(cleanSeats(raw)).toEqual({ t1: "Arjun Menon", b15: "x".repeat(40) });
    for (const x of [raw, null, [], "t1", { t1: { on: true } }]) expect(serverClean(x)).toEqual(cleanSeats(x));
  });

  it("writes the names out side by side", () => {
    const text = seatsText("Ms. Nair", { t1: "Arjun", b1: "Anitha" });
    expect(text).toContain("2 of 30 seats named");
    expect(text).toContain("1. Arjun\n2. —");
    expect(text).toContain("16. Anitha");
  });
});
