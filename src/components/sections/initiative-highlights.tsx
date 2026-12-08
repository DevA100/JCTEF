import { Reveal } from "@/components/motion/reveal";
import { type CmsHighlight, getHighlights } from "@/lib/cms";
import { programmes } from "@/lib/content";
import { PhotoGallery } from "./photo-gallery";
import { SectionHeading } from "./section-heading";

const photosOf = (highlight: CmsHighlight, place: string) =>
  highlight.images.map((image) => ({
    image,
    alt: image.alt ?? "",
    caption: `${highlight.title}, ${place}, ${highlight.dateLabel}`,
  }));

/**
 * Highlights inside an initiative on /programmes (Highlights in the Studio,
 * ticked "Programmes page"), in the order set there: title,
 * "April 2026 · Lagos", description and photos in 4:3 tiles that open in the
 * lightbox.
 */
export function InitiativeHighlights({ id, highlights }: { id: string; highlights: CmsHighlight[] }) {
  return (
    <div className="grid gap-8">
      {highlights.map((highlight, i) => {
        const city = highlight.location.split(",")[0].trim();
        const titleId = `${id}-highlight-${i}`;
        return (
          <section
            key={`${highlight.title}-${i}`}
            aria-labelledby={titleId}
            className="grid gap-3 border-t-(length:--border-w) border-ink pt-5"
          >
            <h4 id={titleId} className="font-display text-[1.1875rem] font-extrabold">
              {highlight.title}
            </h4>
            <p className="text-label uppercase text-ink-muted">
              {highlight.dateLabel} · {city}
            </p>
            <p className="text-ink-muted">{highlight.description}</p>
            <PhotoGallery
              photos={photosOf(highlight, city)}
              tileCaptions={false}
              className="grid-cols-1 sm:grid-cols-2"
              sizes="(min-width: 768px) 270px, (min-width: 640px) 45vw, 100vw"
            />
          </section>
        );
      })}
    </div>
  );
}

/**
 * Highlights ticked "Institute page" in the Studio (e.g. the Tech Paragon's
 * first meetup), one section each, after "Meet some of our alumni".
 */
export async function InstituteHighlights() {
  const highlights = await getHighlights("institute");
  return highlights.map((highlight, i) => {
    const sectionId = `highlight-${i}`;
    const initiative = programmes.initiatives.find((item) => item.id === highlight.initiative);
    return (
      <section key={`${highlight.title}-${i}`} id={sectionId} aria-labelledby={`${sectionId}-title`} className="section scroll-mt-20">
        <div className="site-container grid gap-10">
          <SectionHeading id={`${sectionId}-title`} eyebrow={initiative?.title} title={highlight.title} />
          <div className="grid gap-6">
            <Reveal className="measure grid gap-3">
              <p className="text-label uppercase text-ink-muted">
                {highlight.dateLabel} · {highlight.location}
              </p>
              <p className="text-body text-ink-muted">{highlight.description}</p>
            </Reveal>
            <PhotoGallery
              photos={photosOf(highlight, highlight.location)}
              tileCaptions={false}
              className="max-w-4xl grid-cols-1 sm:grid-cols-2"
              sizes="(min-width: 1024px) 440px, (min-width: 640px) 50vw, 100vw"
            />
          </div>
        </div>
      </section>
    );
  });
}
