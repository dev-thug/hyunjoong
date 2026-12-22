import Link from "@/components/IntentLink";
import { ArrowRight } from "lucide-react";

import { POST_CATEGORY_CLASSES } from "@/components/blog/post-category-classes";
import type { Dictionary } from "@/get-dictionary";
import type { Locale } from "@/i18n-config";
import type { Post } from "@/types";

interface BlogPostCardListProps {
  readonly posts: readonly Post[];
  readonly lang: Locale;
  readonly labels: Dictionary["blog"];
  readonly startIndex: number;
}

const BlogPostCardList = ({
  posts,
  lang,
  labels,
  startIndex,
}: BlogPostCardListProps) => {
  return (
    <div className="space-y-6">
      {posts.map((post, idx) => (
        <Link
          key={post.slug}
          href={`/${lang}/blog/${post.slug}`}
          className="group block p-6 rounded-xl border border-transparent hover:border-white/10 hover:bg-white/5 transition-all duration-300"
          aria-label={labels.read_post_aria.replace("{title}", post.title)}
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <span className="text-xs font-mono text-gray-400">
                {String(idx + startIndex + 1).padStart(2, "0")}
              </span>
              <span
                className={`text-xs font-mono uppercase tracking-wider px-2 py-1 rounded border ${POST_CATEGORY_CLASSES[post.category].border} ${POST_CATEGORY_CLASSES[post.category].text}`}
              >
                {post.category}
              </span>
            </div>

            <span className="text-xs font-mono text-gray-400">
              <time dateTime={post.date}>{post.date}</time> · {post.readTime}
            </span>
          </div>

          <h2 className="text-2xl font-light text-white mt-4 group-hover:text-gray-200 transition-colors">
            {post.title}
          </h2>

          <p className="text-gray-400 mt-2 line-clamp-2">{post.excerpt}</p>

          <div className="flex justify-end mt-4">
            <span className="inline-flex items-center gap-2 text-sm text-gray-400 group-hover:text-white transition-colors">
              {labels.read_more}
              <ArrowRight
                size={14}
                className="group-hover:translate-x-1 transition-transform"
              />
            </span>
          </div>
        </Link>
      ))}
    </div>
  );
};

export default BlogPostCardList;
