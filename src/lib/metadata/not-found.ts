import type { Metadata } from "next";

export const buildNotFoundMetadata = (): Metadata => ({
  // Relative on purpose: the locale layout's title template appends the
  // localized site name ("Not Found | 김현중" / "Not Found | Hyunjoong Kim").
  title: "Not Found",
  robots: {
    index: false,
    follow: false,
  },
  alternates: {
    canonical: null,
    languages: {},
  },
});
