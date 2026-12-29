import Link from "next/link";
import {
  IconArrowUpRight,
  IconCalendarClock,
  IconDevices,
  IconFileDownload,
  IconHeartHandshake,
  type TablerIcon,
} from "@tabler/icons-react";
import { cn } from "@/lib/utils/cn";

const TAGS: { icon: TablerIcon; title: string; body: string; href: string; look: string }[] = [
  {
    icon: IconFileDownload,
    title: "Downloads",
    body: "Guides, exam packs, templates and design files.",
    href: "/catalog?type=DIGITAL_DOWNLOAD",
    look: "bg-sun text-forest lg:-rotate-2",
  },
  {
    icon: IconHeartHandshake,
    title: "Service packs",
    body: "Fixed scope and price, like a CV rewrite.",
    href: "/catalog?type=SERVICE_PACK",
    look: "bg-white text-forest lg:mt-5 lg:rotate-1",
  },
  {
    icon: IconDevices,
    title: "Website packs",
    body: "A finished site with an agreed page count.",
    href: "/catalog?type=WEBSITE_PACK",
    look: "bg-danger text-white lg:mt-4 lg:-rotate-1",
  },
  {
    icon: IconCalendarClock,
    title: "Preorders",
    body: "Reserve something new before its release date.",
    href: "/catalog?type=PREORDER",
    look: "bg-brand-light text-forest lg:rotate-2",
  },
];

/** The four kinds of product as price tags hanging from one string. */
export function HangingTags() {
  return (
    <nav aria-label="What you can buy" className="relative">
      <svg
        viewBox="0 0 1200 40"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-x-0 top-0 hidden h-10 w-full lg:block"
        aria-hidden="true"
      >
        <path d="M0 2Q600 70 1200 2" fill="none" stroke="#e0b43c" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <ul className="em-page grid grid-cols-2 gap-3 pb-14 sm:gap-5 lg:grid-cols-4 lg:pb-20 lg:pt-3">
        {TAGS.map((tag) => (
          <li key={tag.title}>
            <Link
              href={tag.href}
              className={cn(
                "group flex h-full origin-top flex-col rounded-b-3xl rounded-t-[2.5rem] px-4 pb-5 pt-4 transition-transform duration-500 ease-out hover:rotate-0 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-white motion-reduce:transition-none sm:px-6 sm:pb-7",
                tag.look,
              )}
            >
              <span className="mx-auto size-4 rounded-full bg-forest ring-2 ring-gold" aria-hidden="true" />
              <tag.icon className="mt-4 size-9 sm:size-11" stroke={1.5} aria-hidden="true" />
              <span className="mt-5 flex items-center gap-1 font-display text-lg font-bold leading-tight sm:text-2xl">
                {tag.title}
                <IconArrowUpRight
                  className="size-5 shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
              <span className="mt-1.5 text-sm leading-5 sm:text-base sm:leading-6">{tag.body}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
