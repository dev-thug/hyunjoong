import { i18n } from "@/i18n-config";
import { getBlogFeedResponse } from "@/lib/blog-feed";

export const dynamic = "force-static";
// Without this, `/<anything>/feed.xml` is rendered on demand and its 404 cached.
export const dynamicParams = false;

export const generateStaticParams = () =>
  i18n.locales.map((lang) => ({ lang }));

export const GET = async (
  _request: Request,
  { params }: { params: Promise<{ lang: string }> }
): Promise<Response> => getBlogFeedResponse((await params).lang);
