import { createRequire } from "node:module";

const { PDFDict, PDFDocument, PDFName, StandardFonts } = createRequire(import.meta.url)(
  "pdf-lib",
) as typeof import("pdf-lib");

const starts = new Set([
  1, 89, 102, 122, 131, 144, 163, 280, 310, 366, 377, 399, 426, 432, 463, 470, 493,
]);

/** Original synthetic text, with a Unicode map for the edition's generic heading. */
export async function golitsynskyFixture(role: "exercises" | "keys") {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const cmap = `/CIDInit /ProcSet findresource begin
12 dict begin begincmap
/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
/CMapName /Synthetic def /CMapType 2 def
1 begincodespacerange <00> <FF> endcodespacerange
2 beginbfrange <00> <40> <0000> <49> <FF> <0049> endbfrange
8 beginbfchar
<41> <0423> <42> <043F> <43> <0440> <44> <0430>
<45> <0436> <46> <043D> <47> <0435> <48> <0438>
endbfchar
endcmap CMapName currentdict /CMap defineresource pop end end`;
  const first = role === "exercises" ? 6 : 4;
  const last = role === "exercises" ? 451 : 281;
  const byPage = new Map<number, number[]>();
  for (let id = 1; id <= 567; id++) {
    const page = first + Math.floor(((id - 1) * (last - first + 1)) / 567);
    byPage.set(page, [...(byPage.get(page) ?? []), id]);
  }
  for (let number = 1; number <= last; number++) {
    const page = pdf.addPage([400, 567]);
    let y = 467;
    const draw = (text: string, size: number) => {
      page.drawText(text, { x: 40, y, size, font });
      y -= 16;
    };
    for (const id of byPage.get(number) ?? []) {
      if (starts.has(id)) draw(`unit ${id}`, 18);
      draw(`ABCDEFGFHG ${id}`, 11);
      if (role === "exercises") draw("choose a word", 10.5);
      draw(role === "exercises" ? "1. a ___ 2. a ___" : "1. cat 2. dog", 10.5);
    }
  }
  await font.embed();
  pdf.context
    .lookup(font.ref, PDFDict)
    .set(PDFName.of("ToUnicode"), pdf.context.register(pdf.context.flateStream(cmap)));
  return new Uint8Array(await pdf.save());
}
