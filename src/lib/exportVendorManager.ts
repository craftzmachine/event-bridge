// The Vendor Manager checklist as an Excel workbook to share with colleagues: event details, a summary that
// recalculates, one filterable table with Yes/No and status dropdowns, and a per-category sheet. Loaded only through
// `await import("./exportVendorManager")`, like the other exports, so ExcelJS stays lazy. `buildVendorWorkbook` is pure.
import ExcelJS from "exceljs";
import type { Brand } from "../types";
import { counts, needsFollowUp, summary, VM_CATEGORIES, type VmCatId, type VmRow, type VmSheet } from "./vendorManager";

/** the Confirmation dropdown; Tentative is offered for colleagues editing the file */
export const XL_STATUSES = ["Pending", "Tentative", "Confirmed", "Declined"];
import { saveBlob } from "./files";
import { formatDate, safeFilePart, todayISO } from "./format";

/** blank rows left under each category for the team to fill in */
export const SPARE_ROWS = 3;
/** more blank rows at the end that still have the dropdowns and count in the summary */
export const EXTRA_ROWS = 40;
export const HEADER_ROW = 11;

// a fixed, quiet palette (slate and teal with soft category tints), so the sheet looks the same wherever it opens
const NAVY = "FF1F3A4D";
const TEAL = "FF2F7F86";
const INK = "FF26313A";
const MUTED = "FF7A8691";
const LINE = "FFD5DDE3";
const WASH = "FFF4F7F9";
const OK = "FFDFF1E4";
const OK_INK = "FF1F6B3A";
const WARN = "FFFCEFD6";
const WARN_INK = "FF8A5A00";
const BAD = "FFF8DEDC";
const BAD_INK = "FF9A2A22";
const TINTS: Record<VmCatId, string> = {
  vendors: "FFE6EEF6",
  hostesses: "FFF6E8EF",
  lighting: "FFFBF3DC",
  sound: "FFE5F1F1",
  stage: "FFEFE9F6",
  entertainment: "FFFBEAE2",
  catering: "FFEAF4E4",
  security: "FFF6E4E4",
  transport: "FFE8ECF0",
  power: "FFF3F0E2",
};

export const COLUMNS = [
  { key: "section", header: "Section", width: 24 },
  { key: "requirement", header: "Category / Requirement", width: 34 },
  { key: "qty", header: "Number Required", width: 11 },
  { key: "vendor", header: "Vendor / Contact Name", width: 26 },
  { key: "phone", header: "Phone Number", width: 16 },
  { key: "called", header: "Called? (Yes / No)", width: 12 },
  { key: "followUp", header: "Follow-up Required?", width: 12 },
  { key: "status", header: "Confirmation Status", width: 15 },
  { key: "assignee", header: "Assigned Team Member", width: 20 },
  { key: "notes", header: "Notes", width: 40 },
] as const;

const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const thin: Partial<ExcelJS.Border> = { style: "thin", color: { argb: LINE } };
const box = { top: thin, left: thin, bottom: thin, right: thin };
/** the workbook's three columns, worked out from the one call outcome */
export function xlColumns(r: VmRow): { called: string; followUp: string; status: string; notes: string } {
  const last = r.log[r.log.length - 1];
  const notes = [r.notes.trim(), needsFollowUp(r) && r.followUpAt ? `Follow up ${formatDate(r.followUpAt)}` : "", last?.note ? `Last call: ${last.note}` : ""].filter(Boolean).join(" · ");
  return {
    called: r.outcome ? "Yes" : "No",
    followUp: needsFollowUp(r) ? "Yes" : r.outcome ? "No" : "",
    status: r.outcome === "confirmed" ? "Confirmed" : r.outcome === "declined" ? "Declined" : "Pending",
    notes,
  };
}
const isoDate = (d: string) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
};

