import { cacheLife, cacheTag } from "next/cache";
import { type CmsEvent, type CmsImage, getEvents } from "./cms";
import { typeTag } from "@/sanity/tags";

const TZ = "Africa/Lagos";

/** An event as the homepage shows it. */
export type SiteEvent = {
  slug: string;
  title: string;
  subtitle?: string;
  /** ISO 8601, or null when the date is to be announced. */
  startsAt: string | null;
  /** e.g. "Saturday 12 December 2026", or "Date to be announced". */
  dateLabel: string;
  /** e.g. "11:00am to 5:00pm WAT". */
  timeLabel?: string;
  /** General area, shown when there's no venue. */
  location: string;
  venue?: string;
  venueConfirmed: boolean;
  summary: string;
  cta?: { label: string; href: string };
  secondaryCta?: { label: string; href: string };
  image?: CmsImage;
};

/** "Saturday 12 December 2026" (Lagos time). */
function dayLabel(date: Date): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.weekday} ${parts.day} ${parts.month} ${parts.year}`;
}

/** "11:00am" (Lagos time). */
function clock(date: Date): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: TZ })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return `${parts.hour}:${parts.minute}${String(parts.dayPeriod).toLowerCase()}`;
}

function toSiteEvent(event: CmsEvent): SiteEvent {
  const dated = !event.dateToBeAnnounced && Boolean(event.startDateTime);
  const start = dated ? new Date(event.startDateTime!) : null;
  const end = dated && event.endDateTime ? new Date(event.endDateTime) : null;
  const sameDay = start && end && dayLabel(start) === dayLabel(end);

  return {
    slug: event.slug,
    title: event.title,
    ...(event.tagline ? { subtitle: event.tagline } : {}),
    startsAt: start ? start.toISOString() : null,
    dateLabel: !start
      ? event.toBeAnnouncedText?.trim() || "Date to be announced"
      : end && !sameDay
        ? `${dayLabel(start)} to ${dayLabel(end)}`
        : dayLabel(start),
    ...(start ? { timeLabel: end && sameDay ? `${clock(start)} to ${clock(end)} WAT` : `${clock(start)} WAT` } : {}),
    location: event.area,
    ...(event.venue ? { venue: event.venue } : {}),
    venueConfirmed: Boolean(event.venueConfirmed),
    summary: event.description,
    ...(event.registrationUrl && event.registrationLabel
      ? { cta: { label: event.registrationLabel, href: event.registrationUrl } }
      : {}),
    ...(event.secondaryCtaUrl && event.secondaryCtaLabel
      ? { secondaryCta: { label: event.secondaryCtaLabel, href: event.secondaryCtaUrl } }
      : {}),
    ...(event.poster?.asset ? { image: event.poster } : {}),
  };
}

/** End of the event, or the end of its start day (Lagos time) if no end is set. */
function endsAt(event: CmsEvent): number | null {
  if (event.dateToBeAnnounced || !event.startDateTime) return null;
  if (event.endDateTime) return Date.parse(event.endDateTime);
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date(event.startDateTime)); // YYYY-MM-DD
  return Date.parse(`${day}T23:59:59+01:00`);
}

/**
 * Events that haven't finished yet. Undated ("to be announced") events
 * always show. Cached for at most an hour, so a finished event drops off the
 * site within the hour without anyone editing it; publishing an event in the
 * Studio refreshes it straight away.
 */
export async function getUpcomingEvents(): Promise<SiteEvent[]> {
  "use cache";
  cacheTag(typeTag("event"));
  cacheLife("hours");
  const now = Date.now();
  return (await getEvents())
    .filter((event) => {
      const end = endsAt(event);
      return end === null || end > now;
    })
    .map(toSiteEvent);
}

/** Registration links of RESET retreats (slug starting "reset"), for the reset_register_clicked event. */
export async function getResetRegistrationUrls(): Promise<string[]> {
  return (await getEvents()).flatMap((event) =>
    event.slug.startsWith("reset") && event.registrationUrl ? [event.registrationUrl] : [],
  );
}
