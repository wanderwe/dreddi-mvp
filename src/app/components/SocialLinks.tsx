import { Instagram, Youtube } from "lucide-react";
import type { ReactNode } from "react";
import { Tooltip } from "@/app/components/ui/Tooltip";

// Dreddi's own accounts. The reels there show use cases better than the site does, so the homepage
// points visitors who came straight to the site to them. utm_source is not added: these are outbound.
function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden
    >
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />
    </svg>
  );
}

// Path from simple-icons; lucide has no Threads logo.
function ThreadsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d="M18.263 11.097c-.03-3.486-1.92-5.586-5.111-5.586-2.13 0-3.922.963-4.863 2.499l2.062 1.438c.535-.843 1.272-1.543 2.628-1.543 1.528 0 2.318.85 2.544 2.431a15 15 0 0 0-2.236-.173c-4.125 0-6.068 1.867-6.068 4.336s1.943 3.99 4.804 3.99c3.139 0 5.013-2.115 5.781-4.735.798.361 1.348 1.204 1.348 2.47 0 3.387-3.907 5.232-7.22 5.232-4.885 0-8.077-3.207-8.077-8.424 0-6.392 4.223-10.487 9.9-10.487 3.808 0 5.69 1.671 6.97 3.914l2.108-1.475C21.44 2.078 18.331 0 13.663 0 6.227 0 1.168 5.277 1.168 12.934c0 7 4.953 11.066 10.856 11.066 4.878 0 9.809-2.846 9.809-7.716 0-2.545-1.46-4.231-3.569-5.187m-6.33 4.855c-1.077 0-2.026-.512-2.026-1.453 0-1.483 1.822-1.934 3.606-1.934.678 0 1.34.045 1.927.173-.422 1.927-1.671 3.215-3.508 3.214Z" />
    </svg>
  );
}

// English accounts first; TikTok, which is in Ukrainian, last.
const SOCIAL_LINKS: { name: string; href: string; icon: ReactNode }[] = [
  {
    name: "Instagram",
    href: "https://www.instagram.com/dreddi.knows",
    icon: <Instagram className="h-5 w-5" aria-hidden />,
  },
  {
    name: "YouTube",
    href: "https://www.youtube.com/@Dreddiknows",
    icon: <Youtube className="h-5 w-5" aria-hidden />,
  },
  {
    name: "Threads",
    href: "https://www.threads.com/@dreddi.knows",
    icon: <ThreadsIcon className="h-[18px] w-[18px]" />,
  },
  {
    name: "TikTok",
    href: "https://www.tiktok.com/@dreddi.com",
    icon: <TikTokIcon className="h-[18px] w-[18px]" />,
  },
];

// The four icons alone, for the footer (every page) and under the homepage buttons.
export function SocialIcons({ small = false }: { small?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {SOCIAL_LINKS.map((link) => (
        <Tooltip key={link.name} label={link.name}>
          <a
            href={link.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={link.name}
            className={`inline-flex ${small ? "h-8 w-8 [&_svg]:h-4 [&_svg]:w-4" : "h-9 w-9"} items-center justify-center rounded-full border border-tone-white/10 text-tone-200 transition hover:border-accent-300/50 hover:text-accent-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-300/70`}
          >
            {link.icon}
          </a>
        </Tooltip>
      ))}
    </div>
  );
}

export function SocialLinks({
  label,
  className,
}: {
  label: string;
  className?: string;
}) {
  // Centred on a phone, under the full-width buttons; left-aligned with the buttons on desktop.
  return (
    <div
      className={`flex flex-col items-center gap-2 md:flex-row md:flex-wrap md:gap-x-3 ${className ?? ""}`}
    >
      <span className="text-sm text-tone-300/80">{label}</span>
      <SocialIcons />
    </div>
  );
}
