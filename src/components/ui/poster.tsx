import Image from "next/image";

interface PosterProps {
  path: string | null;
  title: string;
  /** Responsive `sizes` hint; defaults suit grid cards. */
  sizes?: string;
  priority?: boolean;
  className?: string;
}

/**
 * TMDB poster with a typographic fallback, so titles without artwork still
 * look intentional instead of showing a broken image.
 */
export function Poster({
  path,
  title,
  sizes = "(min-width: 1024px) 200px, 40vw",
  priority,
  className = "",
}: PosterProps) {
  return (
    <div className={`bg-ink-3 relative aspect-[2/3] overflow-hidden ${className}`}>
      {path ? (
        <Image
          src={path}
          alt=""
          fill
          sizes={sizes}
          preload={priority}
          fetchPriority={priority ? "high" : undefined}
          className="object-cover"
        />
      ) : (
        <div className="flex h-full items-center justify-center p-3 text-center">
          <span className="marquee-text text-paper-dim/70 text-xl break-words">{title}</span>
        </div>
      )}
    </div>
  );
}
