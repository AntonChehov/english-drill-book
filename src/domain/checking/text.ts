import { MAX_ANSWER_CHARACTERS } from "../progress/attempt";
import { normaliseTextRuns, wordsOf } from "./normalise";

interface TextWord {
  readonly text: string;
  readonly kind: "same" | "missing" | "extra";
}

export interface TextResult {
  readonly verdict: "ok" | "bad";
  readonly words: readonly TextWord[];
}

interface Edge {
  readonly to: number;
  readonly forms: readonly string[];
  readonly word: number;
  readonly part: string;
  readonly expanded: boolean;
}

interface Graph {
  readonly words: string[];
  readonly edges: Edge[][];
}

/** A word's readings share nodes, rather than multiplying whole-text readings. */
function graph(text: string, model: boolean): Graph {
  const words: string[] = [];
  const edges: Edge[][] = [[]];
  let optional = 0;
  const pattern = model ? /[()]|[^()\s]+/gu : /\S+/gu;
  const pieces = [...text.matchAll(pattern)];
  const normalised = [...normaliseTextRuns(text).matchAll(pattern)];
  for (const [index, [piece]] of pieces.entries()) {
    if (model && piece === "(") {
      optional++;
      continue;
    }
    if (model && piece === ")") {
      optional = Math.max(0, optional - 1);
      continue;
    }
    const normal = wordsOf(normalised[index]![0]).flatMap((word) => wordsOf(word));
    if (normal.length === 0) continue;
    const word = words.push(piece) - 1;
    const start = edges.length - 1;
    let at = start;
    const add = (from: number, to: number, forms: string[], part: string, expanded: boolean) => {
      edges[from]!.push({ to, forms, word, part, expanded });
    };
    for (const token of normal) {
      const ambiguous = /'[sd]$/u.test(token);
      if (ambiguous) {
        const middle = edges.push([]) - 1;
        const end = edges.push([]) - 1;
        if (token.endsWith("'s")) add(at, end, [token], token, normal.length > 1);
        const base = token.slice(0, -2);
        const endings = token.endsWith("'s") ? ["is", "has"] : ["would", "had"];
        add(at, middle, [base], base, true);
        add(middle, end, endings, endings[0]!, true);
        at = end;
      } else {
        const end = edges.push([]) - 1;
        add(at, end, [token], token, normal.length > 1);
        at = end;
      }
    }
    if (model && optional > 0) add(start, at, [], "", false);
  }
  return { words, edges };
}

/** Minimum unmatched normalised words, with stable left-to-right ties. */
function alignment(model: string, answer: string) {
  if (answer.length > MAX_ANSWER_CHARACTERS) throw new RangeError("Text answer is too long");
  const expected = graph(model, true);
  const actual = graph(answer, false);
  const width = actual.edges.length;
  const height = expected.edges.length;
  const costs = new Uint16Array(width * height);
  for (let i = height - 1; i >= 0; i--) {
    for (let j = width - 1; j >= 0; j--) {
      if (i === height - 1 && j === width - 1) continue;
      let best = 65_535;
      for (const a of expected.edges[i]!) {
        best = Math.min(best, costs[a.to * width + j]! + (a.forms.length === 0 ? 0 : 1));
        if (a.forms.length)
          for (const b of actual.edges[j]!) {
            if (a.forms.some((form) => b.forms.includes(form)))
              best = Math.min(best, costs[a.to * width + b.to]!);
          }
      }
      for (const b of actual.edges[j]!) best = Math.min(best, costs[i * width + b.to]! + 1);
      costs[i * width + j] = best;
    }
  }
  return { expected, actual, width, height, costs };
}

/** Judge the answer without constructing a diff that has not yet been saved. */
export function checkText(model: string, answer: string): "ok" | "bad" {
  return alignment(model, answer).costs[0] === 0 ? "ok" : "bad";
}

/** Construct the reading-order diff of a checked answer. */
export function alignText(model: string, answer: string): TextResult {
  const { expected, actual, width, height, costs } = alignment(model, answer);
  const missing = new Map<number, number[]>();
  const matched = new Set<number>();
  const words: { text: string; kind: TextWord["kind"] }[] = [];
  const emitted = new Map<number, number>();
  let i = 0;
  let j = 0;
  const learner = (edge: Edge, extra: boolean) => {
    const previous = emitted.get(edge.word);
    if (previous === undefined) {
      emitted.set(edge.word, words.length);
      words.push({ text: actual.words[edge.word]!, kind: extra ? "extra" : "same" });
    } else if (extra) words[previous]!.kind = "extra";
  };
  while (i < height - 1 || j < width - 1) {
    const cost = costs[i * width + j]!;
    let advanced = false;
    for (const a of expected.edges[i]!) {
      if (!a.forms.length) continue;
      for (const b of actual.edges[j]!) {
        if (a.forms.some((form) => b.forms.includes(form)) && costs[a.to * width + b.to] === cost) {
          matched.add(a.word);
          learner(b, false);
          i = a.to;
          j = b.to;
          advanced = true;
          break;
        }
      }
      if (advanced) break;
    }
    if (advanced) continue;
    for (const a of expected.edges[i]!) {
      const skipped = a.forms.length === 0;
      if (costs[a.to * width + j]! + (skipped ? 0 : 1) !== cost) continue;
      if (!skipped) {
        const indexes = missing.get(a.word) ?? [];
        indexes.push(words.length);
        missing.set(a.word, indexes);
        words.push({ text: a.expanded ? a.part : expected.words[a.word]!, kind: "missing" });
      }
      i = a.to;
      advanced = true;
      break;
    }
    if (advanced) continue;
    for (const b of actual.edges[j]!) {
      if (costs[i * width + b.to]! + 1 !== cost) continue;
      learner(b, true);
      j = b.to;
      break;
    }
  }
  const remove = new Set<number>();
  for (const [word, indexes] of missing) {
    if (matched.has(word) || indexes.length < 2) continue;
    words[indexes[0]!]!.text = expected.words[word]!;
    for (const index of indexes.slice(1)) remove.add(index);
  }
  return {
    verdict: costs[0] === 0 ? "ok" : "bad",
    words: remove.size === 0 ? words : words.filter((_, index) => !remove.has(index)),
  };
}
