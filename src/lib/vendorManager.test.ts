import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { cleanSheet, counts, duplicateSheet, filterRows, newSheet, summary, VM_CATEGORIES, type VmSheet } from "./vendorManager";
import { buildVendorWorkbook, HEADER_ROW, SPARE_ROWS } from "./exportVendorManager";

function sample(): VmSheet {
  const s = newSheet("2026-12-28T00:00:00.000Z");
  s.event = { name: "Menon wedding", location: "Kovalam", date: "2027-02-12", coordinator: "Asha" };
  const [a, b, c] = s.rows;
  Object.assign(a, { vendor: "Bloom & Co", phone: "98470 00000", called: "yes", status: "confirmed", assignee: "Ravi" });
  Object.assign(b, { vendor: "Rent-All", called: "yes", followUp: "yes", status: "tentative" });
  Object.assign(c, { called: "no", status: "declined", notes: "too far" });
  return s;
}

describe("vendor manager", () => {
  it("starts with every category, blank quantities and contacts", () => {
    const s = newSheet();
    expect(new Set(s.rows.map((r) => r.cat))).toEqual(new Set(VM_CATEGORIES.map((c) => c.id)));
    expect(s.rows.every((r) => r.qty === null && !r.vendor && !r.phone && r.status === "pending")).toBe(true);
  });

  it("counts contacts, calls, pending and confirmed", () => {
    const s = sample();
    const n = counts(s.rows);
    expect(n).toMatchObject({ contacts: 2, called: 2, confirmed: 1, declined: 1, followUps: 1 });
    expect(n.pending).toBe(s.rows.length - 2); // tentative counts as pending; confirmed and declined don't
    expect(summary(s).byCat[0].counts.confirmed).toBe(1);
  });

  it("filters by view, team member and words", () => {
    const s = sample();
    expect(filterRows(s.rows, { view: "follow-up" }).map((r) => r.vendor)).toEqual(["Rent-All"]);
    expect(filterRows(s.rows, { assignee: "ravi" })).toHaveLength(1);
    expect(filterRows(s.rows, { view: "not-called" })).toHaveLength(s.rows.length - 2);
    expect(filterRows(s.rows, { q: "too far" })).toHaveLength(1);
  });

  it("reads old or damaged saves, and duplicates without calls or confirmations", () => {
    const back = cleanSheet({ id: "vm-1", rows: [{ cat: "sound", requirement: "PA", qty: "x", status: "nope" }, { cat: "unknown" }] });
    expect(back?.rows).toHaveLength(1);
    expect(back?.rows[0]).toMatchObject({ qty: null, status: "pending", called: "", vendor: "" });
    expect(back?.event).toEqual({ name: "", location: "", date: "", coordinator: "" });
    const copy = duplicateSheet(sample());
    expect(copy.rows[0]).toMatchObject({ vendor: "Bloom & Co", called: "", status: "pending" });
    expect(copy.event.date).toBe("");
  });

  it("exports a workbook with dropdowns, filters and a summary that matches", async () => {
    const s = sample();
    const wb = buildVendorWorkbook(s, { company: "Parinay Weddings" }, "2026-12-28");
    const back = new ExcelJS.Workbook();
    await back.xlsx.load(await wb.xlsx.writeBuffer());
    const ws = back.getWorksheet("Checklist")!;
    expect(ws.getCell("B5").value).toBe("Menon wedding");
    expect(ws.autoFilter).toBeTruthy();
    expect(ws.getRow(HEADER_ROW).getCell(2).value).toBe("Category / Requirement");
    const first = ws.getRow(HEADER_ROW + 1);
    expect(first.getCell(4).value).toBe("Bloom & Co");
    expect(first.getCell(6).value).toBe("Yes");
    expect(first.getCell(8).value).toBe("Confirmed");
    expect(ws.getCell(HEADER_ROW + 1, 6).dataValidation).toMatchObject({ type: "list", formulae: ['"Yes,No"'] });
    expect(ws.getCell(HEADER_ROW + 1, 8).dataValidation?.formulae?.[0]).toContain("Confirmed");
    // a spare row after the first category still has its section, for filtering
    const firstCat = s.rows.filter((r) => r.cat === "vendors").length;
    expect(ws.getRow(HEADER_ROW + firstCat + SPARE_ROWS).getCell(1).value).toBe(VM_CATEGORIES[0].label);
    const n = counts(s.rows);
    const results = [5, 6, 7, 8].map((r) => (ws.getCell(`H${r}`).value as ExcelJS.CellFormulaValue).result);
    expect(results).toEqual([n.contacts, n.called, n.pending, n.confirmed]);
    expect(back.getWorksheet("By category")!.rowCount).toBe(VM_CATEGORIES.length + 2);
  });
});
