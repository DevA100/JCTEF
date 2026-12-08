import { getSiteSettings } from "@/lib/cms";
import { outreach } from "@/lib/content";
import { PhotoGallery } from "./photo-gallery";
import { SectionHeading } from "./section-heading";

/** "Outreach in action" photo gallery (Site settings in the Studio). Hidden while there are no photos. */
export async function Outreach() {
  const { outreachGallery } = await getSiteSettings();
  if (outreachGallery.length === 0) return null;
  return (
    <section aria-labelledby="outreach-title" className="section">
      <div className="site-container grid gap-10">
        <SectionHeading id="outreach-title" eyebrow={outreach.eyebrow} title={outreach.title}>
          <p>{outreach.text}</p>
        </SectionHeading>
        <PhotoGallery
          photos={outreachGallery.map((image) => ({ image, alt: image.alt ?? "", caption: image.caption ?? "" }))}
        />
      </div>
    </section>
  );
}
