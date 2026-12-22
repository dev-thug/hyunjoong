import type { ReactNode } from "react";

interface PageShellProps {
  readonly children: ReactNode;
  /** Full Tailwind background class, passed as a literal so Tailwind sees it. */
  readonly background?: string;
}

/** Shared `<main>` landmark and content column for every non-home route. */
const PageShell = ({ children, background = "bg-[#050505]" }: PageShellProps) => (
  <main
    id="main-content"
    tabIndex={-1}
    className={`min-h-screen ${background} text-white pt-32 pb-20`}
  >
    <div className="w-full max-w-[1200px] mx-auto px-4 md:px-6">{children}</div>
  </main>
);

export default PageShell;
