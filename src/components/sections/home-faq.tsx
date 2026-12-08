import Link from "next/link";
import { PortableText, type PortableTextComponents } from "next-sanity";
import { CruiseAccordion } from "@/components/cruise/accordion";
import { ButtonLink } from "@/components/layout/button-link";
import { getFaqs } from "@/lib/cms";
import { SectionHeading } from "./section-heading";

/** Answers: paragraphs, bold, italic, lists and links (edited in the Studio). */
const answerComponents: PortableTextComponents = {
  marks: {
    link: ({ value, children }) => {
      const href = String(value?.href ?? "");
      // Only https:// and site paths (the Studio allows nothing else).
      if (!/^(https:\/\/|\/(?!\/))/.test(href)) return <>{children}</>;
      return href.startsWith("/") ? (
        <Link href={href} className="text-link">
          {children}
        </Link>
      ) : (
        <a href={href} className="text-link" target="_blank" rel="noopener noreferrer">
          {children}
          <span className="visually-hidden"> (opens in a new tab)</span>
        </a>
      );
    },
  },
  list: {
    bullet: ({ children }) => <ul className="grid list-disc gap-1 pl-6">{children}</ul>,
    number: ({ children }) => <ol className="grid list-decimal gap-1 pl-6">{children}</ol>,
  },
};

export async function HomeFaq() {
  const faqs = await getFaqs();
  if (faqs.length === 0) return null;
  return (
    <section aria-labelledby="home-faq-title" className="section">
      <div className="site-container grid gap-10 lg:grid-cols-[1fr_1.6fr] lg:gap-16">
        <div className="grid content-start gap-6">
          <SectionHeading id="home-faq-title" eyebrow="FAQs" title="Questions people ask us" />
          <div>
            <ButtonLink href="/contact" variant="secondary">
              Ask us something else
            </ButtonLink>
          </div>
        </div>
        <CruiseAccordion
          items={faqs.map((item, i) => ({
            value: `home-faq-${i}`,
            title: item.question,
            content: (
              <div className="grid gap-3">
                <PortableText value={item.answer} components={answerComponents} onMissingComponent={false} />
                {item.linkUrl && item.linkLabel && (
                  <p>
                    <TextLink href={item.linkUrl}>{item.linkLabel}</TextLink>
                  </p>
                )}
              </div>
            ),
          }))}
        />
      </div>
    </section>
  );
}

/** A text link: internal paths stay in the tab, external ones open a new tab. */
function TextLink({ href, children }: { href: string; children: string }) {
  if (!href.startsWith("http")) {
    return (
      <Link href={href} className="text-link inline-flex min-h-11 items-center">
        {children}
      </Link>
    );
  }
  return (
    <a
      href={href}
      className="text-link inline-flex min-h-11 items-center"
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}
