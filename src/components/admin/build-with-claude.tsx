"use client";

import { useActionState, useState } from "react";
import { createWithClaude } from "@/app/(app)/admin/actions";
import { Dialog, Glyph } from "./ui";

/** A start for the master prompt, with what Claude needs to know. */
export const PROMPT_TEMPLATE = `Who it is for:
What they should be able to do afterwards:
Topics to cover:
- 
- 
- 
Tone and length (for example: friendly, about 20 minutes):
Anything to avoid:

Material (paste the policy, manual or notes that the training is based on):
`;

const PROMPT_MAX = 60_000;

type Props = {
  section: "COMPLIANCE" | "PRODUCT";
  name: string;
  /** Claude can be reached. */
  claude: boolean;
  /** The videos would have Ava's voice, which is free. Otherwise Sanal's, which costs HeyGen credit. */
  freeVideos: boolean;
};

/** A new tile whose whole training Claude builds from one master prompt. */
export function BuildWithClaude({ section, name, claude, freeVideos }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-white px-3.5 font-semibold text-brand-ink hover:bg-[#e2eafb]"
      >
        <Glyph name="spark" className="size-4.5" />
        Build with Claude
      </button>
      {open && (
        <Dialog
          title={`Build a training with Claude in ${name}`}
          onClose={() => setOpen(false)}
          wide
        >
          {claude ? (
            <PromptForm section={section} freeVideos={freeVideos} />
          ) : (
            <div className="text-ink">
              <p>
                Claude isn&apos;t connected yet. Sign in on the server with{" "}
                <code className="rounded bg-canvas px-1.5 py-0.5">ant auth login</code>, or put an
                Anthropic API key in the server&apos;s settings, and open this again.
              </p>
              <button type="button" className="btn mt-5" onClick={() => setOpen(false)}>
                Close
              </button>
            </div>
          )}
        </Dialog>
      )}
    </>
  );
}

function PromptForm({ section, freeVideos }: { section: string; freeVideos: boolean }) {
  const [error, create, busy] = useActionState(createWithClaude, null);
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const enough = title.trim().length >= 2 && prompt.trim().length >= 20;
  return (
    <form action={create} className="text-ink">
      <input type="hidden" name="section" value={section} />
      <input type="hidden" name="cover" value="royal" />
      <input type="hidden" name="icon" value="book" />
      <p className="text-muted">
        Write everything about the training in one prompt. Claude plans the sections and topics,
        writes every topic with animated scenes and questions, and writes the final assessment for
        the certificate. You watch it happen, change what you like, and publish when you are happy.
      </p>
      <label className="mt-4 block">
        <span className="mb-1 block font-semibold">Name of the training</span>
        <input
          name="name"
          autoFocus
          required
          maxLength={60}
          className="field"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <div className="mt-4">
        <div className="mb-1 flex flex-wrap items-end justify-between gap-2">
          <label htmlFor="master-prompt" className="font-semibold">
            Master prompt
          </label>
          {!prompt.trim() && (
            <button
              type="button"
              className="cursor-pointer text-sm font-semibold text-accent hover:underline"
              onClick={() => setPrompt(PROMPT_TEMPLATE)}
            >
              Start from a template
            </button>
          )}
        </div>
        <textarea
          id="master-prompt"
          name="prompt"
          required
          rows={12}
          maxLength={PROMPT_MAX}
          value={prompt}
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="What is the training about, who is it for, which topics should it cover? You can paste a whole policy or manual."
          className="field block resize-y py-2.5 leading-relaxed"
        />
        <p className="mt-1 flex justify-between gap-3 text-sm text-muted">
          <span>
            Claude takes facts only from your material, and lists anything an expert should check.
          </span>
          <span className="shrink-0 tabular-nums">
            {prompt.length.toLocaleString("en-US")} / {PROMPT_MAX.toLocaleString("en-US")}
          </span>
        </p>
      </div>
      {freeVideos ? (
        <label className="mt-4 flex items-start gap-3">
          <input
            type="checkbox"
            name="videos"
            defaultChecked
            className="mt-1 size-4.5 accent-brand"
          />
          <span>
            Make the animated videos when everything is written
            <span className="block text-sm text-muted">
              Free: Ava&apos;s voice, made on this computer.
            </span>
          </span>
        </label>
      ) : (
        <p className="mt-4 text-sm text-muted">
          The videos have Sanal&apos;s voice, which uses HeyGen credit, so you make them yourself
          when the words are right.
        </p>
      )}
      <p className="mt-4 rounded-lg bg-brand-soft/60 px-3 py-2 text-sm">
        This uses Claude credit: one request for the plan, one for each topic, and one for the final
        assessment, usually 12 to 25 requests.
      </p>
      {error && (
        <p role="alert" className="mt-4 font-semibold text-danger">
          {error}
        </p>
      )}
      <div className="mt-6 flex items-center gap-4">
        <button className="btn gap-2" disabled={busy || !enough}>
          <Glyph name="spark" />
          {busy ? "Starting…" : "Build the training"}
        </button>
        <p className="text-sm text-muted">Learners don&apos;t see it until you publish.</p>
      </div>
    </form>
  );
}
