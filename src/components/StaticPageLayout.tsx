import type { ReactNode } from "react";

type StaticPageLayoutProps = {
  children: ReactNode;
  className?: string;
  id?: string;
};

export function StaticPageLayout({ children, className = "", id }: StaticPageLayoutProps) {
  return (
    <main className="relative min-h-screen overflow-hidden bg-[var(--surface-page)] text-tone-100">

      <div id={id} className={`relative mx-auto w-full max-w-3xl px-6 py-14 sm:py-16 ${className}`}>
        {children}
      </div>
    </main>
  );
}
