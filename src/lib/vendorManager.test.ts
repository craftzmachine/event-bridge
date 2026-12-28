import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { applyCall, cleanSheet, counts, duplicateSheet, filterRows, newSheet, parseList, rowsFromParsed, VM_CATEGORIES, type VmSheet } from "./vendorManager";
import { buildVendorWorkbook, HEADER_ROW, SPARE_ROWS, xlColumns } from "./exportVendorManager";

const LIST = `Bridal SHower5 Long Table
30 Cross back
1 Tier Cake
Professional EMCEE
Professional DJ
3 Hostess
Swathi Sounds + 2 Cordless + DJ config
Single 2 Tops
Single 2 Base
3 Cordless`;

function sample(): VmSheet {
  const s = newSheet("2026-12-28T00:00:00.000Z");
  s.event = { name: "Bridal shower", location: "Kovalam", date: "2027-02-14", coordinator: "Asha" };
  s.rows = rowsFromParsed(parseList(LIST));
  return s;
}

describe("vendor manager", () => {
  it("reads the team's pasted list: quantities, the vendor line and guessed categories", () => {
    const p = parseList(LIST);
    expect(p.map((x) => [x.qty, x.item, x.vendor, x.cat])).toEqual([
      [5, "Bridal SHower Long Table", "", "vendors"],
      [30, "Cross back", "", "vendors"],
      [1, "Tier Cake", "", "catering"],
      [null, "Professional EMCEE", "", "entertainment"],
      [null, "Professional DJ", "", "entertainment"],
      [3, "Hostess", "", "hostesses"],
      [2, "Cordless", "Swathi Sounds", "sound"],
      [null, "DJ config", "Swathi Sounds", "sound"],
      [2, "Single Tops", "", "sound"],
      [2, "Single Base", "", "sound"],
      [3, "Cordless", "", "sound"],
    ]);
    expect(parseList("  \n\n")).toEqual([]);
  });

  it("logs a call on the item, and on the vendor's other open items when asked", () => {
    const s = sample();
    const cordless = s.rows.find((r) => r.requirement === "Cordless" && r.vendor)!;
    const rows = applyCall(s.rows, cordless.id, "confirmed", { by: "ravi@team", all: true, at: "2026-12-28T10:00:00Z", note: "Sending quote" });
    const swathi = rows.filter((r) => r.vendor === "Swathi Sounds");
    expect(swathi.map((r) => r.outcome)).toEqual(["confirmed", "confirmed"]);
    expect(swathi[0].log).toEqual([{ at: "2026-12-28T10:00:00Z", by: "ravi@team", outcome: "confirmed", note: "Sending quote" }]);
    const emcee = rows.find((r) => r.requirement === "Professional EMCEE")!;
    const later = applyCall(rows, emcee.id, "callback", { by: "asha@team", followUpAt: "2026-12-20" });
    const n = counts(later, "2026-12-28");
    expect(n).toMatchObject({ rows: 11, confirmed: 2, called: 3, toCall: 8, followUps: 1, overdue: 1, pending: 9 });
    expect(filterRows(later, { view: "follow-up" }).map((r) => r.requirement)).toEqual(["Professional EMCEE"]);
    expect(filterRows(later, { view: "to-call" })).toHaveLength(8);
    expect(filterRows(later, { q: "swathi" })).toHaveLength(2);
  });

  it("reads checklists saved before outcomes, and duplicates without calls", () => {
    const back = cleanSheet({
      id: "vm-1",
      event: { name: "Old" },
      rows: [
        { cat: "sound", requirement: "PA", status: "confirmed" },
        { cat: "sound", requirement: "Mics", called: "yes", status: "pending" },
        { cat: "sound", requirement: "DJ", status: "declined" },
        { cat: "sound", requirement: "Tech", qty: "x" },
        { cat: "unknown" },
      ],
    });
    expect(back?.rows.map((r) => r.outcome)).toEqual(["confirmed", "callback", "declined", ""]);
    expect(back?.rows[3]).toMatchObject({ qty: null, log: [], followUpAt: "" });
    expect(back?.event).toEqual({ name: "Old", location: "", date: "", coordinator: "" });
    const s = sample();
    s.rows = applyCall(s.rows, s.rows[0].id, "confirmed", { by: "x" });
    const copy = duplicateSheet(s);
    expect(copy.rows[0]).toMatchObject({ requirement: s.rows[0].requirement, outcome: "", log: [] });
    expect(newSheet().rows).toEqual([]);
    expect(newSheet(undefined, true).rows.length).toBeGreaterThan(VM_CATEGORIES.length);
  });

  it("exports the three columns from the outcome, with dropdowns, filters and a matching summary", async () => {
    const s = sample();
    s.rows = applyCall(s.rows, s.rows[0].id, "confirmed", { by: "x" });
    s.rows = applyCall(s.rows, s.rows[1].id, "callback", { by: "x", followUpAt: "2027-01-05", note: "after 5" });
    expect(xlColumns(s.rows[1])).toMatchObject({ called: "Yes", followUp: "Yes", status: "Pending" });
    expect(xlColumns(s.rows[1]).notes).toContain("Last call: after 5");
    expect(xlColumns(s.rows[2])).toMatchObject({ called: "No", followUp: "", status: "Pending" });
    const wb = buildVendorWorkbook(s, { company: "Parinay Weddings" }, "2026-12-28");
    const back = new ExcelJS.Workbook();
    await back.xlsx.load(await wb.xlsx.writeBuffer());
    const ws = back.getWorksheet("Checklist")!;
    expect(ws.getCell("B5").value).toBe("Bridal shower");
    expect(ws.autoFilter).toBeTruthy();
    const first = ws.getRow(HEADER_ROW + 1);
    expect([first.getCell(2).value, first.getCell(6).value, first.getCell(8).value]).toEqual(["Bridal SHower Long Table", "Yes", "Confirmed"]);
    expect(ws.getCell(HEADER_ROW + 1, 6).dataValidation).toMatchObject({ type: "list", formulae: ['"Yes,No"'] });
    const firstCat = s.rows.filter((r) => r.cat === "vendors").length;
    expect(ws.getRow(HEADER_ROW + firstCat + SPARE_ROWS).getCell(1).value).toBe(VM_CATEGORIES[0].label);
    const n = counts(s.rows);
    const results = [5, 6, 7, 8].map((r) => (ws.getCell(`H${r}`).value as ExcelJS.CellFormulaValue).result);
    expect(results).toEqual([n.contacts, n.called, n.pending, n.confirmed]);
  });
});
