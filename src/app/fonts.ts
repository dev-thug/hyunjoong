import { Inter, Montserrat, Noto_Sans_KR } from "next/font/google";

export const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: "variable",
});

// One declaration per family: Next bundles the font CSS of both root documents
// together, so a second Montserrat with another `display` changes every page.
export const montserrat = Montserrat({
  variable: "--font-montserrat",
  display: "optional",
  subsets: ["latin"],
  weight: "variable",
});

export const notoSansKr = Noto_Sans_KR({
  variable: "--font-noto-sans-kr",
  subsets: ["latin"],
  weight: ["400"],
  display: "swap",
  preload: false,
});
