import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

interface NavTarget {
  readonly href: string;
  readonly title: string;
}

interface PrevNextNavProps {
  readonly ariaLabel: string;
  readonly previousLabel: string;
  readonly nextLabel: string;
  readonly previous: NavTarget | null;
  readonly next: NavTarget | null;
}

const PrevNextLink = ({
  target,
  label,
  isNext,
}: {
  target: NavTarget | null;
  label: string;
  isNext: boolean;
}) => {
  if (!target) {
    return <div className="flex-1 hidden sm:block" />;
  }

  return (
    <Link
      href={target.href}
      className={`group flex-1 p-4 rounded-lg border border-gray-800 hover:border-gray-700 focus-visible:ring-2 focus-visible:ring-white/20 outline-none transition-colors duration-200${isNext ? " text-right" : ""}`}
      aria-label={`${label}: ${target.title}`}
    >
      <span
        className={`text-xs text-gray-400 uppercase tracking-widest flex items-center${isNext ? " justify-end" : ""} gap-2`}
      >
        {!isNext && <ArrowLeft size={12} aria-hidden="true" />}
        {label}
        {isNext && <ArrowRight size={12} aria-hidden="true" />}
      </span>
      <span className="block text-white mt-2 group-hover:text-gray-300 transition-colors duration-200 line-clamp-1">
        {target.title}
      </span>
    </Link>
  );
};

/** Previous/next links at the foot of a blog post or project page. */
const PrevNextNav = ({
  ariaLabel,
  previousLabel,
  nextLabel,
  previous,
  next,
}: PrevNextNavProps) => (
  <nav className="mt-16 pt-8 border-t border-gray-800" aria-label={ariaLabel}>
    <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-4">
      <PrevNextLink target={previous} label={previousLabel} isNext={false} />
      <PrevNextLink target={next} label={nextLabel} isNext />
    </div>
  </nav>
);

export default PrevNextNav;
