import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gamesOf, validateGames, type GameCollection } from "./games";
import { PICK_ID, chosen, picksText } from "./experience";

const c: GameCollection = JSON.parse(readFileSync("public/config/games.json", "utf8"));

describe("the shower games", () => {
  it("ships the brochure: 31 games in 5 chapters, numbered in order", () => {
    expect(validateGames(c)).toEqual([]);
    expect(c.chapters.map((ch) => `${ch.name} ${gamesOf(c, ch.id).length}`)).toEqual([
      "Break the Ice 4",
      "Who Knows the Couple? 8",
      "Laugh-Out-Loud Team Games 5",
      "Table Games & Printables 7",
      "Keepsake Moments 7",
    ]);
    expect(c.items.map((g) => g.no)).toEqual(c.items.map((_, k) => k + 1));
    expect(c.items.every((g) => PICK_ID.test(g.id) && g.steps.length === 3)).toBe(true);
    expect(c.items.filter((g) => g.fav).map((g) => g.no)).toEqual([1, 5, 13, 19, 25]);
    expect(c.chapters.reduce((n, ch) => n + ch.pick, 0)).toBe(6);
  });

  it("lists picks and their text like the Experience Collection", () => {
    const picks = { "mystery-masala": { on: true, comment: "Kerala spices" }, "dont-say-bride": { on: true } };
    expect(chosen(c, picks).map(({ item }) => item.no)).toEqual([1, 19]);
    expect(picksText(c, "Ms. Nair", picks, "game")).toContain("2 games chosen");
  });
});
