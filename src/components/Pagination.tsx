import type { ReactNode } from "react";
import Link from "@/components/IntentLink";
import { ArrowLeft, ArrowRight } from "lucide-react";
import type { Dictionary } from "@/get-dictionary";

interface PaginationProps {
  /** Path of page 1; page N lives at `${basePath}/page/N`. */
  readonly basePath: string;
  readonly currentPage: number;
  readonly totalPages: number;
  readonly labels: Dictionary["blog"];
}

const ELLIPSIS = "ellipsis";
const MAX_VISIBLE_PAGES_WITHOUT_ELLIPSIS = 7;

const BUTTON_CLASS =
  "inline-flex min-w-9 h-9 items-center justify-center rounded-md border text-sm transition-colors duration-200 outline-none focus-visible:ring-2 focus-visible:ring-white/20";
const LINK_CLASS = "border-gray-800 text-gray-400 hover:text-white hover:border-gray-700";
const CURRENT_CLASS = "bg-white/10 border-white/30 text-white";
const DISABLED_CLASS = "border-gray-800 text-gray-600 cursor-not-allowed pointer-events-none";
const TEXT_STEP_CLASS = "px-2 hidden sm:inline-flex";

const getPageItems = (currentPage: number, totalPages: number): Array<number | typeof ELLIPSIS> => {
  if (totalPages <= MAX_VISIBLE_PAGES_WITHOUT_ELLIPSIS) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const items: Array<number | typeof ELLIPSIS> = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) {
    items.push(ELLIPSIS);
  }

  for (let page = start; page <= end; page += 1) {
    items.push(page);
  }

  if (end < totalPages - 1) {
    items.push(ELLIPSIS);
  }

  items.push(totalPages);

  return items;
};

/** A link to `href`, or the same box rendered disabled when there is nowhere to go. */
const PageStep = ({
  href,
  label,
  className,
  children,
}: {
  href: string | null;
  label: string;
  className?: string;
  children: ReactNode;
}) => {
  const stepClassName = [BUTTON_CLASS, href ? LINK_CLASS : DISABLED_CLASS, className]
    .filter(Boolean)
    .join(" ");

  return href ? (
    <Link href={href} aria-label={label} className={stepClassName}>
      {children}
    </Link>
  ) : (
    <span aria-label={label} aria-disabled="true" className={stepClassName}>
      {children}
    </span>
  );
};

const Pagination = ({ basePath, currentPage, totalPages, labels }: PaginationProps) => {
  if (totalPages <= 1) {
    return null;
  }

  const getPageHref = (page: number) => (page > 1 ? `${basePath}/page/${page}` : basePath);
  const hasPrevious = currentPage > 1;
  const hasNext = currentPage < totalPages;

  return (
    <nav aria-label={labels.pagination} className="mt-10 flex justify-center">
      <ul className="flex flex-wrap items-center justify-center gap-2">
        <li>
          <PageStep href={hasPrevious ? getPageHref(1) : null} label={labels.first} className={TEXT_STEP_CLASS}>
            {labels.first}
          </PageStep>
        </li>

        <li>
          <PageStep href={hasPrevious ? getPageHref(currentPage - 1) : null} label={labels.prev_page}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">{labels.prev_page}</span>
          </PageStep>
        </li>

        {getPageItems(currentPage, totalPages).map((item, index) =>
          item === ELLIPSIS ? (
            <li
              key={`${ELLIPSIS}-${index}`}
              className="inline-flex min-w-9 h-9 items-center justify-center text-gray-500"
              aria-hidden="true"
            >
              ...
            </li>
          ) : (
            <li key={item}>
              {item === currentPage ? (
                <span
                  aria-label={labels.current_page.replace("{page}", String(item))}
                  aria-current="page"
                  className={`${BUTTON_CLASS} ${CURRENT_CLASS}`}
                >
                  {item}
                </span>
              ) : (
                <PageStep href={getPageHref(item)} label={`${labels.go_to_page}: ${labels.page} ${item}`}>
                  {item}
                </PageStep>
              )}
            </li>
          )
        )}

        <li>
          <PageStep href={hasNext ? getPageHref(currentPage + 1) : null} label={labels.next_page}>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only">{labels.next_page}</span>
          </PageStep>
        </li>

        <li>
          <PageStep href={hasNext ? getPageHref(totalPages) : null} label={labels.last} className={TEXT_STEP_CLASS}>
            {labels.last}
          </PageStep>
        </li>
      </ul>
    </nav>
  );
};

export default Pagination;
