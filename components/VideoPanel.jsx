import { CirclePlay, Video, X } from "lucide-react";

import { getYouTubeId } from "../lib/practice";

// The video explanation, shown beside the question (desktop) or under it (mobile).
export default function VideoPanel({ videoUrl, onClose }) {
  const id = getYouTubeId(videoUrl);

  return (
    <div className="overflow-hidden rounded-2xl border border-border/60 bg-card shadow-none">
      <div className="flex items-center justify-between gap-3 px-4 py-2.5">
        <h3 className="flex items-center gap-2 text-sm font-semibold">
          <CirclePlay className="size-4 text-primary" /> Video explanation
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-border/60 bg-transparent px-3 text-xs font-medium transition hover:bg-muted"
        >
          <X className="size-3.5" /> Close Video
        </button>
      </div>

      {id ? (
        <div className="aspect-video w-full bg-black">
          <iframe
            // the key restarts the player for a different video
            key={id}
            className="size-full"
            src={`https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`}
            title="Video explanation"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
          />
        </div>
      ) : (
        <div className="flex flex-col items-center gap-2 bg-muted px-6 py-10 text-center">
          <Video className="size-7 text-muted-foreground" />
          <p className="text-sm font-medium">No video for this question yet</p>
          <p className="max-w-xs text-xs text-muted-foreground">
            The explanation video hasn't been added. Check back soon.
          </p>
        </div>
      )}
    </div>
  );
}
