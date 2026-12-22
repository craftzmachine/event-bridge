// Keeps Event Flow standalone: it imports nothing from the app, the app imports only its two public files, and it
// runs with no host at all.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import EventFlowApp from "./EventFlowApp";

const SRC = resolve("src");
const HOME = join(SRC, "eventflow");
const files = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((f) => /\.tsx?$/.test(f))
  .map((f) => join(SRC, f));
const inside = (f: string) => !relative(HOME, f).startsWith("..");
const importsOf = (f: string) => [...readFileSync(f, "utf8").matchAll(/(?:from|import)\s*\(?\s*"([^"]+)"/g)].map((m) => m[1]);

describe("Event Flow's boundary", () => {
  it("imports only React and its own files", () => {
    const own = files.filter((f) => inside(f) && !f.endsWith(".test.ts"));
    expect(own.length).toBeGreaterThan(10);
    const leaks = own.flatMap((f) => importsOf(f).filter((i) => (i.startsWith(".") ? !inside(resolve(dirname(f), i)) : i !== "react" && i !== "react-dom")).map((i) => `${relative(SRC, f)} → ${i}`));
    expect(leaks).toEqual([]);
  });

  it("is reached only through its public files", () => {
    const allowed = [HOME, join(HOME, "index"), join(HOME, "EventFlowApp")];
    const deep = files
      .filter((f) => !inside(f))
      .flatMap((f) => importsOf(f).filter((i) => i.startsWith(".")).map((i) => resolve(dirname(f), i)).filter((i) => inside(i) && !allowed.includes(i)).map((i) => `${relative(SRC, f)} → ${relative(SRC, i)}`));
    expect(deep).toEqual([]);
  });

  it("runs without a host", () => {
    expect(renderToStaticMarkup(createElement(EventFlowApp))).toContain("New flow");
  });
});
