import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { chosen, cleanPicks, itemsOf, picksText, validateExperiences, type ExperienceCollection } from "./experience";
import { cleanPicks as serverCleanPicks } from "../../server/experience";

const c: ExperienceCollection = JSON.parse(readFileSync("public/config/experiences.json", "utf8"));

describe("the Experience Collection", () => {
  it("ships the brochure: 55 experiences in 7 chapters, each photo on disk", () => {
    expect(validateExperiences(c)).toEqual([]);
    expect(c.items).toHaveLength(55);
    expect(c.chapters.map((ch) => `${ch.name} ${itemsOf(c, ch.id).length}`)).toEqual(["Adorn 9", "Grace 6", "Essence 8", "Inscribe 10", "Craft 7", "Style 6", "Remember 9"]);
    expect(c.items.map((i) => i.no)).toEqual(c.items.map((_, k) => k + 1));
    const photos = [c.cover, c.crest, ...c.intro.photos, ...c.chapters.map((ch) => ch.photo), ...c.items.flatMap((i) => i.photos)];
    expect(photos.filter((p) => !existsSync(`public/${p}`))).toEqual([]);
  });

  it("cleans picks the same way in the browser and on the server", () => {
    const raw = { "charm-bar": { on: true, comment: " Gold\u0007 " }, "tarot-reader": { on: false }, "Bad!": { on: true }, "tuck-shop": { on: "yes", comment: "x".repeat(600) } };
    expect(cleanPicks(raw)).toEqual({ "charm-bar": { on: true, comment: "Gold" }, "tuck-shop": { on: false, comment: "x".repeat(500) } });
    expect(serverCleanPicks(raw)).toEqual(cleanPicks(raw));
  });

  it("lists the client's choices in brochure order, ignoring unknown ids", () => {
    const picks = { "tuck-shop": { on: true }, "charm-bar": { on: true, comment: "Gold only" }, "no-such-thing": { on: true } };
    expect(chosen(c, picks).map(({ item }) => item.id)).toEqual(["charm-bar", "tuck-shop"]);
    expect(picksText(c, "Ms. Nair", picks)).toContain("No. 01 The Charm Bar — Gold only");
  });
});
