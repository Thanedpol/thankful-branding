import { PARTNERS } from "@/lib/partners";

/**
 * Logo grid of organizations Thank has worked with. Each logo sits on the
 * background its official file is drawn for (white, or dark for white-text
 * logos) rather than being recoloured; same tile height for every logo so
 * the grid stays even whatever each file's proportions are. Plain <img>: the
 * files are small, local and already sized, so the optimizer adds nothing.
 */
export default function PartnerLogos({
  columns = "grid-cols-2 sm:grid-cols-4",
  className = "",
}: {
  columns?: string;
  className?: string;
}) {
  return (
    <ul className={`grid gap-3 ${columns} ${className}`}>
      {PARTNERS.map((p) => (
        <li
          key={p.name}
          title={p.name}
          className={`flex h-20 items-center justify-center rounded-xl px-4 py-3 ${
            p.dark ? "bg-[#0b1020] ring-1 ring-white/10" : "bg-white"
          }`}
        >
          {p.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={p.logo}
              alt={p.name}
              loading="lazy"
              decoding="async"
              className="max-h-12 w-auto max-w-full object-contain"
            />
          ) : (
            <span className="text-center font-display text-sm font-bold leading-tight text-neutral-800">
              {p.name}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
