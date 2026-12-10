// "The Second Peak": the pitch to leadership as one continuous film. Sanal sells Elevate, and themselves, to the
// leadership team. The scenes of the scrolling story play in order, slowed or held to the narration, with new ones in
// between. Each beat is one or two sentences of Sanal's voiceover; until that is recorded, its words show as captions
// and its length comes from the number of words.
//   Preview: npx remotion studio presentation/root.tsx   (composition "pitch")
//   Render:  npx tsx presentation/render.ts --only=pitch
import { AbsoluteFill, Easing, Freeze, Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { PICTURES, type PicName } from "../elevate/pictures";
import { Climb, FONT, HighFive, Hello, Intro, Shapes, move } from "./scenes";
import { Logo, Pair, Range } from "./story-scenes";
import { PARTS, SCHEDULE, sceneFrame, type Align, type OverlayKey, type SceneKey } from "./pitch-script";

export { PITCH_FRAMES } from "./pitch-script";


const pic = (name: PicName) => PICTURES[name];

// ——— The new scenes ———

/** The peaks get their names and their heights. Over the finished logo (Logo at frame 186, the twins' eyes still shut). */
export const Names: React.FC<{ beat: number; t: number }> = ({ beat, t }) => {
  const { fps } = useVideoConfig();
  const pop = (on: boolean, delay = 0) => (on ? spring({ frame: t - delay, fps, config: { damping: 12, mass: 0.6 } }) : 0);
  const adam = beat >= 1 ? (beat === 1 ? pop(true) : 1) : 0;
  const acon = beat >= 2 ? (beat === 2 ? pop(true) : 1) : 0;
  const means = beat >= 3 ? (beat === 3 ? pop(true, 6) : 1) : 0;
  const Tag: React.FC<{ show: number; left: number; top: number; name: string; facts: string[]; tone: string; height: number; max: number; meaning: string }> = ({
    show, left, top, name, facts, tone, height, max, meaning,
  }) => (
    <div style={{ position: "absolute", left, top, width: 430, opacity: Math.min(1, show), transform: `translateY(${(1 - show) * 40}px) scale(${0.85 + 0.15 * show})`, fontFamily: FONT }}>
      <div style={{ fontSize: 96, fontWeight: 900, color: "#fff", lineHeight: 1, textShadow: "0 6px 30px rgb(0 0 0 / .4)" }}>{name}</div>
      {facts.map((f, n) => (
        <div key={n} style={{ fontSize: 30, color: n === 0 ? tone : "#c9d4f5", fontWeight: n === 0 ? 800 : 500, marginTop: n === 0 ? 10 : 2 }}>{f}</div>
      ))}
      <div style={{ marginTop: 18, height: 16, width: 400, borderRadius: 8, background: "rgb(255 255 255 / .12)", overflow: "hidden" }}>
        <div style={{ height: "100%", width: `${(height / max) * 100 * Math.min(1, show)}%`, background: tone, borderRadius: 8 }} />
      </div>
      <div style={{ fontSize: 26, color: "#c9d4f5", marginTop: 6 }}>{height.toLocaleString("en-US")} m</div>
      <div style={{
        marginTop: 22, display: "inline-block", padding: "10px 24px", borderRadius: 40, fontSize: 38, fontWeight: 800, color: "#0b1f5c",
        background: tone, opacity: means, transform: `scale(${0.6 + 0.4 * means})`, transformOrigin: "left center",
      }}>{meaning}</div>
    </div>
  );
  return (
    <>
      <Tag show={adam} left={110} top={300} name="Adam" facts={["After Mount Adams", "Washington State, USA"]} tone="#ffffff" height={3743} max={6961} meaning="Get it right" />
      <Tag show={acon} left={1500} top={110} name="Acon" facts={["After Aconcagua", "The Andes · highest in the Americas"]} tone="#5fe3fb" height={6961} max={6961} meaning="Prove it" />
    </>
  );
};

const PRODUCTS: { name: string; pic: PicName; color: string; say?: string }[] = [
  { name: "Delegation Oversight", pic: "handshake", color: "#d6232c" },
  { name: "External Audit", pic: "magnifier", color: "#2453c4" },
  { name: "Internal Audit", pic: "clipboard", color: "#0f8a8a" },
  { name: "Risk Management", pic: "warning", color: "#e07b12" },
  { name: "Policy and Procedures", pic: "scroll", color: "#6b3fc4" },
  { name: "Regulatory Library", pic: "books", color: "#1c7a3e" },
  { name: "Universe Management", pic: "globe", color: "#1f5fa8" },
  { name: "KPI Monitoring", pic: "barChart", color: "#c4307a" },
];
const COMPLIANCE: { name: string; pic: PicName; color: string }[] = [
  { name: "HIPAA", pic: "lock", color: "#8c1d24" },
  { name: "Fraud, Waste and Abuse", pic: "moneyWings", color: "#8a5a12" },
  { name: "Information Security", pic: "shield", color: "#23407a" },
];

/** A bright glossy book, like the Library's, that hops onto the shelf. */
const Book: React.FC<{ name: string; picName: PicName; color: string; show: number; w: number }> = ({ name, picName, color, show, w }) => (
  <div style={{
    width: w, height: w * 1.25, borderRadius: 22, background: `linear-gradient(160deg, ${color} 0%, ${color} 60%, rgb(0 0 0 / .25) 140%)`,
    boxShadow: "inset -14px 0 0 rgb(0 0 0 / .18), inset 0 2px 0 rgb(255 255 255 / .35), 0 18px 40px rgb(0 0 0 / .35)",
    transform: `translateY(${(1 - show) * -260}px) rotate(${(1 - show) * -12}deg) scale(${0.7 + 0.3 * show})`, opacity: Math.min(1, show * 1.5),
    display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 14, padding: 18, fontFamily: FONT, position: "relative",
  }}>
    <div style={{ width: w * 0.5, height: w * 0.5, borderRadius: "50%", background: "#fff", display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 8px 18px rgb(0 0 0 / .25)" }}>
      <Img src={pic(picName)} style={{ width: w * 0.38, height: w * 0.38 }} />
    </div>
    <div style={{ color: "#fff", fontWeight: 800, fontSize: w * 0.105, textAlign: "center", lineHeight: 1.1 }}>{name}</div>
    <div style={{ position: "absolute", top: 14, left: 18, right: 32, height: 6, borderRadius: 3, background: "rgb(255 255 255 / .35)" }} />
  </div>
);

/** Every Inovaare product lands on one shelf, then Compliance next to it, then a book still to come. */
export const Shelf: React.FC<{ beat: number; t: number }> = ({ beat, t }) => {
  const { fps } = useVideoConfig();
  const hop = (k: number, start: number, every: number) => spring({ frame: t - start - k * every, fps, config: { damping: 11, mass: 0.7 } });
  const product = (k: number) => (beat > 1 ? 1 : beat === 1 ? hop(k, 4, 15) : 0);
  const compliance = (k: number) => (beat > 2 ? 1 : beat === 2 ? hop(k, 40, 14) : 0);
  const next = beat >= 1 ? (beat === 1 ? hop(0, 4 + PRODUCTS.length * 15 + 6, 0) : 1) : 0;
  return (
    <AbsoluteFill style={{ background: "radial-gradient(120% 120% at 70% 30%, #1d2b5e 0%, #0b1f5c 55%, #071338 100%)" }}>
      <div style={{ position: "absolute", left: 120, top: 390, display: "grid", gridTemplateColumns: "repeat(5, 200px)", gap: "34px 34px" }}>
        {PRODUCTS.map((p, k) => <Book key={p.name} name={p.name} picName={p.pic} color={p.color} show={product(k)} w={200} />)}
        <div style={{ opacity: Math.min(1, next), transform: `scale(${0.6 + 0.4 * next})`, width: 200, height: 250, borderRadius: 22, border: "4px dashed rgb(95 227 251 / .7)", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontFamily: FONT, color: "#5fe3fb", fontWeight: 800, fontSize: 26, padding: 16 }}>
          + every product we launch next
        </div>
      </div>
      <div style={{ position: "absolute", left: 120, top: 960, width: 1150, height: 18, borderRadius: 9, background: "linear-gradient(#5fe3fb, #1c3a8f)", boxShadow: "0 10px 30px rgb(95 227 251 / .25)" }} />
      <div style={{ position: "absolute", left: 1420, top: 390, width: 400, fontFamily: FONT, opacity: beat >= 2 ? 1 : 0.0 }}>
        <div style={{ color: "#f5b544", fontWeight: 900, fontSize: 30, letterSpacing: ".14em", marginBottom: 18 }}>COMPLIANCE</div>
        <div style={{ display: "flex", gap: 22, flexWrap: "wrap" }}>
          {COMPLIANCE.map((p, k) => <Book key={p.name} name={p.name} picName={p.pic} color={p.color} show={compliance(k)} w={170} />)}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Numbers that count up: what is already built. */
export const Proof: React.FC<{ beat: number; t: number }> = ({ beat, t }) => {
  const { fps } = useVideoConfig();
  const count = (to: number, start: number) => Math.round(interpolate(t - start, [0, 40], [0, to], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) }) * 10) / 10;
  const card = (k: number, on: boolean, start: number) => (on ? spring({ frame: t - start - k * 12, fps, config: { damping: 12 } }) : 0);
  const stats = [
    { value: beat > 1 ? 14 : beat === 1 ? count(14, 10) : 0, label: "modules in the first course", pic: "books" as PicName, show: beat >= 1 ? (beat === 1 ? card(0, true, 0) : 1) : 0 },
    { value: beat > 1 ? 2.5 : beat === 1 ? count(2.5, 40) : 0, label: "hours of animated lessons", pic: "stopwatch" as PicName, show: beat >= 1 ? (beat === 1 ? card(1, true, 18) : 1) : 0, decimals: 1 },
  ];
  const extras = [
    { title: "HIPAA", text: "Compliance for our own people", pic: "lock" as PicName },
    { title: "The Admin Studio", text: "Our experts build the next course, no vendor", pic: "tools" as PicName },
  ];
  return (
    <AbsoluteFill style={{ background: "radial-gradient(120% 120% at 30% 30%, #1d2b5e 0%, #0b1f5c 55%, #071338 100%)" }}>
      <div style={{ position: "absolute", left: 980, top: 150, display: "grid", gap: 34 }}>
        {stats.map((s, k) => (
          <div key={k} style={{ display: "flex", alignItems: "center", gap: 30, opacity: Math.min(1, s.show), transform: `translateX(${(1 - s.show) * 120}px)`, fontFamily: FONT }}>
            <Img src={pic(s.pic)} style={{ width: 130, height: 130 }} />
            <div>
              <div style={{ fontSize: 130, fontWeight: 900, color: "#fff", lineHeight: 1 }}>{s.decimals ? s.value.toFixed(1) : Math.round(s.value)}</div>
              <div style={{ fontSize: 34, color: "#c9d4f5" }}>{s.label}</div>
            </div>
          </div>
        ))}
        <div style={{ display: "flex", gap: 24, marginTop: 10 }}>
          {extras.map((e, k) => {
            const show = beat >= 2 ? (beat === 2 ? card(k, true, 6) : 1) : 0;
            return (
              <div key={k} style={{ width: 380, padding: "22px 26px", borderRadius: 26, background: "rgb(255 255 255 / .09)", border: "1px solid rgb(255 255 255 / .2)", fontFamily: FONT, opacity: Math.min(1, show), transform: `scale(${0.7 + 0.3 * show})` }}>
                <Img src={pic(e.pic)} style={{ width: 70, height: 70 }} />
                <div style={{ fontSize: 34, fontWeight: 800, color: "#5fe3fb", marginTop: 8 }}>{e.title}</div>
                <div style={{ fontSize: 26, color: "#c9d4f5", marginTop: 4 }}>{e.text}</div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** Cards that pop in one by one beside the twins: "Why me" and the ask. */
const cardsOverlay = (items: { title: string; text: string; tone: string; pic: PicName }[], firstBeat: number, oneAtATime: boolean): React.FC<{ beat: number; t: number }> => {
  const Cards: React.FC<{ beat: number; t: number }> = ({ beat, t }) => {
    const { fps } = useVideoConfig();
    return (
      <div style={{ position: "absolute", left: 110, top: 400, width: 820, display: "grid", gap: 18 }}>
        {items.map((c, k) => {
          const due = oneAtATime ? firstBeat + k : firstBeat;
          const delay = oneAtATime ? 4 : 6 + k * 14;
          const show = beat > due ? 1 : beat === due ? spring({ frame: t - delay, fps, config: { damping: 12 } }) : 0;
          return (
            <div key={k} style={{
              display: "flex", gap: 22, alignItems: "center", padding: "18px 26px", borderRadius: 24, background: "rgb(255 255 255 / .09)",
              border: "1px solid rgb(255 255 255 / .2)", borderLeft: `8px solid ${c.tone}`, fontFamily: FONT, opacity: Math.min(1, show),
              transform: `translateX(${(1 - show) * -80}px)`,
            }}>
              <Img src={pic(c.pic)} style={{ width: 70, height: 70 }} />
              <div>
                <div style={{ fontSize: 36, fontWeight: 800, color: c.tone }}>{c.title}</div>
                <div style={{ fontSize: 27, color: "#c9d4f5", marginTop: 2 }}>{c.text}</div>
              </div>
            </div>
          );
        })}
      </div>
    );
  };
  return Cards;
};

const WhyMe = cardsOverlay([
  { title: "The domain", text: "Delegation oversight, alongside our customers", tone: "#5fe3fb", pic: "handshake" },
  { title: "The teaching", text: "I wrote the course, and I teach it in my own voice", tone: "#ffffff", pic: "teacher" },
  { title: "The building", text: "Elevate, end to end", tone: "#f5b544", pic: "tools" },
], 1, false);

const Ask = cardsOverlay([
  { title: "1 · A pilot", text: "Our new hires and one friendly customer", tone: "#5fe3fb", pic: "rocket" },
  { title: "2 · Measures", text: "Time to productivity, repeat calls, sales cycle, certificates", tone: "#ffffff", pic: "barChart" },
  { title: "3 · An owner", text: "Let me lead Elevate, with time to build", tone: "#f5b544", pic: "worker" },
  { title: "4 · A home", text: "Our company Azure, once the pilot proves itself", tone: "#ff6f6a", pic: "house" },
], 1, true);

const Blank: React.FC = () => <AbsoluteFill />;
const Wordmark: React.FC<{ beat: number; t: number }> = ({ t }) => {
  const show = move(t, [60, 90], 0, 1);
  return (
    <div style={{ position: "absolute", left: 110, top: 150, fontFamily: FONT, opacity: show, transform: `translateY(${(1 - show) * 20}px)` }}>
      <div style={{ fontSize: 30, fontWeight: 800, letterSpacing: ".3em", color: "#c9d4f5" }}>INOVAARE</div>
      <div style={{ fontSize: 120, fontWeight: 900, color: "#fff", lineHeight: 1 }}>Elevate</div>
    </div>
  );
};

const SCENE: Record<SceneKey, React.FC> = { logo: Logo, range: Range, climb: Climb, hello: Hello, pair: Pair, shapes: Shapes, "high-five": HighFive, intro: Intro, blank: Blank };
const OVERLAY: Record<OverlayKey, React.FC<{ beat: number; t: number }>> = { names: Names, shelf: Shelf, proof: Proof, "why-me": WhyMe, ask: Ask, wordmark: Wordmark };

// ——— On screen ———

const rich = (text: string, bold: string) =>
  text.split("\n").map((line, n) => (
    <div key={n}>
      {line.split(/(\*\*.+?\*\*)/).map((bit, k) => (bit.startsWith("**") ? <span key={k} style={{ color: bold }}>{bit.slice(2, -2)}</span> : <span key={k}>{bit}</span>))}
    </div>
  ));

const PLACE: Record<Align, React.CSSProperties> = {
  left: { left: 110, top: "50%", translate: "0 -50%", maxWidth: 820 },
  right: { right: 110, top: "50%", translate: "0 -50%", maxWidth: 840, textAlign: "left" },
  "bottom-right": { right: 110, bottom: 190, maxWidth: 820 },
  bottom: { left: 0, right: 0, bottom: 170, textAlign: "center" },
  "top-left": { left: 110, top: 110, maxWidth: 1100 },
  center: { left: 0, right: 0, top: "50%", translate: "0 -50%", textAlign: "center" },
};

const Head: React.FC<{ text: string; align: Align; t: number }> = ({ text, align, t }) => {
  const { fps } = useVideoConfig();
  const show = spring({ frame: t, fps, config: { damping: 14, mass: 0.7 } });
  return (
    <div style={{
      position: "absolute", ...PLACE[align], fontFamily: FONT, fontWeight: 900, fontSize: 84, lineHeight: 1.04, color: "#fff", letterSpacing: "-.01em",
      textShadow: "0 4px 34px rgb(0 0 0 / .45)", opacity: Math.min(1, show), transform: `translateY(${(1 - show) * 34}px)`,
    }}>
      {rich(text, "#ff6f6a")}
    </div>
  );
};

const Caption: React.FC<{ text: string; t: number; frames: number }> = ({ text, t, frames }) => {
  const show = Math.min(move(t, [0, 8], 0, 1), move(t, [frames - 8, frames], 1, 0));
  return (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 44, display: "flex", justifyContent: "center", opacity: show }}>
      <div style={{ maxWidth: 1500, padding: "12px 26px", borderRadius: 16, background: "rgb(3 8 30 / .72)", color: "#f2f5ff", fontFamily: FONT, fontSize: 34, lineHeight: 1.3, textAlign: "center", fontWeight: 500 }}>
        {text}
      </div>
    </div>
  );
};

/** The whole pitch. `captions` shows Sanal's words at the bottom, for watching without the voiceover. */
export const Pitch: React.FC<{ captions?: boolean }> = ({ captions = true }) => {
  const f = useCurrentFrame();
  const n = Math.max(0, SCHEDULE.findIndex((s) => f < s.start + s.frames));
  const p = PARTS[n], s = SCHEDULE[n], local = f - s.start;
  const b = Math.max(0, s.beats.findIndex((x) => local < x.start + x.frames));
  const beat = p.beats[b], bs = s.beats[b], t = local - bs.start;
  // The head stays up until the next beat that has one of its own.
  let headBeat = b;
  while (headBeat > 0 && !p.beats[headBeat].head) headBeat--;
  const head = p.beats[headBeat].head;
  const fade = Math.min(move(local, [0, 10], 0, 1), move(local, [s.frames - 10, s.frames], 1, 0));
  const Scene = SCENE[p.scene], Overlay = p.overlay ? OVERLAY[p.overlay] : null;
  return (
    <AbsoluteFill style={{ background: "#071338" }}>
      <AbsoluteFill style={{ opacity: fade }}>
        <Freeze frame={Math.round(sceneFrame(p, s, local))}>
          <Scene />
        </Freeze>
        {Overlay ? <Overlay beat={b} t={t} /> : null}
        {head ? <Head key={`${n}-${headBeat}`} text={head} align={p.align ?? "left"} t={local - s.beats[headBeat].start} /> : null}
      </AbsoluteFill>
      {captions ? <Caption key={`${n}-${b}`} text={beat.say} t={t} frames={bs.frames} /> : null}
    </AbsoluteFill>
  );
};
