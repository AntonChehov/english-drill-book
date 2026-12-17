// The examples of contracts/examples against their schemas, read by a general JSON Schema
// validator (contracts/examples/README.md).
import Ajv2020 from "ajv/dist/2020";
import { describe, expect, it } from "vitest";
import exportSchema from "../../../contracts/export.schema.json";
import packSchema from "../../../contracts/pack.schema.json";
import programSchema from "../../../contracts/program.schema.json";
import { examples, invalidPacks } from "./examples.fixture";
import { SEMANTIC_RULES } from "./validate";

// strictRequired would refuse the `then` and `else` of the pack schema, which require properties
// defined at its top level, not in the branch itself.
const ajv = new Ajv2020({ allErrors: true, strict: true, strictRequired: false });
const schemas: Record<string, ReturnType<typeof ajv.compile>> = {
  pack: ajv.compile(packSchema),
  program: ajv.compile(programSchema),
  export: ajv.compile(exportSchema),
};

const semantic: readonly string[] = SEMANTIC_RULES;

describe("contract examples", () => {
  const valid = Object.entries(examples).filter(([file]) => file.endsWith(".valid.json"));

  it("has valid examples of every schema and an invalid pack example for every rule", () => {
    expect(new Set(valid.map(([file]) => file.split(".")[0]))).toEqual(
      new Set(["pack", "program", "export"]),
    );
    expect(new Set(invalidPacks.map(({ rule }) => rule))).toEqual(
      new Set([
        ...SEMANTIC_RULES,
        "type",
        "const",
        "required",
        "additionalProperties",
        "pattern",
        "minLength",
        "maxLength",
        "minItems",
        "maxItems",
        "uniqueItems",
        "minimum",
        "maximum",
        "oneOf",
      ]),
    );
  });

  for (const [file, value] of valid) {
    it(`${file} validates against the schema of its kind`, () => {
      const kind = (value as { kind: string }).kind;
      const validate = schemas[kind]!;
      validate(value);
      expect(validate.errors ?? []).toEqual([]);
    });
  }

  for (const { name, pack, rule } of invalidPacks.filter((example) =>
    semantic.includes(example.rule),
  )) {
    it(`${name}.invalid.json breaks only the semantic rule ${rule}, which the schema cannot state`, () => {
      expect(schemas["pack"]!(pack)).toBe(true);
    });
  }

  for (const { name, pack, rule } of invalidPacks.filter(
    (example) => !semantic.includes(example.rule),
  )) {
    it(`${name}.invalid.json is refused by the schema for ${rule}`, () => {
      const validate = schemas["pack"]!;
      expect(validate(pack)).toBe(false);
      expect(validate.errors?.map((error) => error.keyword)).toContain(rule);
    });
  }

  it("lets an original pack name the documents it was read from", () => {
    expect(schemas["pack"]!(examples["pack.documents.valid.json"])).toBe(true);
  });
});

/** Whether the example export, with `settings` in place of its own, validates. */
const accepted = (settings: unknown) =>
  schemas["export"]!({ ...(examples["export.valid.json"] as object), settings });

describe("the settings of an export", () => {
  it("@req DATA-007 accepts Coach identifiers and rejects malformed maps", () => {
    expect(
      accepted({
        coachBook: "essential-4",
        coachFocus: { "essential-4": "1", "english-4": "2" },
        coachExempt: { "essential-4": ["1", "2"] },
      }),
    ).toBe(true);
    expect(accepted({ coachBook: "Essential 4" })).toBe(false);
    expect(accepted({ coachFocus: { "essential-4": "bad topic" } })).toBe(false);
    expect(accepted({ coachExempt: { "essential-4": ["1", "1"] } })).toBe(false);
  });

  it("@req DOC-002 accepts the zoom per book, the split and the collapsed panel", () => {
    expect(
      accepted({
        pageZoom: { "demo-course": 0.5, "demo-drills": 3 },
        studySplit: 0.3,
        collapsedPanel: "pages",
      }),
    ).toBe(true);
    expect(accepted({ theme: "dark" }), "a file exported before").toBe(true);
  });

  it("@req DOC-002 refuses a zoom outside 50 % to 300 % and a book that is not a slug", () => {
    expect(accepted({ pageZoom: { "demo-course": 4 } })).toBe(false);
    expect(accepted({ pageZoom: { "demo-course": 0.25 } })).toBe(false);
    expect(accepted({ pageZoom: { "Demo Course": 1 } })).toBe(false);
  });

  it("@req DOC-006 refuses a split outside 30 % to 75 % and a panel that does not exist", () => {
    expect(accepted({ studySplit: 0.8 })).toBe(false);
    expect(accepted({ studySplit: 0.2 })).toBe(false);
    expect(accepted({ collapsedPanel: "both" })).toBe(false);
  });
});
