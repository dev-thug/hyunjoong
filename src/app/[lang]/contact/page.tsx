import Breadcrumbs from "@/components/layout/Breadcrumbs";
import PageShell from "@/components/layout/PageShell";
import ContactForm from "@/components/contact/ContactForm";
import { getDictionary } from "@/get-dictionary";
import { getDeveloperSearchMetadata } from "@/lib/metadata/developer-search";
import { buildLocalizedPageMetadata } from "@/lib/metadata/localized-page";
import { getRouteLocale } from "@/lib/route-locale";
import type { Metadata } from "next";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const lang = await getRouteLocale(params);
  const searchMetadata = getDeveloperSearchMetadata(lang, "contact");

  return buildLocalizedPageMetadata({
    lang,
    path: "/contact",
    title: searchMetadata.title,
    description: searchMetadata.description,
    keywords: searchMetadata.keywords,
    absoluteTitle: true,
  });
}

export default async function ContactPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const lang = await getRouteLocale(params);
  const dict = await getDictionary(lang);
  const { fields, validation, submit, submitting, success, error, timeout_error } =
    dict.contact;

  return (
    <PageShell>
      <Breadcrumbs lang={lang} items={[{ name: dict.nav.contact, path: "/" + lang + "/contact" }]} />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
        <section className="flex flex-col justify-between">
          <div>
            <span className="mb-5 flex items-center gap-3 text-[10px] font-mono uppercase tracking-[0.2em] text-gray-400">
              <span className="h-px w-8 bg-gray-700" />
              {dict.contact.eyebrow}
            </span>
            <h1 className="font-montserrat heading-decorative text-4xl font-light leading-[1.08] md:text-5xl md:leading-[1.04] lg:text-6xl lg:leading-[1.02] xl:text-7xl break-keep">
              {dict.contact.title}
            </h1>
            <p className="mt-6 max-w-xl text-balance text-base font-light leading-relaxed text-gray-400 md:text-lg break-keep">
              {dict.contact.subtitle}
            </p>
          </div>

          <div className="mt-8 rounded-3xl border border-white/10 bg-white/[0.03] p-5 text-sm text-gray-400 md:mt-12">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-gray-400">
              {dict.contact.response_label}
            </p>
            <p className="mt-2">{dict.contact.response_time}</p>
          </div>
        </section>

        <section aria-label={dict.contact.title}>
          <ContactForm
            dict={{ fields, validation, submit, submitting, success, error, timeout_error }}
            lang={lang}
          />
        </section>
      </div>
    </PageShell>
  );
}