export function buildVendorWorkbook(sheet: VmSheet, brand: Pick<Brand, "company">, dated = todayISO()): ExcelJS.Workbook {
  const wb = new ExcelJS.Workbook();
  wb.creator = brand.company;
  const ws = wb.addWorksheet("Checklist", { properties: { defaultRowHeight: 20 } });
  ws.columns = COLUMNS.map((c) => ({ key: c.key, width: c.width }));
  const all = summary(sheet);

  // title band
  ws.mergeCells("A1:J1");
  const t = ws.getCell("A1");
  t.value = "Event Vendor Coordination Checklist";
  t.font = { name: "Calibri", size: 18, bold: true, color: { argb: "FFFFFFFF" } };
  t.fill = fill(NAVY);
  t.alignment = { vertical: "middle", indent: 1 };
  ws.getRow(1).height = 34;
  ws.mergeCells("A2:J2");
  const sub = ws.getCell("A2");
  sub.value = `${brand.company} · Prepared ${formatDate(dated)} · Pick Yes / No and the status from each cell's list; use the filter arrows to find what's pending.`;
  sub.font = { size: 10, color: { argb: "FFFFFFFF" } };
  sub.fill = fill(TEAL);
  sub.alignment = { vertical: "middle", indent: 1 };
  ws.getRow(2).height = 22;

  // event details (left) and summary (right)
  const heading = (ref: string, text: string) => {
    ws.mergeCells(ref);
    const c = ws.getCell(ref.split(":")[0]);
    c.value = text;
    c.font = { bold: true, size: 11, color: { argb: NAVY } };
    c.border = { bottom: { style: "medium", color: { argb: TEAL } } };
  };
  heading("A4:D4", "Event details");
  heading("F4:H4", "Summary");
  const details: [string, ExcelJS.CellValue][] = [
    ["Event name", sheet.event.name],
    ["Location", sheet.event.location],
    ["Date", isoDate(sheet.event.date) ?? ""],
    ["Coordinator", sheet.event.coordinator],
  ];
  details.forEach(([label, value], i) => {
    const r = 5 + i;
    const l = ws.getCell(`A${r}`);
    l.value = label;
    l.font = { bold: true, color: { argb: MUTED } };
    ws.mergeCells(`B${r}:D${r}`);
    const v = ws.getCell(`B${r}`);
    v.value = value;
    v.font = { color: { argb: INK }, size: 11 };
    v.fill = fill(WASH);
    v.border = box;
    if (value instanceof Date) v.numFmt = "dd mmm yyyy";
  });

  const first = HEADER_ROW + 1;
  // every category's rows, then its spare rows; the Section column is filled on all of them so filters work
  const entries: { cat: VmCatId; data: VmRow | null }[] = VM_CATEGORIES.flatMap((cat) => [
    ...sheet.rows.filter((r) => r.cat === cat.id).map((data) => ({ cat: cat.id, data })),
    ...Array.from({ length: SPARE_ROWS }, () => ({ cat: cat.id, data: null })),
  ]);
  const lastFilled = first + entries.length - 1;
  const last = lastFilled + EXTRA_ROWS;
  const col = (letter: string) => `$${letter}$${first}:$${letter}$${last}`;

  const totals: [string, string, number, string][] = [
    ["Total contacts", `SUMPRODUCT(--((LEN(${col("D")})+LEN(${col("E")}))>0))`, all.contacts, NAVY],
    ["Called", `COUNTIF(${col("F")},"Yes")`, all.called, OK_INK],
    ["Pending", `COUNTIF(${col("H")},"Pending")+COUNTIF(${col("H")},"Tentative")`, all.pending, WARN_INK],
    ["Confirmed", `COUNTIF(${col("H")},"Confirmed")`, all.confirmed, OK_INK],
  ];
  totals.forEach(([label, formula, result, colour], i) => {
    const r = 5 + i;
    ws.mergeCells(`F${r}:G${r}`);
    const l = ws.getCell(`F${r}`);
    l.value = label;
    l.font = { bold: true, color: { argb: MUTED } };
    const v = ws.getCell(`H${r}`);
    v.value = { formula, result };
    v.font = { bold: true, size: 13, color: { argb: colour } };
    v.alignment = { horizontal: "center" };
    v.fill = fill(WASH);
    v.border = box;
  });

  // the table
  const head = ws.getRow(HEADER_ROW);
  COLUMNS.forEach((c, i) => {
    const cell = head.getCell(i + 1);
    cell.value = c.header;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = fill(NAVY);
    cell.alignment = { vertical: "middle", horizontal: i === 2 ? "center" : "left", wrapText: true, indent: i === 2 ? 0 : 1 };
    cell.border = { ...box, bottom: { style: "medium", color: { argb: TEAL } } };
  });
  head.height = 34;

  entries.forEach(({ cat, data }, i) => {
    const r = first + i;
    const row = ws.getRow(r);
    const isFirst = i === 0 || entries[i - 1].cat !== cat;
    const label = VM_CATEGORIES.find((c) => c.id === cat)!.label;
    row.getCell(1).value = label;
    row.getCell(1).font = isFirst ? { bold: true, color: { argb: NAVY }, size: 10 } : { color: { argb: MUTED }, size: 9 };
    if (data) {
      row.getCell(2).value = data.requirement;
      row.getCell(3).value = data.qty ?? null;
      row.getCell(4).value = data.vendor;
      row.getCell(5).value = data.phone;
      const x = xlColumns(data);
      row.getCell(6).value = x.called;
      row.getCell(7).value = x.followUp;
      row.getCell(8).value = x.status;
      row.getCell(9).value = data.assignee;
      row.getCell(10).value = x.notes;
    }
    for (let c = 1; c <= COLUMNS.length; c++) {
      const cell = row.getCell(c);
      cell.fill = fill(c === 1 ? TINTS[cat] : i % 2 ? WASH : "FFFFFFFF");
      cell.border = isFirst ? { ...box, top: { style: "medium", color: { argb: TEAL } } } : box;
      cell.alignment = { vertical: "top", wrapText: c === 2 || c === 10, horizontal: c === 3 || (c >= 6 && c <= 8) ? "center" : "left" };
      if (c > 1) cell.font = { color: { argb: INK }, size: 10 };
    }
    row.getCell(5).numFmt = "@";
  });

  // dropdowns and a whole-number check, on the filled rows and the extra ones below
  for (let r = first; r <= last; r++) {
    const list = (c: number, values: string[], title: string) => {
      ws.getCell(r, c).dataValidation = { type: "list", allowBlank: true, formulae: [`"${values.join(",")}"`], showErrorMessage: true, errorTitle: title, error: `Pick ${values.join(", ")}.` };
    };
    list(6, ["Yes", "No"], "Called?");
    list(7, ["Yes", "No"], "Follow-up required?");
    list(8, XL_STATUSES, "Confirmation status");
    ws.getCell(r, 3).dataValidation = { type: "whole", operator: "greaterThanOrEqual", allowBlank: true, formulae: [0], showErrorMessage: true, errorTitle: "Number required", error: "Enter a whole number, or leave it blank." };
    if (r > lastFilled) ws.getCell(r, 5).numFmt = "@";
  }

  const tint = (ref: string, value: string, bg: string, ink: string) =>
    ws.addConditionalFormatting({
      ref,
      rules: [{ type: "cellIs", operator: "equal", formulae: [`"${value}"`], priority: 1, style: { fill: { type: "pattern", pattern: "solid", bgColor: { argb: bg } }, font: { color: { argb: ink }, bold: true } } }],
    });
  const range = (c: string) => `${c}${first}:${c}${last}`;
  tint(range("F"), "Yes", OK, OK_INK);
  tint(range("F"), "No", BAD, BAD_INK);
  tint(range("G"), "Yes", WARN, WARN_INK);
  tint(range("H"), "Confirmed", OK, OK_INK);
  tint(range("H"), "Pending", WARN, WARN_INK);
  tint(range("H"), "Tentative", WARN, WARN_INK);
  tint(range("H"), "Declined", BAD, BAD_INK);

  ws.autoFilter = { from: { row: HEADER_ROW, column: 1 }, to: { row: last, column: COLUMNS.length } };
  ws.views = [{ state: "frozen", ySplit: HEADER_ROW, xSplit: 2, showGridLines: false }];
  ws.pageSetup = { orientation: "landscape", paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } };
  ws.pageSetup.printTitlesRow = `${HEADER_ROW}:${HEADER_ROW}`;
  ws.headerFooter.oddFooter = `&L${brand.company} · Vendor coordination&RPage &P of &N`;

  // per category, counted from the checklist so it stays right as the team edits
  const bc = wb.addWorksheet("By category");
  bc.columns = [{ width: 38 }, { width: 14 }, { width: 12 }, { width: 10 }, { width: 10 }, { width: 12 }, { width: 13 }];
  const bh = bc.getRow(1);
  ["Category", "Requirements", "Contacts", "Called", "Pending", "Confirmed", "Follow-ups"].forEach((h, i) => {
    const c = bh.getCell(i + 1);
    c.value = h;
    c.font = { bold: true, color: { argb: "FFFFFFFF" } };
    c.fill = fill(NAVY);
    c.border = box;
  });
  const ref = (c: string) => `Checklist!${col(c)}`;
  all.byCat.forEach(({ cat, counts: n }, i) => {
    const r = bc.getRow(2 + i);
    const a = `$A${2 + i}`;
    const reqs = sheet.rows.filter((x) => x.cat === cat.id && x.requirement.trim()).length;
    r.getCell(1).value = cat.label;
    r.getCell(1).fill = fill(TINTS[cat.id]);
    r.getCell(2).value = { formula: `COUNTIFS(${ref("A")},${a},${ref("B")},"<>")`, result: reqs };
    r.getCell(3).value = { formula: `SUMPRODUCT((${ref("A")}=${a})*((LEN(${ref("D")})+LEN(${ref("E")}))>0))`, result: n.contacts };
    r.getCell(4).value = { formula: `COUNTIFS(${ref("A")},${a},${ref("F")},"Yes")`, result: n.called };
    r.getCell(5).value = { formula: `COUNTIFS(${ref("A")},${a},${ref("H")},"Pending")+COUNTIFS(${ref("A")},${a},${ref("H")},"Tentative")`, result: n.pending };
    r.getCell(6).value = { formula: `COUNTIFS(${ref("A")},${a},${ref("H")},"Confirmed")`, result: n.confirmed };
    r.getCell(7).value = { formula: `COUNTIFS(${ref("A")},${a},${ref("G")},"Yes")`, result: n.followUps };
    for (let c = 1; c <= 7; c++) {
      r.getCell(c).border = box;
      if (c > 1) r.getCell(c).alignment = { horizontal: "center" };
    }
  });
  const tr = bc.getRow(2 + VM_CATEGORIES.length);
  const end = 1 + VM_CATEGORIES.length;
  const tot = counts(sheet.rows);
  const results = [sheet.rows.filter((x) => x.requirement.trim()).length, tot.contacts, tot.called, tot.pending, tot.confirmed, tot.followUps];
  tr.getCell(1).value = "Total";
  "BCDEFG".split("").forEach((c, i) => {
    tr.getCell(i + 2).value = { formula: `SUM(${c}2:${c}${end})`, result: results[i] };
    tr.getCell(i + 2).alignment = { horizontal: "center" };
  });
  for (let c = 1; c <= 7; c++) {
    tr.getCell(c).font = { bold: true, color: { argb: NAVY } };
    tr.getCell(c).border = { ...box, top: { style: "medium", color: { argb: TEAL } } };
  }
  bc.views = [{ state: "frozen", ySplit: 1, showGridLines: false }];

  return wb;
}

export async function downloadVendorWorkbook(sheet: VmSheet, brand: Pick<Brand, "company">) {
  const buf = await buildVendorWorkbook(sheet, brand).xlsx.writeBuffer();
  const name = `Vendor_Checklist_${safeFilePart(sheet.event.name) || "event"}${sheet.event.date ? `_${sheet.event.date}` : ""}.xlsx`;
  saveBlob(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), name);
}
