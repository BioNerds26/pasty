import { Video } from "lucide-react";

import { getYouTubeId } from "../lib/practice";
import Modal from "./Modal";

export default function VideoModal({ open, onClose, videoUrl }) {
  const id = getYouTubeId(videoUrl);

  return (
    <Modal open={open} onClose={onClose} title="Video explanation">
      {id ? (
        <div className="aspect-video w-full overflow-hidden rounded-xl bg-black">
          <iframe
            // The key restarts the player each time the pop-up reopens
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
        <div className="flex flex-col items-center gap-3 rounded-xl bg-muted px-6 py-14 text-center">
          <Video className="size-8 text-muted-foreground" />
          <p className="font-medium">No video for this question yet</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            The explanation video for this question hasn't been added. Check back soon.
          </p>
        </div>
      )}
    </Modal>
  );
}
