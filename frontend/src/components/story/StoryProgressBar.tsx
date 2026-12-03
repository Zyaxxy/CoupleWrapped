interface StoryProgressBarProps {
  total: number;
  current: number;
  progress: number;
  onJump: (idx: number) => void;
}

export function StoryProgressBar({
  total,
  current,
  progress,
  onJump,
}: StoryProgressBarProps) {
  return (
    <div className="flex w-full gap-1.5" role="tablist" aria-label="Story slides">
      {Array.from({ length: total }).map((_, idx) => {
        const fill = idx < current ? 100 : idx === current ? progress : 0;
        return (
          <button
            key={idx}
            type="button"
            role="tab"
            aria-selected={idx === current}
            aria-label={`Go to slide ${idx + 1}`}
            onClick={(e) => {
              e.stopPropagation();
              onJump(idx);
            }}
            className="group relative flex h-5 flex-1 items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C8F560]"
          >
            <span className="block h-2 w-full overflow-hidden border border-[#16141A] bg-[#FAF6F0]/35">
              <span
                className="block h-full bg-[#C8F560] transition-[width] duration-100 ease-linear"
                style={{ width: `${fill}%` }}
              />
            </span>
          </button>
        );
      })}
    </div>
  );
}
