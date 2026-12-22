import type { PostCategory } from "@/types/blog";

interface PostCategoryClasses {
  readonly text: string;
  readonly border: string;
  readonly background: string;
  /** Hover emphasis of the monochrome list on the home page. */
  readonly homeListHover: string;
}

/** Every colour a post category is rendered with. Keep the classes literal so Tailwind sees them. */
export const POST_CATEGORY_CLASSES: Readonly<Record<PostCategory, PostCategoryClasses>> = {
  Business: {
    text: "text-green-400",
    border: "border-green-500/30",
    background: "bg-green-500/10",
    homeListHover: "group-hover:border-white/20 group-hover:text-white",
  },
  Engineering: {
    text: "text-blue-400",
    border: "border-blue-500/30",
    background: "bg-blue-500/10",
    homeListHover: "group-hover:border-gray-700",
  },
  Insight: {
    text: "text-purple-400",
    border: "border-purple-500/30",
    background: "bg-purple-500/10",
    homeListHover: "group-hover:border-gray-700",
  },
};
