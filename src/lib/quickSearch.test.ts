import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Brand } from "../types";
import { buildIndex, rank } from "./quickSearch";
import { newProposal } from "../state/proposals";
import { newPlan } from "./floorPlans";

const brand = JSON.parse(readFileSync("public/config/brand.json", "utf8")) as Brand;

describe("quick search", () => {
  const wedding = newProposal(brand, []);
  wedding.client = { ...wedding.client, name: "Anjali Menon", venue: "Taj Green Cove", dates: ["2027-02-12"], date: "2027-02-12" };
  const draft = newProposal(brand, [wedding.ref]);
  draft.client = { ...draft.client, name: "Rahul Iyer" };
  const index = buildIndex({
    proposals: [wedding, draft],
    vendors: [{ id: "v1", name: "Menon Florists", category: "florist", tags: [] } as never],
    plans: [newPlan("Leela ballroom", "The Leela")],
  });

  it("indexes apps, weddings (dated), draft proposals, vendors and plans", () => {
    expect(index.find((i) => i.title === "Anjali Menon")).toMatchObject({ kind: "wedding", href: `#/events/${wedding.id}` });
    expect(index.find((i) => i.title === "Rahul Iyer")).toMatchObject({ kind: "proposal", openId: draft.id });
    expect(index.some((i) => i.kind === "plan" && i.title === "Leela ballroom")).toBe(true);
  });

  it("ranks by every word, title starts first, and shows apps for an empty query", () => {
    expect(rank(index, "").map((i) => i.kind).join(",")).toMatch(/^(app,)+(action,)*action$/);
    expect(rank(index, "add enquiry")[0]).toMatchObject({ kind: "action", href: "#/crm?new" });
    expect(rank(index, "menon").map((i) => i.title)).toEqual(["Menon Florists", "Anjali Menon"]);
    expect(rank(index, "taj anjali").map((i) => i.title)).toEqual(["Anjali Menon"]);
    expect(rank(index, "exp")[0]).toMatchObject({ kind: "app", title: "Expenses" });
    expect(rank(index, "zzz")).toEqual([]);
  });
});
