import Image from "next/image";
import type { CastMember } from "@/domain/catalog";
import type { Dictionary } from "@/i18n/dictionaries/en";
import { Rail } from "@/components/ui/rail";

export function CastRail({ cast, dict }: { cast: CastMember[]; dict: Dictionary }) {
  return (
    <Rail label={dict.title.cast} previous={dict.common.previous} next={dict.common.next}>
      {cast.map((member) => (
        <figure key={member.id} className="w-28 shrink-0 text-center sm:w-32">
          <div className="bg-ink-3 ring-line relative mx-auto size-24 overflow-hidden rounded-full ring-1 sm:size-28">
            {member.profilePath ? (
              <Image src={member.profilePath} alt="" fill sizes="112px" className="object-cover" />
            ) : (
              <span aria-hidden className="marquee-text text-muted flex h-full items-center justify-center text-3xl">
                {member.name
                  .split(" ")
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join("")}
              </span>
            )}
          </div>
          <figcaption className="mt-2.5">
            <span className="text-paper line-clamp-1 text-sm font-medium">{member.name}</span>
            {member.character && <span className="text-muted line-clamp-1 text-xs">{member.character}</span>}
          </figcaption>
        </figure>
      ))}
    </Rail>
  );
}
