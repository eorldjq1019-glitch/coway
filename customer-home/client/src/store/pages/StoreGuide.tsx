import React, { useMemo } from "react";
import { Link, useRoute } from "wouter";
import { StoreLayout } from "../StoreLayout";
import { StoreNotFound } from "../StoreNotFound";
import { useStoreUi } from "../StoreUiContext";
import { useStoreTitle } from "../useStoreTitle";
import { getPublishedGuides, getPublishedGuide } from "@shared/guides/index";
import { guideMarkdownToHtml } from "@shared/guideMarkdown";
import { STORE_GUIDE_LIST_TITLE, storeGuideTitle, STORE_NOT_FOUND_TITLE } from "@shared/storeTitles";
import { GUIDE_TEXT } from "../guideTexts";

const useUi = useStoreUi;

function GuideConsultAction() {
  const { openConsult } = useUi();
  return (
    <div className="mt-10 border-t border-border/60 pt-8 text-center">
      <button
        type="button"
        onClick={() => openConsult({ intent: "consult" })}
        className="h-12 px-8 rounded-lg bg-primary text-primary-foreground font-semibold text-sm hover:opacity-90 active:scale-[.98] transition-transform duration-75 shadow-sm"
      >
        {GUIDE_TEXT.consultButton}
      </button>
    </div>
  );
}

export function StoreGuide() {
  const [, detailParams] = useRoute("/guide/:slug");
  const slug = detailParams?.slug;

  const publishedGuides = useMemo(() => getPublishedGuides(), []);
  const guide = useMemo(() => (slug ? getPublishedGuide(slug) : null), [slug]);

  const pageTitle = slug
    ? guide ? storeGuideTitle(guide.title) : STORE_NOT_FOUND_TITLE
    : publishedGuides.length > 0 ? STORE_GUIDE_LIST_TITLE : STORE_NOT_FOUND_TITLE;

  useStoreTitle(pageTitle);

  if (slug && !guide) return <StoreNotFound />;
  if (!slug && publishedGuides.length === 0) return <StoreNotFound />;

  if (!slug) {
    return (
      <StoreLayout>
        <div className="container max-w-4xl py-8 px-4">
          <header className="mb-8">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{GUIDE_TEXT.listTitle}</h1>
            <p className="mt-2 text-sm text-muted-foreground">{GUIDE_TEXT.listDescription}</p>
          </header>
          <div className="space-y-4">
            {publishedGuides.map((g) => (
              <article key={g.slug} className="rounded-xl border border-border/80 bg-card p-6 shadow-sm transition-all hover:border-primary/50 hover:shadow-md">
                <Link href={`/guide/${g.slug}`} className="block">
                  <h2 className="text-lg font-semibold text-foreground hover:text-primary">{g.title}</h2>
                  <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{g.description}</p>
                  <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
                    <time dateTime={g.publishedAt}>{g.publishedAt}</time>
                    <span className="font-medium text-primary">{GUIDE_TEXT.readMore} &rarr;</span>
                  </div>
                </Link>
              </article>
            ))}
          </div>
        </div>
      </StoreLayout>
    );
  }

  const guideItem = guide;
  if (!guideItem) return <StoreNotFound />;

  const htmlContent = guideMarkdownToHtml(guideItem.bodyMd);

  return (
    <StoreLayout>
      <div className="container max-w-3xl py-8 px-4">
        <nav className="mb-6 flex items-center gap-2 text-xs text-muted-foreground">
          <Link href="/" className="hover:text-foreground">{GUIDE_TEXT.breadcrumbHome}</Link>
          <span>/</span>
          <Link href="/guide" className="hover:text-foreground">{GUIDE_TEXT.breadcrumbGuide}</Link>
          <span>/</span>
          <span className="text-foreground truncate">{guideItem.title}</span>
        </nav>

        <header className="mb-8 border-b border-border/60 pb-6">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">{guideItem.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{guideItem.description}</p>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span>{GUIDE_TEXT.authorLabel} {guideItem.author}</span>
            <span>{GUIDE_TEXT.reviewerLabel} {guideItem.reviewer}</span>
            <time dateTime={guideItem.publishedAt}>{GUIDE_TEXT.publishedAtLabel} {guideItem.publishedAt}</time>
            <time dateTime={guideItem.updatedAt}>{GUIDE_TEXT.updatedAtLabel} {guideItem.updatedAt}</time>
          </div>
        </header>

        <div
          className="max-w-none text-foreground leading-relaxed [&_h2]:text-lg [&_h2]:font-bold [&_h2]:mt-8 [&_h2]:mb-3 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:mt-6 [&_h3]:mb-2 [&_p]:text-[15px] [&_p]:leading-7 [&_p]:my-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_strong]:font-semibold [&_a]:underline [&_a]:text-primary [&_table]:block [&_table]:overflow-x-auto [&_table]:w-full [&_table]:my-4 [&_table]:text-sm [&_th]:border [&_td]:border [&_th]:border-border [&_td]:border-border [&_th]:px-2 [&_td]:px-2 [&_th]:py-1.5 [&_td]:py-1.5 [&_th]:bg-muted [&_th]:text-left"
          dangerouslySetInnerHTML={{ __html: htmlContent }}
        />

        {guideItem.faq && guideItem.faq.length > 0 && (
          <section className="mt-10 border-t border-border/60 pt-8">
            <h2 className="text-lg font-bold text-foreground mt-8 mb-4">{GUIDE_TEXT.faqTitle}</h2>
            <div className="space-y-4">
              {guideItem.faq.map((f, idx) => (
                <div key={idx} className="rounded-lg bg-muted/40 p-4">
                  <h3 className="text-sm font-semibold text-foreground">{f.q}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{f.a}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {guideItem.sources && guideItem.sources.length > 0 && (
          <section className="mt-8 border-t border-border/60 pt-6">
            <h2 className="text-lg font-bold text-foreground mt-8 mb-4">{GUIDE_TEXT.sourcesTitle}</h2>
            <ul className="list-disc list-inside space-y-1 text-xs text-muted-foreground">
              {guideItem.sources.map((s, idx) => (
                <li key={idx}>
                  {s.url && s.url.startsWith("https://") ? (
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="hover:underline">{s.label}</a>
                  ) : (
                    <span>{s.label}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {((guideItem.relatedCategorySlugs && guideItem.relatedCategorySlugs.length > 0) ||
          (guideItem.relatedProductIds && guideItem.relatedProductIds.length > 0)) && (
          <section className="mt-8 border-t border-border/60 pt-6">
            <h2 className="text-sm font-semibold text-foreground mb-3">{GUIDE_TEXT.relatedCategoriesTitle}</h2>
            <div className="flex flex-wrap gap-2">
              {guideItem.relatedCategorySlugs?.map((catSlug) => (
                <Link key={catSlug} href={`/c/${catSlug}`} className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground hover:bg-muted">
                  {GUIDE_TEXT.categoryLinkText}
                </Link>
              ))}
              {guideItem.relatedProductIds?.map((prodId) => (
                <Link key={prodId} href={`/product/${prodId}`} className="rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-foreground hover:bg-muted">
                  {GUIDE_TEXT.productLinkText}
                </Link>
              ))}
            </div>
          </section>
        )}

        <GuideConsultAction />
      </div>
    </StoreLayout>
  );
}


export default StoreGuide;
