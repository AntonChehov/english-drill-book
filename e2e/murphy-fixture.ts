import { createRequire } from "node:module";
import type { MurphyProfile } from "../src/domain/books/murphy/profiles";

const { PDFDocument, StandardFonts } = createRequire(import.meta.url)(
  "pdf-lib",
) as typeof import("pdf-lib");

export async function murphyFixture(
  profile: MurphyProfile,
  shifts: {
    beforeUnits?: number;
    afterUnit?: number;
    betweenUnits?: number;
    beforeKeys?: number;
    unnumberedFirstKey?: boolean;
    missingFirstAnswer?: boolean;
    duplicateUnit2?: boolean;
    vectorFirstBlank?: boolean;
    splitFirstMarkers?: boolean;
    unansweredFirstItem?: boolean;
    missingFirstPrompts?: boolean;
  } = {},
) {
  const document = await PDFDocument.create();
  const font = await document.embedFont(StandardFonts.Helvetica);
  const height = 1023.75;
  const last = profile.id === "essential-4" ? 294 : 364;
  const beforeUnits = shifts.beforeUnits ?? 0;
  const afterUnit = shifts.afterUnit ?? 1;
  const betweenUnits = shifts.betweenUnits ?? 0;
  const beforeKeys = shifts.beforeKeys ?? 0;
  const pages = Array.from(
    { length: last + beforeUnits + betweenUnits + beforeKeys + Number(!!shifts.duplicateUnit2) },
    () => document.addPage([768, height]),
  );
  const physicalPage = (page: number) =>
    page +
    beforeUnits +
    (page > 2 && shifts.duplicateUnit2 ? 1 : 0) +
    (page > 2 * afterUnit + 1 ? betweenUnits : 0) +
    (page >= profile.keyFrom ? beforeKeys : 0);
  const draw = (page: number, text: string, x: number, y: number, size = 11) =>
    pages[physicalPage(page) - 1]!.drawText(text, { x, y: height - y, size, font });
  if (shifts.duplicateUnit2)
    pages[physicalPage(2)]!.drawText("Unit 2", { x: 112, y: height - 60, size: 29, font });
  const keys: string[] = [];
  const essential = profile.id === "essential-4";
  profile.badges.forEach((badges, index) => {
    const unit = index + 1;
    if (unit === 1 && shifts.splitFirstMarkers) {
      draw(2 * unit, "Unit", 170, 60, 29);
      draw(2 * unit, "1", 220, 60, 29);
    } else draw(2 * unit, `Unit ${unit}`, 112, 60, 29);
    badges.forEach((bottom, exercise) => {
      const page = 2 * unit + 1;
      const id = `${unit}.${exercise + 1}`;
      if (id === "1.1" && shifts.splitFirstMarkers) {
        draw(page, "1.", 98, bottom - 9);
        draw(page, "1", 112, bottom - 9);
      } else draw(page, id, 90, bottom - 9);
      draw(page, "Write the missing animal.", 125, bottom - 12);
      if (id !== "1.1" || !shifts.missingFirstPrompts) {
        if (id === "1.1" || (essential && id === "1.2")) {
          draw(
            page,
            id === "1.1" && shifts.unansweredFirstItem ? "1 A ___" : "1 A fox",
            125,
            bottom + 3,
          );
          const second = essential && id === "1.1" ? 318.4 : 125;
          const secondY = essential && id === "1.1" ? bottom + 3 : bottom + 17;
          if (id === "1.1" && shifts.vectorFirstBlank) {
            draw(page, "2 A", second, secondY);
            pages[physicalPage(page) - 1]!.drawLine({
              start: { x: second + 24, y: height - secondY - 2 },
              end: { x: second + 75, y: height - secondY - 2 },
              thickness: 1,
            });
          } else draw(page, "2 A ___", second, secondY);
          const third = essential ? (id === "1.1" ? 508.6 : 338.1) : 125;
          draw(page, "3 A ___", third, essential ? bottom + 3 : bottom + 31);
        } else {
          draw(page, "1 A ___", 125, bottom + 3);
          draw(page, "2 A ___", 125, bottom + 10);
        }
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
    if (id === "1.1" && shifts.unnumberedFirstKey) {
      draw(bookPage, "An original unnumbered note", x, y + 14);
    } else if (id === "1.1" || (essential && id === "1.2")) {
      if (id !== "1.1" || !shifts.missingFirstAnswer)
        draw(bookPage, `2 ${id === "1.1" ? "cat" : "owl"}`, x, y + 14);
      draw(
        bookPage,
        `3 ${id === "1.1" ? "dog" : "hen"}`,
        essential && id === "1.2" ? 100.7 : x,
        y + 28,
      );
    } else {
      draw(bookPage, "1 owl", x, y + 14);
      draw(bookPage, "2 hen", x, y + 28);
    }
  });
  return document.save();
}
