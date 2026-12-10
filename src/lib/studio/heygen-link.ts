import "server-only";
import { db } from "../db";
import { saveVideo } from "../media";
import { download, getVideo, StudioError } from "./heygen";
import { needsOfDraft } from "./jobs";
import type { LoadedTraining } from "./training";

// A video that HeyGen has made already, such as one whose making was cut off, put in an instructor step. Asking HeyGen
// for a finished video doesn't cost anything. The video becomes the step's, as if the app had made it.

/** HeyGen's video IDs: 32 letters and digits, as in https://app.heygen.com/videos/<id>. */
const VIDEO_ID = /\b([0-9a-f]{32})\b/i;

/** Where HeyGen keeps its videos. Nothing is downloaded from anywhere else. */
const HEYGEN_FILES = /(^|\.)heygen\.(ai|com)$/;

export async function connectHeyGenVideo(
  training: LoadedTraining,
  stepId: string,
  link: string,
  userId: string,
): Promise<string | null> {
  const step = training.draft.sections
    .flatMap((s) => s.topics)
    .flatMap((t) => t.steps)
    .find((s) => s.id === stepId);
  if (step?.type !== "instructor") return "This step isn't an instructor video.";
  const videoId = VIDEO_ID.exec(link.trim())?.[1]?.toLowerCase();
  if (!videoId) {
    return "Paste the video's link from HeyGen, such as https://app.heygen.com/videos/…, or its ID.";
  }
  const need = needsOfDraft(training.draft, training.product.name).find(
    (n) => n.stepId === stepId && n.part === "main",
  );
  if (need?.kind !== "INSTRUCTOR") return "Write what Sanal says first.";

  const video = await getVideo(videoId).catch((error) => {
    throw new StudioError(
      error instanceof StudioError
        ? `HeyGen doesn't show this video: ${error.message}`
        : "HeyGen didn't answer. Try again in a minute.",
    );
  });
  if (video.status === "failed") {
    return `HeyGen couldn't make this video. ${video.failure_message ?? ""}`.trim();
  }
  if (video.status !== "completed" || !video.video_url) {
    return "HeyGen is still making this video. Try again when it is finished in HeyGen.";
  }
  const url = new URL(video.video_url);
  if (url.protocol !== "https:" || !HEYGEN_FILES.test(url.hostname)) {
    return "HeyGen gave an unexpected address for this video.";
  }
  const file = await saveVideo(await download(url.href)).catch(() => {
    throw new StudioError("The video couldn't be downloaded from HeyGen. Try again.");
  });
  const made = { file, ms: Math.max(1, Math.round((video.duration ?? 0) * 1000)) };
  const done = {
    status: "DONE",
    progress: 100,
    error: null,
    output: made,
    externalId: videoId,
    finishedAt: new Date(),
  } as const;
  // The step's own job, so that it is found as made. One that is still waiting for HeyGen stops waiting.
  await db.studioJob.upsert({
    where: { id: need.key },
    create: {
      id: need.key,
      kind: need.kind,
      input: need.input,
      trainingId: training.id,
      createdById: userId,
      ...done,
    },
    update: done,
  });
  return null;
}
