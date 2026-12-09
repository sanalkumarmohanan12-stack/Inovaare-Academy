// The scrolling story of presentation.html. Each chapter pins a Remotion scene full screen behind its words; scrolling
// (or a clicker) moves through the chapter's beats. A "scrub" chapter's animation follows the scroll, frame by frame;
// a "play" chapter plays while it's on screen. The words live in presentation.html, in <script id="story-data">.
// Build with: npx tsx presentation/web/build.ts
import "@fontsource-variable/source-sans-3";
import { Player, type PlayerRef } from "@remotion/player";
import { useEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { SCENES, type SceneId } from "../story-list";

type Card = { title: string; text: string; tone?: "red" | "cyan" | "white" | "amber" };
type Beat = {
  kicker?: string; text: string; sub?: string; list?: string[]; cards?: Card[];
  /** Where the words sit. */
  align?: "left" | "right" | "center" | "top" | "bottom" | "top-left" | "bottom-right";
  /** "line" for the big line of the story. */
  style?: "line";
  /** The frame the scene shows at this beat: in a scrub chapter it is reached by scrolling, in a play chapter it jumps there. */
  at?: number;
  note?: string;
};
type Chapter = { id: string; label: string; scene: SceneId; from?: number; to?: number; loopFrom?: number; mode: "scrub" | "play"; beats: Beat[] };

const story: { chapters: Chapter[] } = JSON.parse(document.getElementById("story-data")!.textContent!);
const chapters = story.chapters;

/** Text with **bold** marked and line breaks, made safe to put in the page. */
const rich = (text: string) =>
  text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br>");
const Rich: React.FC<{ text: string; as?: "p" | "div" | "span" | "h2"; className?: string }> = ({ text, as: Tag = "div", className }) => (
  <Tag className={className} dangerouslySetInnerHTML={{ __html: rich(text) }} />
);

const vh = () => window.innerHeight;

/** The frame to show at a scroll position s, counted in beats from the chapter's start (0 … beats). */
const frameAt = (c: Chapter, s: number) => {
  const from = c.from ?? 0, to = c.to ?? SCENES[c.scene].frames - 1, n = c.beats.length;
  const keys = c.beats.map((b, i) => [i, b.at ?? from + ((to - from) * i) / n] as const);
  keys.push([n, to]);
  if (s <= 0) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [s0, f0] = keys[i], [s1, f1] = keys[i + 1];
    if (s <= s1) return f0 + ((f1 - f0) * (s - s0)) / (s1 - s0);
  }
  return to;
};

