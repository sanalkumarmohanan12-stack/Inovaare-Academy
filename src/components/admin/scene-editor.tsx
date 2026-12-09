"use client";

import {
  LOOKS,
  MOODS,
  PEOPLE,
  PLACES,
  POSES,
  ROOM,
  THINGS,
  changeLook,
  missingIn,
  thingFor,
  type Look,
  type Person,
  type Point,
  type Side,
  type SimpleScene,
} from "@/lib/studio/scene";
import { Choice, Glyph, IconButton, PicturePicker, moved, replaceAt } from "./ui";

type Props = {
  scene: SimpleScene;
  host: "ava" | "raj";
  onChange: (scene: SimpleScene) => void;
};

const input = "field min-h-10 px-2.5";
const add =
  "inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg px-2 font-semibold text-accent hover:bg-brand-soft";

/** What is on the screen while the voice speaks. */
export function SceneEditor({ scene, host, onChange }: Props) {
  const missing = missingIn(scene);
  return (
    <div className="space-y-4">
      <div role="group" aria-label="Look" className="grid grid-cols-3 gap-1 xl:grid-cols-6">
        {(Object.keys(LOOKS) as Look[])
          // An opening always shows Ava.
          .filter((look) => look !== "opening" || host === "ava")
          .map((look) => (
            <button
              key={look}
              type="button"
              aria-pressed={scene.look === look}
              title={LOOKS[look].text}
              onClick={() => scene.look !== look && onChange(changeLook(scene, look, host))}
              className="cursor-pointer rounded-xl border-2 border-transparent p-1 text-sm font-semibold hover:bg-brand-soft aria-pressed:border-brand aria-pressed:bg-brand-soft aria-pressed:text-brand-strong"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/studio/look-${look}.webp`}
                alt=""
                className="mb-1 aspect-video w-full rounded-lg"
              />
              {LOOKS[look].name}
            </button>
          ))}
      </div>
      <p className="text-sm text-muted">{LOOKS[scene.look].text}.</p>

      {scene.look === "opening" && (
        <div className="flex items-center gap-3">
          <PicturePicker
            label="Picture"
            kind="thing"
            value={scene.thing}
            options={THINGS}
            onChange={(thing) => onChange({ ...scene, thing })}
          />
          <input
            aria-label="Line below the title"
            placeholder="One line below the title: what will people learn?"
            className={input}
            maxLength={130}
            value={scene.text}
            onChange={(event) => onChange({ ...scene, text: event.target.value })}
          />
        </div>
      )}

      {"who" in scene && (
        <div className="flex items-center gap-3">
          <PicturePicker
            label="Person"
            kind="person"
            value={scene.who}
            options={PEOPLE}
            onChange={(who) => onChange({ ...scene, who })}
          />
          <span>
            <strong>{PEOPLE[scene.who]}</strong> is in the picture
          </span>
        </div>
      )}

      {scene.look === "story" && (
        <>
          <div className="flex items-center gap-3">
            <PicturePicker
              label="Place"
              kind="place"
              value={scene.place}
              options={PLACES}
              onChange={(place) => onChange({ ...scene, place })}
            />
            <span>
              It happens here: <strong>{PLACES[scene.place]}</strong>
            </span>
          </div>
          <People people={scene.people} onChange={(people) => onChange({ ...scene, people })} />
        </>
      )}

      {scene.look === "compare" && (
        <div className="grid gap-4 xl:grid-cols-2">
          {(["left", "right"] as const).map((side) => (
            <SideEditor
              key={side}
              side={scene[side]}
              onChange={(changed) => onChange({ ...scene, [side]: changed })}
            />
          ))}
        </div>
      )}

      {"points" in scene && (
        <Points
          label={scene.look === "story" ? "Cards at the bottom (optional)" : "Points"}
          points={scene.points}
          room={ROOM[scene.look]}
          onChange={(points) => onChange({ ...scene, points })}
        />
      )}
      {missing && <p className="text-sm font-semibold text-danger">{missing}</p>}
    </div>
  );
}

type PointsProps = {
  label: string;
  points: Point[];
  room: number;
  onChange: (points: Point[]) => void;
};

/** Each point appears when the voice comes to it. */
function Points({ label, points, room, onChange }: PointsProps) {
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">{label}</legend>
      <ul className="space-y-2">
        {points.map((point, i) => {
          const set = (part: Partial<Point>) =>
            onChange(replaceAt(points, i, { ...point, ...part }));
          return (
            <li key={i} className="flex items-center gap-2">
              <PicturePicker
                label={`Picture of point ${i + 1}`}
                kind="thing"
                value={point.thing ?? null}
                options={THINGS}
                onChange={(thing) => set({ thing })}
              />
              <div className="grid min-w-0 flex-1 gap-1.5 md:grid-cols-[2fr_3fr]">
                <input
                  aria-label={`Point ${i + 1}`}
                  placeholder="A few words"
                  maxLength={60}
                  className={`${input} font-semibold`}
                  value={point.title}
                  onChange={(event) => set({ title: event.target.value })}
                  onBlur={() =>
                    !point.thing && point.title && set({ thing: thingFor(point.title) })
                  }
                />
                <input
                  aria-label={`Small text of point ${i + 1}`}
                  placeholder="Small text (optional)"
                  maxLength={110}
                  className={input}
                  value={point.text ?? ""}
                  onChange={(event) => set({ text: event.target.value || null })}
                />
              </div>
              <div className="flex shrink-0">
                <IconButton
                  name="up"
                  label="Move up"
                  disabled={i === 0}
                  onClick={() => onChange(moved(points, i, -1))}
                />
                <IconButton
                  name="trash"
                  danger
                  label="Remove point"
                  onClick={() => onChange(points.filter((_, k) => k !== i))}
                />
              </div>
            </li>
          );
        })}
      </ul>
      {points.length < room && (
        <button
          type="button"
          className={`${add} mt-1`}
          onClick={() => onChange([...points, { title: "", text: null, thing: null, cue: null }])}
        >
          <Glyph name="plus" className="size-4.5" />
          Add a point
        </button>
      )}
    </fieldset>
  );
}

function People({ people, onChange }: { people: Person[]; onChange: (people: Person[]) => void }) {
  const free = (Object.keys(PEOPLE) as (keyof typeof PEOPLE)[]).find(
    (w) => !people.some((p) => p.who === w),
  );
  return (
    <fieldset>
      <legend className="mb-1.5 font-semibold">People</legend>
      <ul className="space-y-2">
        {people.map((person, i) => {
          const set = (part: Partial<Person>) =>
            onChange(replaceAt(people, i, { ...person, ...part }));
          return (
            <li key={i} className="flex flex-wrap items-center gap-2">
              <PicturePicker
                label={`Person ${i + 1}`}
                kind="person"
                value={person.who}
                // Nobody is in a picture twice.
                options={
                  Object.fromEntries(
                    Object.entries(PEOPLE).filter(
                      ([w]) => w === person.who || !people.some((p) => p.who === w),
                    ),
                  ) as typeof PEOPLE
                }
                onChange={(who) => set({ who })}
              />
              <Choice
                label="Mood"
                value={person.mood}
                options={MOODS}
                onChange={(mood) => set({ mood })}
              />
              <Choice
                label="What they do"
                value={person.pose}
                options={POSES}
                onChange={(pose) => set({ pose })}
              />
              <input
                aria-label={`What ${PEOPLE[person.who]} says`}
                placeholder="Speech bubble (optional)"
                maxLength={60}
                className={`${input} w-auto min-w-40 flex-1`}
                value={person.says ?? ""}
                onChange={(event) => set({ says: event.target.value || null })}
              />
              <IconButton
                name="trash"
                danger
                label="Remove person"
                onClick={() => onChange(people.filter((_, k) => k !== i))}
              />
            </li>
          );
        })}
      </ul>
      {people.length < 3 && free && (
        <button
          type="button"
          className={`${add} mt-1`}
          onClick={() => onChange([...people, { who: free, mood: "happy", pose: "rest" }])}
        >
          <Glyph name="plus" className="size-4.5" />
          Add a person
        </button>
      )}
    </fieldset>
  );
}

function SideEditor({ side, onChange }: { side: Side; onChange: (side: Side) => void }) {
  const set = (part: Partial<Side>) => onChange({ ...side, ...part });
  const lines = side.lines.length < 3 ? [...side.lines, ""] : side.lines;
  return (
    <fieldset
      className={`min-w-0 space-y-2 rounded-xl border-2 p-3 ${side.right ? "border-[#3f9e6b]" : "border-[#d0666b]"}`}
    >
      <legend className="px-1.5 font-semibold">
        {side.right ? "The right way" : "The wrong way"}
      </legend>
      <div className="flex flex-wrap items-center gap-2">
        <PicturePicker
          label="Person"
          kind="person"
          value={side.who}
          options={PEOPLE}
          onChange={(who) => set({ who })}
        />
        <PicturePicker
          label="Place"
          kind="place"
          value={side.place}
          options={PLACES}
          onChange={(place) => set({ place })}
        />
        <Choice label="Mood" value={side.mood} options={MOODS} onChange={(mood) => set({ mood })} />
        <Choice
          label="What they do"
          value={side.pose}
          options={POSES}
          onChange={(pose) => set({ pose })}
        />
      </div>
      <input
        aria-label="Title"
        placeholder="Title"
        maxLength={40}
        className={`${input} font-semibold`}
        value={side.title}
        onChange={(event) => set({ title: event.target.value })}
      />
      {lines.map((line, i) => (
        <input
          key={i}
          aria-label={`Line ${i + 1}`}
          placeholder="Another line (optional)"
          maxLength={60}
          className={input}
          value={line}
          onChange={(event) =>
            set({ lines: replaceAt(lines, i, event.target.value).filter((l, k) => l || k < i) })
          }
        />
      ))}
    </fieldset>
  );
}
