/** Skeleton shown while a title streams in: same geometry as the real page, so nothing jumps. */
export default function TitleLoading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 pt-10 pb-12 sm:px-6 md:grid-cols-[260px_1fr] md:gap-12 md:pt-16 lg:grid-cols-[300px_1fr]">
        <div className="ticket bg-ink-2 mx-auto w-52 overflow-hidden rounded-xl md:w-full">
          <div className="skeleton aspect-[2/3]" />
          <div className="ticket-stub h-[4.75rem]" />
        </div>
        <div className="flex flex-col justify-end gap-4">
          <div className="skeleton h-3 w-20 rounded" />
          <div className="skeleton h-16 w-3/4 rounded-lg" />
          <div className="skeleton h-4 w-64 rounded" />
          <div className="flex gap-2">
            {Array.from({ length: 3 }, (_, index) => (
              <div key={index} className="skeleton h-6 w-20 rounded-full" />
            ))}
          </div>
          <div className="space-y-2 pt-2">
            <div className="skeleton h-4 w-full max-w-2xl rounded" />
            <div className="skeleton h-4 w-full max-w-xl rounded" />
            <div className="skeleton h-4 w-2/3 max-w-lg rounded" />
          </div>
        </div>
      </div>
    </div>
  );
}
