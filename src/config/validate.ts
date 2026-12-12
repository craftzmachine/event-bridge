import type { Brand, Catalog, ChecklistTemplate, ProposalPackage, VenueDirectory } from "../types";

/** Returns readable problems with an edited catalog.json; empty when it is fine. */
export function validateCatalog(c: unknown): string[] {
  const errs: string[] = [];
  const cat = c as Catalog;
  if (!cat || typeof cat !== "object") return ["catalog.json is not a JSON object."];
  for (const key of ["eventTypes", "ceremonyStyles", "categories", "elements"] as const) {
    if (!Array.isArray(cat[key])) errs.push(`catalog.json is missing the "${key}" list.`);
  }
  if (errs.length) return errs;

  const dupes = (list: { id: string }[], what: string) => {
    const seen = new Set<string>();
    list.forEach((x, i) => {
      if (!x || typeof x.id !== "string" || !x.id) errs.push(`${what} #${i + 1} has no "id".`);
      else if (seen.has(x.id)) errs.push(`${what} id "${x.id}" is used twice.`);
      else seen.add(x.id);
    });
    return seen;
  };
  const types = dupes(cat.eventTypes, "Event type");
  const styles = dupes(cat.ceremonyStyles, "Ceremony style");
  const cats = dupes(cat.categories, "Category");
  dupes(cat.elements, "Element");

  [...cat.eventTypes, ...cat.ceremonyStyles, ...cat.categories].forEach((x) => {
    if (x?.id && !x.label) errs.push(`"${x.id}" has no "label".`);
  });

  cat.elements.forEach((e) => {
    if (!e?.id) return;
    const at = `Element "${e.id}"`;
    if (!e.name) errs.push(`${at} has no "name".`);
    if (!cats.has(e.category)) errs.push(`${at} has unknown category "${e.category}".`);
    if (!e.unit) errs.push(`${at} has no "unit".`);
    if (typeof e.defaultQty !== "number") errs.push(`${at} needs a numeric "defaultQty".`);
    if (e.defaultPrice !== null && typeof e.defaultPrice !== "number")
      errs.push(`${at} "defaultPrice" must be a number or null (as per actuals).`);
    const tags = (list: unknown, known: Set<string>, field: string) => {
      if (!Array.isArray(list) || !list.length) return errs.push(`${at} needs a "${field}" list (use ["*"] for all).`);
      list.forEach((t) => t !== "*" && !known.has(t) && errs.push(`${at} has unknown ${field} entry "${t}".`));
    };
    tags(e.eventTypes, types, "eventTypes");
    tags(e.ceremonyStyles, styles, "ceremonyStyles");
    e.upgrades?.forEach((u) => {
      if (!u.id || !u.name || typeof u.price !== "number")
        errs.push(`${at} has an upgrade without id, name or numeric price.`);
    });
    if (e.perGuest !== undefined && !(typeof e.perGuest === "number" && e.perGuest > 0))
      errs.push(`${at} "perGuest" must be a positive number (e.g. 1 per guest, 0.1 for one per ten guests).`);
  });
  return errs;
}

export function validateVenues(v: unknown): string[] {
  const dir = v as VenueDirectory;
  if (!dir || typeof dir !== "object") return ["venues.json is not a JSON object."];
  if (!Array.isArray(dir.venueTypes)) return [`venues.json is missing the "venueTypes" list.`];
  if (!Array.isArray(dir.venues)) return [`venues.json is missing the "venues" list.`];
  const errs: string[] = [];
  const types = new Set(dir.venueTypes.map((t) => t?.id));
  const ids = new Set<string>();
  dir.venues.forEach((x, i) => {
    const at = x?.id ? `Venue "${x.id}"` : `Venue #${i + 1}`;
    if (!x?.id) errs.push(`${at} has no "id".`);
    else if (ids.has(x.id)) errs.push(`Venue id "${x.id}" is used twice.`);
    else ids.add(x.id);
    if (!x?.name) errs.push(`${at} has no "name".`);
    if (!x?.area) errs.push(`${at} has no "area".`);
    if (!types.has(x?.type)) errs.push(`${at} has unknown type "${x?.type}".`);
    if (x?.stars !== undefined && (typeof x.stars !== "number" || x.stars < 1 || x.stars > 5)) errs.push(`${at} "stars" must be 1–5.`);
    if (!Array.isArray(x?.spaces)) errs.push(`${at} needs a "spaces" list (can be empty).`);
    if (x?.photo && !x.photoIsRepresentative && !(x.photoCredit?.author && x.photoCredit?.license && x.photoCredit?.source))
      errs.push(`${at} has a photo but no "photoCredit" (author, license and source).`);
  });
  if (dir.venues.filter((x) => x?.featured).length > 1) errs.push(`Only one venue can be "featured".`);
  return errs;
}

