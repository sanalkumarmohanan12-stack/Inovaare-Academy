import styles from "./product-art.module.css";

// Icons whose parts have to move separately. They are drawn to match the pictures in public/product-icons.

function Shade({
  id,
  from,
  to,
  across = false,
}: {
  id: string;
  from: string;
  to: string;
  across?: boolean;
}) {
  return (
    <linearGradient id={id} x2={across ? 1 : 0} y2={across ? 0 : 1}>
      <stop stopColor={from} />
      <stop offset="1" stopColor={to} />
    </linearGradient>
  );
}

const VIEW = "0 0 130 100";

/** Audit universes: the plan's records, circling one store of clean data. */
export function DataScene() {
  const records = (behind: string) => (
    <>
      <g data-move="" className={`${styles.record} ${behind}`}>
        <rect x="-11" y="-8" width="22" height="16" rx="3.5" fill="url(#data-green)" />
        <path d="M-7-2.500H3M-7 2.500H7" stroke="white" strokeWidth="2.2" strokeLinecap="round" />
      </g>
      <g data-move="" className={`${styles.record} ${styles.second} ${behind}`}>
        <rect x="-11" y="-8" width="22" height="16" rx="3.5" fill="url(#data-pink)" />
        <path d="M0-5V5M-5 0H5" stroke="white" strokeWidth="3" strokeLinecap="round" />
      </g>
    </>
  );
  return (
    <svg viewBox={VIEW} className={styles.drawing}>
      <defs>
        <linearGradient id="data-side">
          <stop stopColor="#2c62dd" />
          <stop offset="0.3" stopColor="#5cc4ff" />
          <stop offset="1" stopColor="#2446b8" />
        </linearGradient>
        <Shade id="data-top" from="#b9ecff" to="#5bbcff" />
        <Shade id="data-ring" from="#ffd75a" to="#f58a2c" across />
        <Shade id="data-green" from="#8ff08a" to="#2fb473" />
        <Shade id="data-pink" from="#ff6aa0" to="#d3225f" />
      </defs>
      <g transform="rotate(-10 65 52)">
        <path d="M125 55A60 17 0 0 0 5 55" fill="none" stroke="url(#data-ring)" strokeWidth="4" />
        {records(styles.behind)}
      </g>
      {[66, 41, 16].map((y) => (
        <g key={y}>
          <path d={`M33 ${y}v17c0 14 64 14 64 0v-17z`} fill="url(#data-side)" />
          <ellipse cx="65" cy={y} rx="32" ry="10.5" fill="url(#data-top)" />
          <circle cx="86" cy={y + 16} r="2.4" fill="#b6ffd9" />
        </g>
      ))}
      <g transform="rotate(-10 65 52)">
        <path d="M5 55A60 17 0 0 0 125 55" fill="none" stroke="url(#data-ring)" strokeWidth="4" />
        {records("")}
      </g>
    </svg>
  );
}

/** Conflict of interest: members' care weighed against money. */
export function ScaleScene() {
  const pan = (x: number, picture: string) => (
    <g data-move="" className={styles.pan}>
      <path d={`M${x} 20l-18 38M${x} 20l18 38`} stroke="#b9aecb" strokeWidth="2" />
      <image href={`/product-icons/${picture}.png`} x={x - 16} y="27" width="32" height="32" />
      <path d={`M${x - 23} 57h46c0 20-46 20-46 0z`} fill="url(#scale-gold)" />
      <rect x={x - 24} y="55" width="48" height="5" rx="2.5" fill="#ffe28a" />
    </g>
  );
  return (
    <svg viewBox={VIEW} className={styles.drawing}>
      <defs>
        <Shade id="scale-gold" from="#ffd04d" to="#f08a24" />
        <Shade id="scale-post" from="#e9e2f4" to="#9b8db5" across />
      </defs>
      <rect x="61" y="14" width="8" height="74" rx="4" fill="url(#scale-post)" />
      <path d="M40 94c0-16 50-16 50 0 0 5-50 5-50 0z" fill="url(#scale-gold)" />
      <g data-move="" className={styles.beam}>
        {pan(26, "red_heart")}
        {pan(104, "money_bag")}
        <rect x="22" y="16.5" width="86" height="7" rx="3.5" fill="url(#scale-post)" />
      </g>
      <circle cx="65" cy="19" r="9" fill="url(#scale-gold)" />
      <circle cx="62" cy="16" r="2.5" fill="white" opacity="0.7" />
    </svg>
  );
}

