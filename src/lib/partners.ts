/**
 * Organizations Thank has worked with, shown as a logo strip on the home page
 * and /sponsor. The owner confirmed each one; the heading stays "worked with"
 * on purpose (not "sponsors"), since not every one paid for content.
 *
 * Logos are the organizations' own files, unaltered, kept in public/partners/.
 * Files drawn in white sit on a dark tile instead of being recoloured. An entry
 * with logo: null shows its name as text until an official logo is found.
 * Left out on purpose: the US Embassy, depa and Microsoft, whose logos may not
 * be used in a way that suggests endorsement without permission.
 */
export type Partner = {
  name: string;
  logo: string | null;
  /** The official file is drawn for dark backgrounds (white text). */
  dark?: boolean;
};

export const PARTNERS: Partner[] = [
  { name: "Future Trends", logo: "/partners/future-trends.png", dark: true },
  { name: "Amarin TV", logo: "/partners/amarin-tv.svg" },
  { name: "Spotlight", logo: "/partners/spotlight.png", dark: true },
  { name: "AIRova for Business", logo: "/partners/airova.svg" },
  { name: "Priceza", logo: "/partners/priceza.svg" },
  { name: "Techsauce", logo: "/partners/techsauce.png" },
  { name: "MarTech Expo", logo: "/partners/martech-expo.png", dark: true },
  { name: "Claude Thailand Community", logo: "/partners/claude-thailand-community.png" },
  { name: "Synapes", logo: "/partners/synapes.png" },
  { name: "KBTG", logo: "/partners/kbtg.svg", dark: true },
  { name: "Show No Limit", logo: "/partners/show-no-limit.png", dark: true },
  { name: "SCBX", logo: "/partners/scbx.png", dark: true },
  { name: "Global AI Community", logo: "/partners/global-ai-community.svg" },
  { name: "FutureSkill", logo: "/partners/futureskill.png" },
  { name: "Creative Talk", logo: "/partners/creative-talk.png" },
  { name: "PEAK", logo: "/partners/peak.svg" },
  { name: "CP Group", logo: "/partners/cp-group.svg" },
  { name: "True Corporation", logo: "/partners/true-corporation.png" },
  { name: "Content Shifu", logo: "/partners/content-shifu.svg" },
  { name: "9CAT Group", logo: "/partners/9cat-group.png" },
];
