import essentialBadges from "./essential-badges.json" with { type: "json" };
import englishBadges from "./english-badges.json" with { type: "json" };

export interface MurphyProfile {
  readonly id: "essential-4" | "english-4";
  readonly title: string;
  readonly badges: readonly (readonly number[])[];
  readonly keyFrom: number;
  readonly keyStarts: readonly number[];
  readonly keyPitch: number;
  readonly open: readonly string[];
  readonly selfCheck: readonly string[];
  /** Printed keys whose item numbers cannot be paired reliably. */
  readonly manualKeys: readonly string[];
}

export const essentialProfile: MurphyProfile = {
  id: "essential-4",
  title: "Essential Grammar in Use (4-е издание)",
  badges: essentialBadges,
  keyFrom: 260,
  keyStarts: [
    30, 46, 38, 64, 35, 50, 30, 56, 30, 53, 28, 49, 31, 56, 32, 47, 32, 51, 34, 61, 34, 58, 31, 62,
    37, 44, 45,
  ],
  keyPitch: 154.8,
  open: ["112.5"],
  manualKeys: ["78.3"],
  selfCheck: [
    "1.6",
    "4.1",
    "12.3",
    "21.1",
    "71.1",
    "77.1",
    "81.1",
    "90.3",
    "103.1",
    "103.2",
    "104.1",
    "113.1",
    "115.1",
  ],
};

export const englishProfile: MurphyProfile = {
  id: "english-4",
  title: "English Grammar in Use (4-е издание)",
  badges: englishBadges,
  keyFrom: 326,
  keyStarts: [
    78, 54, 78, 57, 77, 58, 75, 53, 80, 54, 82, 59, 75, 52, 82, 48, 87, 48, 88, 48, 85, 49, 85, 51,
    84, 53, 83, 52, 83, 54, 82, 55,
  ],
  keyPitch: 232.1,
  open: ["18.3"],
  manualKeys: ["44.3", "59.1", "76.4", "124.2"],
  selfCheck: [
    "12.4",
    "46.4",
    "59.2",
    "71.1",
    "85.2",
    "86.2",
    "91.3",
    "108.1",
    "111.1",
    "112.2",
    "114.4",
    "145.1",
  ],
};
