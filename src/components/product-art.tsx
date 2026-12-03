import Image from "next/image";
import { ChartScene, DashboardScene, DataScene, ScaleScene } from "./product-scenes";
import styles from "./product-art.module.css";

/** One picture in a scene that is 130 wide and 100 high. The pictures are in public/product-icons. */
type Piece = {
  picture: string;
  left: number;
  top: number;
  size: number;
  /** How far it shifts with the mouse. Pieces at the back move the other way. */
  near: number;
  /** A movement in product-art.module.css. */
  move?: string;
};

const SCENES: Record<string, Piece[] | (() => React.ReactNode)> = {
  // The health plan and the companies it delegates to.
  "delegation-oversight": [
    { picture: "hospital", left: 2, top: 4, size: 66, near: -2 },
    { picture: "office_building", left: 63, top: 4, size: 66, near: -2 },
    { picture: "handshake", left: 34, top: 40, size: 62, near: 4, move: "shake" },
  ],
  "policy-and-procedures": [
    { picture: "scroll", left: 13, top: 2, size: 94, near: -1 },
    { picture: "fountain_pen", left: 66, top: 36, size: 58, near: 5, move: "write" },
  ],
  "regulatory-library": [
    { picture: "classical_building", left: 22, top: 0, size: 86, near: -3 },
    { picture: "books", left: 58, top: 38, size: 62, near: 4, move: "hop" },
  ],
  "universe-management-system": DataScene,
  "internal-audit": [
    { picture: "office_building", left: 2, top: 8, size: 76, near: -3 },
    { picture: "clipboard", left: 42, top: 12, size: 84, near: 2 },
    { picture: "check_mark_button", left: 83, top: 55, size: 44, near: 6, move: "stamp" },
  ],
  "external-audit": [
    { picture: "hospital", left: 12, top: 2, size: 94, near: -2 },
    {
      picture: "magnifying_glass_tilted_left",
      left: 60,
      top: 32,
      size: 66,
      near: 5,
      move: "search",
    },
  ],
  "conflict-of-interest": ScaleScene,
  "disaster-declaration": [
    {
      picture: "cloud_with_lightning_and_rain",
      left: 6,
      top: 0,
      size: 88,
      near: -3,
      move: "rumble",
    },
    { picture: "police_car_light", left: 64, top: 38, size: 60, near: 4, move: "alarm" },
  ],
  "risk-management": [
    { picture: "shield", left: 15, top: 0, size: 100, near: -1, move: "guard" },
    { picture: "warning", left: 72, top: 48, size: 52, near: 5, move: "warn" },
  ],
  "kpi-monitoring": ChartScene,
  // Compliance deadlines and their reminders.
  "calendar-central": [
    { picture: "spiral_calendar", left: 10, top: 2, size: 94, near: -1 },
    { picture: "bell", left: 70, top: 40, size: 56, near: 5, move: "ring" },
  ],
  "designer-studio": DashboardScene,
  // Quality of care.
  pqi: [
    { picture: "stethoscope", left: 6, top: 2, size: 94, near: -1, move: "listen" },
    { picture: "sports_medal", left: 66, top: 34, size: 62, near: 5, move: "turn" },
  ],
  "appeals-and-grievances": [
    { picture: "left_speech_bubble", left: 2, top: 0, size: 62, near: -3, move: "reply" },
    { picture: "megaphone", left: 38, top: 14, size: 84, near: 3, move: "shout" },
  ],
};

const FOLDER: Piece[] = [
  { picture: "open_file_folder", left: 18, top: 3, size: 94, near: 0, move: "hop" },
];

/** A product's animated icon. It fills its parent, and plays while a parent has data-play. */
export function ProductArt({ slug, className = "" }: { slug: string; className?: string }) {
  const scene = SCENES[slug] ?? FOLDER;
  return (
    <div aria-hidden="true" className={`${styles.frame} ${className}`}>
      <div className={styles.art}>
        {typeof scene === "function"
          ? scene()
          : scene.map(({ picture, move, left, top, size, near }) => (
              <div
                key={picture}
                className={styles.piece}
                style={
                  {
                    "--left": left,
                    "--top": top,
                    "--size": size,
                    "--near": near,
                  } as React.CSSProperties
                }
              >
                <Image
                  src={`/product-icons/${picture}.png`}
                  alt=""
                  width={256}
                  height={256}
                  loading="eager"
                  draggable={false}
                  data-move={move}
                />
              </div>
            ))}
      </div>
    </div>
  );
}
