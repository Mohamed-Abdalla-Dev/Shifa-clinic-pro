export const CACHE_TAGS = {
  settings: "clinic-settings",
  doctors: "doctors",
  doctor: (idOrSlug: string | number) => `doctor:${idOrSlug}`,
} as const;
