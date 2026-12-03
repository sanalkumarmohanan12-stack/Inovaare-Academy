import type { useLiveAvatar } from "../use-live-avatar";

type LiveAvatar = ReturnType<typeof useLiveAvatar>;

type Props = {
  name: string;
  sandbox: boolean;
  avatar: Omit<LiveAvatar, "videoRef">;
  videoRef: LiveAvatar["videoRef"];
};

/** The instructor on video. They speak each step and answer questions. */
export function LiveInstructor({ name, sandbox, avatar, videoRef }: Props) {
  const live = avatar.status === "live";
  return (
    <section
      aria-label="Live instructor"
      className="overflow-hidden rounded-xl border border-line bg-surface"
    >
      <div className={`relative bg-stage text-white ${live ? "aspect-video" : ""}`}>
        <video
          ref={videoRef}
          autoPlay
          playsInline
          aria-label={`Live video of ${name}, your instructor`}
          className={live ? "size-full object-contain" : "hidden"}
        />
        {live ? (
          <p className="absolute top-2 left-2 rounded-md bg-stage/80 px-2 py-0.5 text-sm font-semibold">
            {name} (AI){avatar.speaking ? " is speaking" : " is listening"}
          </p>
        ) : (
          <div className="p-4">
            {avatar.status === "connecting" ? (
              <>
                <p role="status">{name} is joining…</p>
                <button type="button" className="btn-quiet mt-3" onClick={avatar.stop}>
                  Cancel
                </button>
              </>
            ) : (
              <>
                <p>Take this lesson live. {name} speaks each step and answers your questions.</p>
                <button type="button" className="btn mt-3" onClick={avatar.start}>
                  Start live session
                </button>
                {sandbox && (
                  <p className="mt-2 text-sm text-white/75">
                    Test mode: sessions end after about a minute.
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>

      {avatar.notice && (
        <p role="alert" className="bg-brand-soft px-4 py-3">
          {avatar.notice}
        </p>
      )}

      {live && (
        <div className="flex flex-wrap gap-2 p-3">
          <button
            type="button"
            className="btn-quiet"
            aria-pressed={avatar.micOn}
            onClick={avatar.toggleMic}
          >
            {avatar.micOn ? "Mute microphone" : "Ask out loud"}
          </button>
          <button
            type="button"
            className="btn-quiet"
            onClick={avatar.interrupt}
            disabled={!avatar.speaking}
          >
            Stop talking
          </button>
          <button type="button" className="btn-quiet" onClick={avatar.stop}>
            End session
          </button>
        </div>
      )}

      {(live || avatar.messages.length > 0) && (
        <div className="border-t border-line p-3">
          <h2 className="font-bold">Conversation</h2>
          <ul aria-live="polite" className="mt-2 flex max-h-52 flex-col gap-2 overflow-y-auto">
            {avatar.messages.map((m) => (
              <li key={m.id}>
                <span className="block text-sm font-semibold text-muted">
                  {m.from === "learner" ? "You" : name}
                </span>
                {m.text}
              </li>
            ))}
          </ul>
          {live && (
            <form
              className="mt-3 flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                const form = event.currentTarget;
                const question = String(new FormData(form).get("question")).trim();
                if (!question) return;
                avatar.ask(question);
                form.reset();
              }}
            >
              <input
                className="field"
                name="question"
                aria-label={`Ask ${name} a question`}
                placeholder="Type a question"
                autoComplete="off"
                maxLength={500}
              />
              <button className="btn">Ask</button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
