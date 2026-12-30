import Link from "next/link";

/** The "see everything" button beside a short list. */
export default function AllLink({ href, of }: { href: string; of: string }) {
  return (
    <Link
      href={href}
      aria-label={`ดู ${of} ทั้งหมด`}
      className="shrink-0 rounded-full border border-line/10 px-3.5 py-1.5 text-xs text-muted transition-colors hover:border-cyan/40 hover:text-cyan"
    >
      ทั้งหมด
    </Link>
  );
}
