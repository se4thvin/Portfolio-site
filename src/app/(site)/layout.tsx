import Navbar from "@/components/navbar";

/**
 * The résumé door.
 *
 * The reading-width container and the dock live here rather than in the root
 * layout so /world can be full-bleed. A route group keeps the URLs unchanged.
 */
export default function SiteLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className="mx-auto max-w-2xl px-6 py-12 sm:py-24">
      {children}
      <Navbar />
    </div>
  );
}