/** Measures growing towards their target. */
export function ChartScene() {
  const bars = [
    { x: 14, height: 30, colour: "pink" },
    { x: 41, height: 44, colour: "orange" },
    { x: 68, height: 54, colour: "blue" },
    { x: 95, height: 70, colour: "green" },
  ];
  return (
    <svg viewBox={VIEW} className={styles.drawing}>
      <defs>
        <Shade id="chart-pink" from="#ff76a8" to="#cf1f63" />
        <Shade id="chart-orange" from="#ffcf57" to="#f07f25" />
        <Shade id="chart-blue" from="#68ccff" to="#2463db" />
        <Shade id="chart-green" from="#a5f27c" to="#27ab70" />
        <Shade id="chart-base" from="#f1ecfa" to="#b5a9cb" />
      </defs>
      <rect x="4" y="88" width="122" height="10" rx="5" fill="url(#chart-base)" />
      {bars.map(({ x, height, colour }) => (
        <g key={x} data-move="" className={styles.bar}>
          <rect
            x={x}
            y={89 - height}
            width="21"
            height={height}
            rx="5"
            fill={`url(#chart-${colour})`}
          />
          <rect
            x={x + 3.5}
            y={93 - height}
            width="4"
            height={height - 10}
            rx="2"
            fill="white"
            opacity="0.4"
          />
        </g>
      ))}
      <path
        data-move=""
        className={styles.line}
        pathLength="100"
        d="M14 46L46 29L72 25L103 8"
        fill="none"
        stroke="#5b37c9"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        data-move=""
        className={styles.tip}
        d="M116 1L107 17L98 2z"
        fill="#5b37c9"
        stroke="#5b37c9"
        strokeWidth="3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Designer Studio: a dashboard being put together. */
export function DashboardScene() {
  return (
    <svg viewBox={VIEW} className={styles.drawing}>
      <defs>
        <Shade id="board" from="#ffffff" to="#d9d0ea" />
        <Shade id="board-bar" from="#5cc0ff" to="#2459d6" />
        <Shade id="board-card" from="#ffffff" to="#eee8f8" />
        <Shade id="board-green" from="#a5f27c" to="#27ab70" />
        <Shade id="board-orange" from="#ffcf57" to="#f07f25" />
        <Shade id="board-pink" from="#ff76a8" to="#cf1f63" />
      </defs>
      <rect x="5" y="8" width="116" height="88" rx="10" fill="#8f80ad" />
      <rect x="5" y="4" width="116" height="88" rx="10" fill="url(#board)" />
      <path d="M5 20V14A10 10 0 0 1 15 4H111A10 10 0 0 1 121 14V20Z" fill="url(#board-bar)" />
      <g fill="white">
        <circle cx="15" cy="12" r="2.6" />
        <circle cx="23" cy="12" r="2.6" opacity="0.75" />
        <circle cx="31" cy="12" r="2.6" opacity="0.5" />
      </g>

      <g fill="url(#board-card)" stroke="#cfc5e2">
        <rect x="11" y="26" width="46" height="36" rx="5" />
        <rect x="11" y="67" width="104" height="19" rx="5" />
      </g>
      <g fill="none" strokeWidth="8" transform="rotate(-90 34 44)">
        <circle cx="34" cy="44" r="11" stroke="#4aa8f5" />
        <circle
          data-move=""
          className={styles.line}
          cx="34"
          cy="44"
          r="11"
          pathLength="154"
          stroke="#f5458a"
          style={{ strokeDasharray: "100 54" }}
        />
      </g>
      <path
        data-move=""
        className={styles.line}
        pathLength="100"
        d="M18 80L34 73L50 78L68 71L86 76L108 71"
        fill="none"
        stroke="#27ab70"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      <rect
        x="63"
        y="26"
        width="52"
        height="36"
        rx="5"
        fill="#d6e6ff"
        stroke="#4a86e8"
        strokeWidth="1.5"
        strokeDasharray="4 3"
      />
      <g data-move="" className={styles.dragged}>
        <rect x="65" y="27" width="52" height="36" rx="5" fill="#7c6b9d" opacity="0.35" />
        <rect
          x="63"
          y="24"
          width="52"
          height="36"
          rx="5"
          fill="url(#board-card)"
          stroke="#b9abd2"
        />
        <rect x="70" y="42" width="9" height="13" rx="2.5" fill="url(#board-pink)" />
        <rect x="84" y="35" width="9" height="20" rx="2.5" fill="url(#board-orange)" />
        <rect x="98" y="29" width="9" height="26" rx="2.5" fill="url(#board-green)" />
        <path
          d="M100 48l0 31 8-7 5.5 12 7-3.2-5.5-11.5 10.5-.8z"
          fill="#141d3d"
          stroke="white"
          strokeWidth="3"
          strokeLinejoin="round"
          paintOrder="stroke"
        />
      </g>
    </svg>
  );
}
