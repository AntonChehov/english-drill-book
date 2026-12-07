import { createRequire } from "node:module";
import type { MurphyProfile } from "../src/domain/books/murphy/profiles";

const { PDFDocument, StandardFonts } = createRequire(import.meta.url)(
  "pdf-lib",
) as typeof import("pdf-lib");

export async function murphyFixture(profile: MurphyProfile) {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  const height = 1023.75;
  const last = profile.id === "essential-4" ? 294 : 364;
  const pages = Array.from({ length: last }, () => document.addPage([768, height]));
  const draw = (page: number, text: string, x: number, y: number, size = 11) =>
    pages[page - 1]!.drawText(text, { x, y: height - y, size, font });
  const keys: string[] = [];
  const essential = profile.id === "essential-4";
  profile.badges.forEach((badges, index) => {
    const unit = index + 1;
    draw(2 * unit, `Unit ${unit}`, 112, 60, 29);
    badges.forEach((bottom, exercise) => {
      const page = 2 * unit + 1;
      draw(page, "Write the missing animal.", 125, bottom - 9);
      const id = `${unit}.${exercise + 1}`;
      if (id === "1.1" || (essential && id === "1.2")) {
        draw(page, "1 A fox", 125, bottom + 3);
        const second = essential && id === "1.1" ? 318.4 : 125;
        draw(page, "2 A ___", second, essential && id === "1.1" ? bottom + 3 : bottom + 17);
        const third = essential ? (id === "1.1" ? 508.6 : 338.1) : 125;
        draw(page, "3 A ___", third, essential ? bottom + 3 : bottom + 31);
      } else {
        draw(page, "1 A ___", 125, bottom + 3);
        draw(page, "2 A ___", 125, bottom + 10);
      }
      if (!profile.open.includes(id)) keys.push(id);
    });
  });
  keys.forEach((id, index) => {
    const page = Math.floor(index / 18);
    const x = profile.keyStarts[page]! + (Math.floor(index / 6) % 3) * profile.keyPitch;
    const bookPage = profile.keyFrom + page;
    const y = essential && id === "1.2" ? 174 : 90 + (index % 6) * 150;
    draw(bookPage, id, x, y);
    if (id === "1.1" || (essential && id === "1.2")) {
      draw(bookPage, "2 cat", x, y + 14);
      draw(bookPage, "3 dog", essential && id === "1.2" ? 100.7 : x, y + 28);
    } else {
      draw(bookPage, "1 cat", x, y + 14);
      draw(bookPage, "2 dog", x, y + 28);
    }
  });
  return document.save();
}
