import type { Attempt } from "../../domain/progress";
import type { Settings } from "./store";

export const transferredSettings = [
  "theme",
  "activeProgram",
  "focusTopic",
  "coachBook",
  "coachFocus",
  "coachExempt",
  "pageZoom",
  "studySplit",
  "collapsedPanel",
] as const satisfies readonly (keyof Settings)[];

export interface ProgressExport {
  readonly kind: "export";
  readonly formatVersion: 1;
  readonly exportedAt: string;
  readonly appVersion?: string;
  readonly attempts: readonly Attempt[];
  readonly days: Readonly<Record<string, readonly string[]>>;
  readonly settings?: Partial<Pick<Settings, (typeof transferredSettings)[number]>>;
}

export async function validateProgress(value: unknown): Promise<ProgressExport> {
  // Transfer is optional, so keep the generated validator out of the initial app bundle.
  const { default: validate } = await import("virtual:progress-validator");
  if (!validate(value)) throw new Error("Invalid progress export");
  return value as ProgressExport;
}

export async function decodeProgressExport(text: string): Promise<ProgressExport> {
  return validateProgress(JSON.parse(text) as unknown);
}
