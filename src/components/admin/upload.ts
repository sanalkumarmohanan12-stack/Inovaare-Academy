async function send(file: File, kind: "picture" | "video") {
  const response = await fetch(`/api/admin/media?kind=${kind}`, {
    method: "POST",
    headers: { "content-type": "application/octet-stream" },
    body: file,
  }).catch(() => null);
  const answer = await response?.json().catch(() => null);
  if (!response?.ok) {
    throw new Error(answer?.error ?? "That didn't work. Check your connection, and try again.");
  }
  return answer;
}

export const uploadPicture = (
  file: File,
): Promise<{ name: string; width: number; height: number }> => send(file, "picture");

/** Uploads an MP4. The browser measures how long it is. */
export async function uploadVideo(file: File): Promise<{ name: string; ms: number }> {
  const url = URL.createObjectURL(file);
  try {
    const ms = await new Promise<number>((done, fail) => {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.onloadedmetadata = () => done(Math.round(video.duration * 1000));
      video.onerror = () => fail(new Error("This video can't be played. Use an MP4 file."));
      video.src = url;
    });
    if (!Number.isFinite(ms) || ms < 1)
      throw new Error("This video can't be played. Use an MP4 file.");
    return { ...(await send(file, "video")), ms };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** The order and the first words of a walkthrough, from names such as "3.Click on +Create Intake button.png". */
export function sortScreens(files: File[]) {
  return files
    .map((file) => {
      const [, number, rest] = /^\s*(\d+)?[\s.)_-]*(.*?)\.[^.]+$/.exec(file.name) ?? [
        ,
        ,
        file.name,
      ];
      const words = (rest ?? "")
        .replace(/[_]+/g, " ")
        .replace(/\s+/g, " ")
        .replace(/''/g, '"')
        .trim();
      return { file, number: number ? Number(number) : Infinity, words };
    })
    .sort(
      (a, b) => a.number - b.number || a.words.localeCompare(b.words, undefined, { numeric: true }),
    );
}
