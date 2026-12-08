"use client";

import Image from "next/image";
import { useState } from "react";

/**
 * Lightweight YouTube embed: shows the thumbnail and only loads the player
 * (≈1 MB of third-party JS) when the visitor asks for it. Uses the
 * privacy-enhanced youtube-nocookie domain.
 */
export function Trailer({ videoKey, name, playLabel }: { videoKey: string; name: string; playLabel: string }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="border-line bg-ink-2 relative aspect-video overflow-hidden rounded-xl border">
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${videoKey}?autoplay=1&rel=0`}
          title={name}
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 size-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label={playLabel}
          className="group absolute inset-0 flex items-center justify-center"
        >
          <Image
            src={`https://i.ytimg.com/vi/${videoKey}/hqdefault.jpg`}
            alt=""
            fill
            // YouTube serves one fixed size; skip the TMDB loader and srcset.
            unoptimized
            className="object-cover opacity-80 transition-opacity group-hover:opacity-100"
          />
          <span className="text-ink relative flex size-18 items-center justify-center rounded-full bg-[var(--tint)] shadow-[0_0_40px_-4px_var(--tint)] transition-transform group-hover:scale-110">
            <svg aria-hidden viewBox="0 0 24 24" className="ml-1 size-8" fill="currentColor">
              <path d="M8 5.5v13l11-6.5z" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}
