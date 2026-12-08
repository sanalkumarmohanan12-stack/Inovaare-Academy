"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { removeSignature, saveSigner } from "@/app/(app)/admin/actions";
import { Certificate } from "@/components/certificate/certificate";
import {
  ASSESSMENT,
  ASSESSMENT_ID,
  PASS_MARK,
  PRACTICE,
  PRACTICE_TRIES,
  unfinishedQuestion,
  type DraftAssessment,
  type DraftQuestion,
  type DraftSection,
} from "@/lib/studio/draft";
import { QuestionList } from "./question-list";
import { Glyph } from "./ui";

type Edit = (edit: (questions: DraftQuestion[]) => DraftQuestion[]) => void;

type ListProps = {
  open: string | null;
  onOpen: (id: string | null) => void;
  onDelete: (id: string) => void;
};

function Heading({
  kicker,
  title,
  children,
}: {
  kicker: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <p className="text-sm font-semibold tracking-wide text-muted uppercase">{kicker}</p>
      <h2 className="mt-1 text-2xl font-bold">{title}</h2>
      <div className="mt-3 max-w-3xl rounded-xl border border-line bg-surface px-4 py-3 leading-relaxed">
        {children}
      </div>
    </>
  );
}

/** How far a list of questions is, for the tree on the left. */
export const countOf = (questions: DraftQuestion[] | undefined) => {
  const all = questions ?? [];
  return { all: all.length, open: all.filter((q) => unfinishedQuestion(q)).length };
};

/** The knowledge check at the end of a section. */
export function PracticePanel({
  section,
  onChange,
  ...list
}: ListProps & { section: DraftSection; onChange: Edit }) {
  const questions = section.practice ?? [];
  return (
    <div className="max-w-4xl">
      <Heading kicker={section.title.trim() || "Section without a name"} title={PRACTICE}>
        Learners answer these questions at the end of this section. They aren&apos;t scored. After a
        wrong answer, learners try again. After {PRACTICE_TRIES} wrong answers, they see the right
        answer and why it is right.
      </Heading>
      {questions.length === 0 && (
        <p className="mt-5 text-muted">
          There is no knowledge check yet. Add a question, and learners get one after the last topic
          of this section.
        </p>
      )}
      <QuestionList questions={questions} max={10} onChange={onChange} {...list} />
    </div>
  );
}

type AssessmentProps = ListProps & {
  slug: string;
  assessment: DraftAssessment | undefined;
  /** What learners see now. */
  status: "draft" | "live" | "changed";
  onChange: (edit: (assessment: DraftAssessment) => DraftAssessment) => void;
  onPublish: () => void;
};

/** The final assessment, which learners have to pass to get the certificate. */
export function AssessmentPanel({
  slug,
  assessment,
  status,
  onChange,
  onPublish,
  ...list
}: AssessmentProps) {
  const questions = assessment?.questions ?? [];
  const passMark = assessment?.passMark ?? PASS_MARK;
  const needed = Math.ceil((questions.length * passMark) / 100);
  return (
    <div className="max-w-4xl">
      <Heading kicker="After the last section" title={ASSESSMENT}>
        Learners take the final assessment after everything else. Each question counts once. Those
        who answer enough of them correctly pass, and get their certificate. Those who don&apos;t
        can try again.
      </Heading>

      <div className="mt-5 flex flex-wrap items-end gap-x-6 gap-y-3">
        <div>
          <label htmlFor="pass-mark" className="mb-1 block font-semibold">
            Pass mark
          </label>
          <div className="flex items-center gap-2">
            <input
              id="pass-mark"
              type="number"
              min={1}
              max={100}
              className="field w-24 tabular-nums"
              value={passMark}
              onChange={(event) => {
                const value = Math.round(Number(event.target.value));
                if (!Number.isFinite(value)) return;
                const mark = Math.min(100, Math.max(1, value));
                onChange((a) => ({ ...a, passMark: mark }));
              }}
            />
            <span className="font-semibold">%</span>
          </div>
        </div>
        {questions.length > 0 && (
          <p className="pb-2.5 text-muted">
            Learners need {needed} of {questions.length} correct answers.
          </p>
        )}
        <div className="ml-auto flex flex-wrap items-center gap-2 pb-0.5">
          <span
            className={`rounded-full px-3 py-0.5 text-sm font-semibold ${
              status === "live" ? "bg-[#e0f4e8] text-[#17613a]" : "bg-line text-ink"
            }`}
          >
            {status === "live"
              ? "Published"
              : status === "changed"
                ? "Changes not published"
                : "Not published"}
          </span>
          {questions.length > 0 && (
            <Link href={`/admin/${slug}/preview/${ASSESSMENT_ID}`} className="btn-quiet gap-2">
              <Glyph name="eye" />
              Preview
            </Link>
          )}
          <button
            type="button"
            className="btn"
            disabled={questions.length === 0}
            onClick={onPublish}
          >
            Publish
          </button>
        </div>
      </div>

      {questions.length === 0 && (
        <p className="mt-5 text-muted">
          There is no final assessment yet. Add questions, and publish the training to give it to
          learners.
        </p>
      )}
      <QuestionList
        questions={questions}
        max={40}
        onChange={(edit) => onChange((a) => ({ ...a, questions: edit(a.questions) }))}
        {...list}
      />
    </div>
  );
}

