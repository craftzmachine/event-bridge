import { describe, expect, it } from "vitest";
import { cleanDesign, cleanSeats, DEFAULT_DESIGN, lookOf, LOOKS, lostNames, seatCount, seatIds, seatLine, seatsOf, seatsText, withSeats } from "./foodSeating";
import { chairIds, tableLayout } from "./foodSeating3d";
import { seatPositions } from "./layout";
import * as server from "../../server/foodSeating";

const table = (side: number, ends = false) => ({ ...DEFAULT_DESIGN, side, ends });

describe("food seating", () => {
  it("reads designs and names the same in the browser and on the server", () => {
    expect(server.DEFAULT_DESIGN).toEqual(DEFAULT_DESIGN);
    const designs = [undefined, [], {}, { ...LOOKS[3].style, name: " Haldi\n lunch ", side: 99, ends: true }, { side: -4, linen: "red", chair: "throne", mood: "royal" }, { side: 7.4, runner: "#ABCDEF" }];
    for (const x of [...designs, ...LOOKS.map((l) => l.style)]) expect(server.cleanDesign(x)).toEqual(cleanDesign(x));
    expect(cleanDesign(undefined)).toEqual(DEFAULT_DESIGN);
    expect(cleanDesign(designs[3])).toMatchObject({ name: "Haldi lunch", side: 29, ends: true, flowers: "red" });
    expect(LOOKS.map((l) => lookOf({ ...DEFAULT_DESIGN, ...cleanDesign(l.style) }))).toEqual(LOOKS.map((l) => l.id));

    const raw = { t1: "  Arjun\n Menon ", b15: "x".repeat(90), t2: "   ", t16: "No seat", l1: "End", b0: "No seat", b3: 7 };
    expect(cleanSeats(raw, table(15))).toEqual({ t1: "Arjun Menon", b15: "x".repeat(40) });
    for (const d of [table(15), table(20, true), table(1)]) for (const x of [raw, null, [], "t1"]) expect(server.cleanSeats(x, d)).toEqual(cleanSeats(x, d));
  });

  it("counts seats, keeps them even, and knows who loses a chair", () => {
    expect(seatsOf(table(15)).map((s) => s.no)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
    expect([1, 31, 999].map((n) => seatCount(withSeats(table(15), n)))).toEqual([2, 32, 60]);
    expect([1, 20, 999].map((n) => seatCount(withSeats(table(5, true), n)))).toEqual([4, 20, 60]);
    expect(lostNames({ t1: "Arjun", t9: "Diya", l1: "Bala" }, table(10, true), table(8))).toEqual(["Diya", "Bala"]);
    expect(seatsText("Ms. Nair", { t1: "Arjun", l1: "Bala" }, table(2, true))).toContain("2 of 6 seats named\n\nOne side\n1. Arjun\n2. —");
  });

  it("puts every seat at its own chair in 3D", () => {
    for (const d of [table(1), table(1, true), table(15), table(15, true), table(29, true), table(30)]) {
      const it3 = tableLayout(d).items[0];
      const at = seatPositions(it3);
      const ids = chairIds(d);
      expect([...ids].sort()).toEqual([...seatIds(d)].sort());
      expect(at).toHaveLength(ids.length);
      ids.forEach((id, i) => expect([id[0], at[i].a]).toEqual([id[0], { t: 0, r: 90, b: 180, l: 270 }[id[0] as "t"]]));
      // along a side, seat 1 is on the left
      const top = ids.map((id, i) => ({ id, x: at[i].x })).filter((s) => s.id[0] === "t").sort((a, b) => a.x - b.x);
      expect(top.map((s) => s.id)).toEqual(seatIds(d).slice(0, d.side));
    }
  });

  it("finds a guest by the start of a name, with who sits beside them", () => {
    const seats = { t1: "Arjun Menon", t2: "Meera", t3: "Rohit", b1: "Meenakshi", l1: "Om", r1: "Bala" };
    const d = table(3, true);
    expect(server.findSeats(seats, d, "meera")).toEqual([{ id: "t2", no: 2, name: "Meera", beside: [{ id: "t1", name: "Arjun Menon" }, { id: "t3", name: "Rohit" }] }]);
    expect(server.findSeats(seats, d, "MEE").map((f) => f.name)).toEqual(["Meera", "Meenakshi"]);
    expect(server.findSeats(seats, d, "menon")[0].beside.map((b) => b.name)).toEqual(["Om", "Meera"]);
    // too few letters matches only a whole name
    expect(server.findSeats(seats, d, "me")).toEqual([]);
    expect(server.findSeats(seats, d, "om").map((f) => f.id)).toEqual(["l1"]);
    for (const q of ["", "  ", "...", 7, null, "eera"]) expect(server.findSeats(seats, d, q)).toEqual([]);
    expect(seatLine(server.findSeats(seats, d, "meera")[0])).toBe("Seat 2, between Arjun Menon and Rohit");
  });
});
