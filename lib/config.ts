/** App-wide settings. Change the name or limits here and nowhere else. */
export const APP_NAME = "Clipfinder";

export const LIMITS = {
  /** New videos per user per rolling 24 hours (failed ones don't count). */
  videosPerDay: 3,
  youtubeMaxMinutes: 60,
  uploadMaxMinutes: 15,
  uploadMaxMb: 500,
  uploadFormats: ["MP4", "MOV", "WebM"],
} as const;

/**
 * Pro plan shown on the landing page. PLACEHOLDER numbers: not decided yet,
 * not charged and not enforced anywhere (there are no payments yet).
 */
export const PRO_PLAN = {
  priceUsdPerMonth: 12,
  videosPerDay: 30,
  youtubeMaxMinutes: 180,
  uploadMaxMinutes: 60,
  uploadMaxMb: 2000,
} as const;