type CertificateProps = {
  trainingId: string;
  name: string;
  first: { signer: string | null; signerTitle: string | null; signature: string | null };
  /** The final assessment has questions. */
  assessed: boolean;
  onAssessment: () => void;
};

const FAILED = "That didn't work. Check your connection, and try again.";

/** Who signs the certificate, their signature, and how the certificate looks. */
export function CertificatePanel({
  trainingId,
  name,
  first,
  assessed,
  onAssessment,
}: CertificateProps) {
  const [signer, setSigner] = useState(first.signer ?? "");
  const [signerTitle, setSignerTitle] = useState(first.signerTitle ?? "");
  const [signature, setSignature] = useState(first.signature);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(true);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const picker = useRef<HTMLInputElement>(null);

  /** Saves the name and title a moment after the last key. */
  function later(next: { signer: string; signerTitle: string }) {
    setSaved(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(next), 700);
  }
  async function save(next = { signer, signerTitle }) {
    clearTimeout(timer.current);
    try {
      await saveSigner(trainingId, next.signer, next.signerTitle);
      setSaved(true);
    } catch {
      setError(FAILED);
    }
  }

  async function upload(file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy(true);
    try {
      const response = await fetch(`/api/admin/trainings/${trainingId}/certificate`, {
        method: "POST",
        headers: { "content-type": "application/octet-stream" },
        body: file,
      });
      const answer = (await response.json().catch(() => ({}))) as {
        signature?: string;
        error?: string;
      };
      if (!response.ok || !answer.signature) throw new Error(answer.error ?? FAILED);
      setSignature(answer.signature);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : FAILED);
    } finally {
      setBusy(false);
      if (picker.current) picker.current.value = "";
    }
  }

  return (
    <div className="max-w-5xl">
      <Heading kicker="For learners who pass" title="Certificate">
        Learners get this certificate when they pass the final assessment, with their name, the date
        and their score. They can download it as a PDF. A certificate keeps the signature it was
        given with.
        {!assessed && (
          <>
            {" "}
            <strong>There is no final assessment yet.</strong>{" "}
            <button
              type="button"
              onClick={onAssessment}
              className="cursor-pointer font-semibold text-brand underline"
            >
              Add its questions
            </button>
            , so that learners can earn the certificate.
          </>
        )}
      </Heading>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="signer" className="mb-1 block font-semibold">
            Signed by
          </label>
          <input
            id="signer"
            className="field"
            maxLength={80}
            placeholder="Name"
            value={signer}
            onChange={(event) => {
              setSigner(event.target.value);
              later({ signer: event.target.value, signerTitle });
            }}
          />
        </div>
        <div>
          <label htmlFor="signer-title" className="mb-1 block font-semibold">
            Title
          </label>
          <input
            id="signer-title"
            className="field"
            maxLength={100}
            placeholder="Such as Director of Training"
            value={signerTitle}
            onChange={(event) => {
              setSignerTitle(event.target.value);
              later({ signer, signerTitle: event.target.value });
            }}
          />
        </div>
      </div>

      <div className="mt-4">
        <p className="mb-1 font-semibold">Signature</p>
        <div className="flex flex-wrap items-center gap-3">
          {signature && (
            // The media route needs the admin's cookies, which Next's image optimizer doesn't send.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/media/${signature}`}
              alt="The signature"
              className="h-14 max-w-60 rounded-lg border border-line bg-white object-contain px-3 py-1"
            />
          )}
          <input
            ref={picker}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            tabIndex={-1}
            onChange={(event) => void upload(event.target.files?.[0])}
          />
          <button
            type="button"
            className="btn-quiet gap-2"
            disabled={busy}
            onClick={() => picker.current?.click()}
          >
            <Glyph name="upload" className="size-4.5" />
            {busy ? "Uploading…" : signature ? "Upload another" : "Upload the signature"}
          </button>
          {signature && (
            <button
              type="button"
              className="min-h-11 cursor-pointer rounded-lg px-3 font-semibold text-[#a3292c] hover:bg-[#fdf0f0]"
              onClick={() =>
                void removeSignature(trainingId).then(
                  () => setSignature(null),
                  () => setError(FAILED),
                )
              }
            >
              Remove
            </button>
          )}
        </div>
        <p className="mt-1 text-sm text-muted">
          A picture or a photo of the signature on white paper. The paper is taken away.
        </p>
      </div>

      {error && (
        <p role="alert" className="mt-3 font-semibold text-[#a3292c]">
          {error}
        </p>
      )}

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <h3 className="mr-auto text-lg font-bold">Preview</h3>
        <p role="status" className="text-sm text-muted">
          {saved ? "" : "Saving…"}
        </p>
        <button
          type="button"
          className="btn-quiet gap-2"
          onClick={async () => {
            await save();
            // A file to download, after the name and title are saved.
            const link = document.createElement("a");
            link.href = `/api/admin/trainings/${trainingId}/certificate`;
            link.download = "";
            link.click();
          }}
        >
          <Glyph name="upload" className="size-4.5 rotate-180" />
          Download as PDF
        </button>
      </div>
      <div className="mt-3">
        <Certificate
          data={{
            id: null,
            learnerName: null,
            trainingName: name,
            issuedAt: null,
            score: null,
            signer: signer.trim() || null,
            signerTitle: signerTitle.trim() || null,
            signature,
          }}
        />
      </div>
    </div>
  );
}