/** packages.json: { "packages": [...] }, each with an id, a name and lines in known categories */
export function validatePackages(x: unknown, catalog: Catalog): string[] {
  const list = (x as { packages?: unknown })?.packages;
  if (!x || typeof x !== "object" || !Array.isArray(list)) return [`packages.json needs a "packages" list (it can be empty).`];
  const errs: string[] = [];
  const cats = new Set(catalog.categories.map((c) => c.id));
  const ids = new Set<string>();
  (list as ProposalPackage[]).forEach((pk, i) => {
    const at = pk?.id ? `Package "${pk.id}"` : `Package #${i + 1}`;
    if (!pk?.id) errs.push(`${at} has no "id".`);
    else if (ids.has(pk.id)) errs.push(`Package id "${pk.id}" is used twice.`);
    else ids.add(pk.id);
    if (!pk?.name) errs.push(`${at} has no "name".`);
    if (!Array.isArray(pk?.lines) || !pk.lines.length) return errs.push(`${at} needs a "lines" list.`);
    pk.lines.forEach((l, j) => {
      if (!l?.name || typeof l.qty !== "number" || (l.rate !== null && typeof l.rate !== "number"))
        errs.push(`${at} line ${j + 1} needs a "name", a numeric "qty" and a numeric "rate" (or null).`);
      else if (!cats.has(l.category)) errs.push(`${at} line "${l.name}" has unknown category "${l.category}".`);
    });
  });
  return errs;
}

/** checklists.json: { "items": [{ id, title, offsetDays, owner: "team" | "client", eventTypes?, ceremonyStyles? }] } */
export function validateChecklists(x: unknown): string[] {
  const list = (x as { items?: unknown })?.items;
  if (!x || typeof x !== "object" || !Array.isArray(list)) return [`checklists.json needs an "items" list.`];
  const errs: string[] = [];
  const ids = new Set<string>();
  (list as ChecklistTemplate[]).forEach((t, i) => {
    const at = t?.id ? `Checklist task "${t.id}"` : `Checklist task #${i + 1}`;
    if (!t?.id) errs.push(`${at} has no "id".`);
    else if (ids.has(t.id)) errs.push(`Checklist task id "${t.id}" is used twice.`);
    else ids.add(t.id);
    if (!t?.title) errs.push(`${at} has no "title".`);
    if (typeof t?.offsetDays !== "number" || !Number.isInteger(t.offsetDays)) errs.push(`${at} needs "offsetDays", whole days before the first event date (negative for after).`);
    if (t?.owner !== "team" && t?.owner !== "client") errs.push(`${at} needs "owner": "team" or "client".`);
    for (const k of ["eventTypes", "ceremonyStyles"] as const)
      if (t?.[k] !== undefined && (!Array.isArray(t[k]) || t[k]!.some((v) => typeof v !== "string"))) errs.push(`${at} "${k}" must be a list of ids.`);
  });
  return errs;
}

export function validateBrand(b: unknown): string[] {
  const brand = b as Brand;
  if (!brand || typeof brand !== "object") return ["brand.json is not a JSON object."];
  const errs: string[] = [];
  for (const key of ["company", "phone", "email"] as const)
    if (!brand[key]) errs.push(`brand.json is missing "${key}".`);
  if (typeof brand.coordinationPct !== "number") errs.push(`brand.json "coordinationPct" must be a number.`);
  if (typeof brand.gstPct !== "number") errs.push(`brand.json "gstPct" must be a number.`);
  if (!Array.isArray(brand.terms)) errs.push(`brand.json "terms" must be a list.`);
  if (brand.paymentPlan !== undefined) {
    const plan = brand.paymentPlan;
    if (!Array.isArray(plan) || !plan.length) errs.push(`brand.json "paymentPlan" must be a list of milestones.`);
    else {
      plan.forEach((m, i) => {
        if (!m?.label || typeof m.pct !== "number" || m.pct <= 0 || (m.when !== "booking" && m.when !== "before-event"))
          errs.push(`brand.json payment milestone #${i + 1} needs a "label", a positive "pct" and "when": "booking" or "before-event".`);
      });
      const total = plan.reduce((t, m) => t + (typeof m?.pct === "number" ? m.pct : 0), 0);
      if (Math.abs(total - 100) > 0.01) errs.push(`brand.json "paymentPlan" percentages add up to ${total}%, not 100%.`);
    }
  }
  if (brand.expenseCategories !== undefined && (!Array.isArray(brand.expenseCategories) || brand.expenseCategories.some((c) => !c?.id || !c?.label)))
    errs.push(`brand.json "expenseCategories" must be a list of { "id", "label" }.`);
  if (brand.companyExpenseCategories !== undefined && (!Array.isArray(brand.companyExpenseCategories) || brand.companyExpenseCategories.some((c) => !c?.id || !c?.label)))
    errs.push(`brand.json "companyExpenseCategories" must be a list of { "id", "label" }.`);
  if (brand.advanceManagers !== undefined && (!Array.isArray(brand.advanceManagers) || brand.advanceManagers.some((m) => typeof m !== "string" || !m.includes("@"))))
    errs.push(`brand.json "advanceManagers" must be a list of sign-in email addresses.`);
  if (brand.balanceDueDays !== undefined &&!(Number.isInteger(brand.balanceDueDays) && brand.balanceDueDays >= 0))
    errs.push(`brand.json "balanceDueDays" must be a whole number of days.`);
  if (brand.reviewUrl !== undefined && !(typeof brand.reviewUrl === "string" && /^https:\/\//.test(brand.reviewUrl)))
    errs.push(`brand.json "reviewUrl" must be an https:// link.`);
  return errs;
}
