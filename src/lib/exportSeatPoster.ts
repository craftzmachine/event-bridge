// The "Find your seat" poster for the entrance: the logo, the table's name and a QR code of the guests' link, on A4.
// Loaded only through `await import(...)`, like the other exports. pdfmake draws the QR code itself.
import type { Content, TDocumentDefinitions } from "pdfmake/interfaces";
import type { Brand } from "../types";
import { renderPdf } from "./exportPdf";
import { saveBlob } from "./files";

/** Pure: the poster for a table's name and its guests' link. */
export function buildSeatPoster(name: string, link: string, brand: Brand, logoPng?: string): TDocumentDefinitions {
  const ink = `#${brand.colors.ink}`;
  const accent = `#${brand.colors.accent}`;
  const centre = (text: string, fontSize: number, more: object = {}): Content => ({ text, fontSize, alignment: "center", ...more });
  return {
    pageSize: "A4",
    pageMargins: [60, 64, 60, 60],
    info: { title: `Find your seat${name ? ` - ${name}` : ""}`, author: brand.company },
    defaultStyle: { font: "Roboto", color: ink },
    background: () => ({
      canvas: [
        { type: "rect", x: 26, y: 26, w: 543, h: 790, lineWidth: 1.6, lineColor: accent },
        { type: "rect", x: 33, y: 33, w: 529, h: 776, lineWidth: 0.6, lineColor: accent },
      ],
    }),
    content: [
      logoPng ? { image: `data:image/png;base64,${logoPng}`, fit: [150, 110], alignment: "center" } : centre(brand.company, 20),
      ...(name ? [centre(name, 24, { color: accent, margin: [0, 26, 0, 0] })] : []),
      centre("Find your seat", 50, { margin: [0, name ? 6 : 34, 0, 30] }),
      // black on white with a clear edge, so any phone reads it from a distance
      { qr: link, fit: 300, eccLevel: "M", foreground: "#000000", background: "#ffffff", alignment: "center" },
      centre("Scan with your phone's camera", 20, { margin: [0, 32, 0, 6] }),
      centre("Type your name, and your chair lights up", 15),
    ],
  };
}

export async function downloadSeatPoster(name: string, link: string, brand: Brand) {
  const blob = await renderPdf(brand, (logo) => buildSeatPoster(name, link, brand, logo));
  saveBlob(blob, `${(name || "Food seating").replace(/[^\p{L}\p{N}]+/gu, "_")}_Find_your_seat.pdf`);
}