const ChapterView: React.FC<{ chapter: Chapter; index: number; notes: boolean }> = ({ chapter: c, index, notes }) => {
  const section = useRef<HTMLElement>(null);
  const player = useRef<PlayerRef>(null);
  const [near, setNear] = useState(index === 0);
  const [beat, setBeat] = useState(0);
  const [onScreen, setOnScreen] = useState(false);
  const scene = SCENES[c.scene];

  // Only chapters near the screen keep a player, so the browser never holds too many 3D scenes at once.
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "120% 0px" });
    io.observe(section.current!);
    return () => io.disconnect();
  }, []);

  // Follow the scroll: which beat is showing, and, in a scrub chapter, which frame.
  useEffect(() => {
    let raf = 0, shown = -1;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const el = section.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top, s = -top / vh();
      const visible = top < vh() && top > -el.offsetHeight;
      setOnScreen(visible);
      if (!visible) return;
      setBeat(Math.max(0, Math.min(c.beats.length - 1, Math.floor(s + 0.001))));
      if (c.mode !== "scrub" || !player.current) return;
      const target = frameAt(c, Math.max(0, Math.min(c.beats.length, s)));
      // Ease towards the frame the scroll points at, so a jump of the wheel still animates smoothly.
      shown = shown < 0 || Math.abs(target - shown) > 400 ? target : shown + (target - shown) * 0.2;
      const f = Math.round(shown);
      if (f !== player.current.getCurrentFrame()) player.current.seekTo(f);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [c, near]);

  // A play chapter plays while it's on screen, from its start or from the frame its beat names, and loops.
  useEffect(() => {
    const p = player.current;
    if (c.mode !== "play" || !p) return;
    if (!onScreen) { p.pause(); return; }
    const from = c.beats[beat].at ?? c.from ?? 0;
    p.seekTo(from);
    p.play();
    const to = c.to ?? scene.frames - 1;
    const loop = ({ detail }: { detail: { frame: number } }) => { if (detail.frame >= to - 1) p.seekTo(c.loopFrom ?? c.from ?? 0); };
    const ended = () => { p.seekTo(c.loopFrom ?? c.from ?? 0); p.play(); };
    p.addEventListener("frameupdate", loop);
    p.addEventListener("ended", ended);
    return () => { p.removeEventListener("frameupdate", loop); p.removeEventListener("ended", ended); };
  }, [c, beat, onScreen, near, scene.frames]);

  const b = c.beats[beat];
  return (
    <section ref={section} id={c.id} className="chapter" style={{ height: `${(c.beats.length + 1) * 100}vh` }} data-beats={c.beats.length}>
      <div className="stage">
        <div className="scene">
          {near ? (
            <Player
              ref={player}
              component={scene.component}
              durationInFrames={scene.frames}
              fps={30}
              compositionWidth={1920}
              compositionHeight={1080}
              initialFrame={c.mode === "scrub" ? Math.round(frameAt(c, 0)) : c.from ?? 0}
              controls={false}
              clickToPlay={false}
              doubleClickToFullscreen={false}
              spaceKeyToPlayOrPause={false}
              acknowledgeRemotionLicense
              style={{ width: "100%", height: "100%" }}
            />
          ) : null}
        </div>
        <div className={`scrim scrim-${b.align ?? "left"}`} />
        {c.beats.map((x, i) => (
          <div key={i} className={`words words-${x.align ?? "left"} ${x.style === "line" ? "words-line" : ""} ${i === beat ? "on" : i < beat ? "past" : ""}`} aria-hidden={i !== beat}>
            {x.kicker ? <Rich className="kicker" text={x.kicker} /> : null}
            <Rich as="h2" className="text" text={x.text} />
            {x.sub ? <Rich as="p" className="sub" text={x.sub} /> : null}
            {x.list ? <ol className="list">{x.list.map((l, k) => <li key={k} style={{ transitionDelay: `${200 + k * 120}ms` }}><Rich as="span" text={l} /></li>)}</ol> : null}
            {x.cards ? (
              <div className="cards">
                {x.cards.map((k, n) => (
                  <div key={n} className={`card tone-${k.tone ?? "white"}`} style={{ transitionDelay: `${200 + n * 140}ms` }}>
                    <Rich className="card-title" text={k.title} />
                    <Rich className="card-text" text={k.text} />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        ))}
        {notes && b.note ? <div className="note">{b.note}</div> : null}
      </div>
    </section>
  );
};

/** The scroll position of every beat on the page, for the clicker and the keys. */
const beatStops = () =>
  Array.from(document.querySelectorAll<HTMLElement>(".chapter")).flatMap((el) =>
    Array.from({ length: Number(el.dataset.beats) }, (_, i) => el.offsetTop + i * vh() + 2),
  );

const App: React.FC = () => {
  const [notes, setNotes] = useState(false);
  const [progress, setProgress] = useState(0);
  const [current, setCurrent] = useState(0);
  const labels = useMemo(() => chapters.map((c) => c.label), []);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - vh();
      setProgress(max > 0 ? window.scrollY / max : 0);
      const els = Array.from(document.querySelectorAll<HTMLElement>(".chapter"));
      let n = 0;
      els.forEach((el, i) => { if (el.offsetTop <= window.scrollY + vh() * 0.5) n = i; });
      setCurrent(n);
    };
    const go = (dir: 1 | -1) => {
      const stops = beatStops(), y = window.scrollY;
      const next = dir > 0 ? stops.find((s) => s > y + 8) : [...stops].reverse().find((s) => s < y - 8);
      if (next !== undefined) window.scrollTo({ top: next, behavior: "smooth" });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (["ArrowDown", "ArrowRight", "PageDown", " ", "Enter"].includes(e.key)) { e.preventDefault(); go(e.shiftKey && e.key === " " ? -1 : 1); }
      else if (["ArrowUp", "ArrowLeft", "PageUp", "Backspace"].includes(e.key)) { e.preventDefault(); go(-1); }
      else if (e.key === "Home") { e.preventDefault(); window.scrollTo({ top: 0 }); }
      else if (e.key === "End") { e.preventDefault(); window.scrollTo({ top: beatStops().at(-1)! }); }
      else if (e.key.toLowerCase() === "f") { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); }
      else if (e.key.toLowerCase() === "n") setNotes((x) => !x);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("keydown", onKey); };
  }, []);

  return (
    <>
      <div className="progress" style={{ transform: `scaleX(${progress})` }} />
      <nav className="rail" aria-label="Chapters">
        {labels.map((l, i) => (
          <a key={i} href={`#${chapters[i].id}`} className={i === current ? "on" : i < current ? "done" : ""}
            onClick={(e) => { e.preventDefault(); window.scrollTo({ top: document.getElementById(chapters[i].id)!.offsetTop + 2, behavior: "smooth" }); }}>
            <span className="dot" /><span className="label">{l}</span>
          </a>
        ))}
      </nav>
      {chapters.map((c, i) => <ChapterView key={c.id} chapter={c} index={i} notes={notes} />)}
      <div className={`hint ${progress > 0.01 ? "gone" : ""}`}>Scroll, or press the arrow keys</div>
    </>
  );
};

createRoot(document.getElementById("story")!).render(<App />);
