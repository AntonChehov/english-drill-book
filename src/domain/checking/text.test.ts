import { describe, expect, it } from "vitest";
import { MAX_ANSWER_CHARACTERS } from "../progress/attempt";
import { alignText } from "./text";

describe("connected text alignment", () => {
  it("@req CHK-010 accepts contractions, ambiguous readings, optional words and punctuation", () => {
    for (const [model, answer] of [
      ["I’ll (certainly) stay here", "I will stay here"],
      ["She's ready and he'd left", "She is ready and he had left"],
      ["We cannot go", "We can't go"],
      ["Mara's book", "Mara's book"],
      ["We (very much) agree.", "we very much agree"],
      ["She said 'two words' aloud.", "she said two words aloud"],
      ["I can't've known", "I can not have known"],
    ])
      expect(alignText(model!, answer!).verdict).toBe("ok");
  });

  it("@req CHK-010 omits an optional contraction as a whole, not just its unmatched part", () => {
    expect(alignText("We (can't) stay", "We can stay").verdict).toBe("bad");
    expect(alignText("We (can't) stay", "We stay").verdict).toBe("ok");
    expect(alignText("We (can't) stay", "We can not stay").verdict).toBe("ok");
  });

  it("@req CHK-011 keeps missing contraction parts on either side of a matched word", () => {
    expect(alignText("I'll've stayed", "will stayed").words).toEqual([
      { text: "i", kind: "missing" },
      { text: "will", kind: "same" },
      { text: "have", kind: "missing" },
      { text: "stayed", kind: "same" },
    ]);
  });

  it("@req CHK-010 @req CHK-011 aligns repeated words without reporting omitted optional words", () => {
    expect(alignText("I’ll (certainly) stay here", "I will stay stay here")).toEqual({
      verdict: "bad",
      words: [
        { text: "I", kind: "same" },
        { text: "will", kind: "same" },
        { text: "stay", kind: "same" },
        { text: "stay", kind: "extra" },
        { text: "here", kind: "same" },
      ],
    });
  });

  it("@req CHK-011 puts substitutions and additions in reading order", () => {
    expect(alignText("We go home", "We run home now").words).toEqual([
      { text: "We", kind: "same" },
      { text: "go", kind: "missing" },
      { text: "run", kind: "extra" },
      { text: "home", kind: "same" },
      { text: "now", kind: "extra" },
    ]);
  });

  it("@req CHK-011 shows each learner contraction once when only part differs", () => {
    expect(alignText("I will stay", "I'll leave").words).toEqual([
      { text: "I'll", kind: "same" },
      { text: "stay", kind: "missing" },
      { text: "leave", kind: "extra" },
    ]);
    expect(alignText("I had gone", "I'll gone").words).toEqual([
      { text: "I'll", kind: "extra" },
      { text: "had", kind: "missing" },
      { text: "gone", kind: "same" },
    ]);
  });

  it("@req CHK-011 shows an entirely missing contraction once and a partial one by its missing part", () => {
    expect(alignText("I'll go", "go").words).toEqual([
      { text: "I'll", kind: "missing" },
      { text: "go", kind: "same" },
    ]);
    expect(alignText("I'll go", "I go").words).toEqual([
      { text: "I", kind: "same" },
      { text: "will", kind: "missing" },
      { text: "go", kind: "same" },
    ]);
  });

  it("@req CHK-010 handles both contract limits without enumerating readings", () => {
    const model = "a ".repeat(2500);
    const answer = "a ".repeat(5000);
    expect(model.length).toBe(5000);
    expect(answer.length).toBe(MAX_ANSWER_CHARACTERS);
    const result = alignText(model, answer);
    expect(result.verdict).toBe("bad");
    expect(result.words.filter((word) => word.kind === "extra")).toHaveLength(2500);
    expect(() => alignText("a", answer + "a")).toThrow(RangeError);
  });
});
