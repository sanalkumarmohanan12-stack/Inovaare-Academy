// Things in the cartoons. Each is drawn around 0, 0 and is about 120 wide. `time` makes some of them move.

type Thing = (time: number) => React.ReactNode;
const round = { strokeLinecap: "round", strokeLinejoin: "round" } as const;
const lines = (color: string, ys: number[], from = -34, to = 34) =>
  ys.map((y, i) => <path key={y} d={`M${from} ${y}H${i % 2 ? to - 18 : to}`} stroke={color} strokeWidth="6" {...round} />);

const heart = "M0 26C-44-4-30-36-10-34C-4-33 0-28 0-24C0-28 4-33 10-34C30-36 44-4 0 26Z";

export const THINGS = {
  chart: () => (
    <>
      <rect x="-50" y="-62" width="100" height="130" rx="12" fill="#d48b4a" />
      <rect x="-41" y="-50" width="82" height="110" rx="5" fill="white" />
      <rect x="-22" y="-72" width="44" height="22" rx="8" fill="#5b6f99" />
      <path d={heart} transform="translate(-16 -20) scale(0.5)" fill="#ef5b62" />
      <path d="M6-28H30M6-16H24" stroke="#9db2d6" strokeWidth="6" {...round} />
      <path d="M-32 14H-16L-8 0L4 28L12 14H32" fill="none" stroke="#12a5a0" strokeWidth="5" {...round} />
      {lines("#c9d6ee", [40, 52], -30, 30)}
    </>
  ),
  folder: () => (
    <>
      <path d="M-62-38H-18L-6-24H58V46H-62Z" fill="#e79a2c" stroke="#e79a2c" strokeWidth="8" {...round} />
      <path d="M-44-34H40V10H-44Z" fill="white" />
      <path d="M-62-10H62L54 48H-58Z" fill="#ffc65c" stroke="#ffc65c" strokeWidth="8" {...round} />
      <path d={heart} transform="translate(0 20) scale(0.6)" fill="#ef5b62" />
    </>
  ),
  envelope: () => (
    <>
      <rect x="-64" y="-42" width="128" height="86" rx="10" fill="#ffffff" stroke="#b7c8e8" strokeWidth="4" />
      <path d="M-60-36L0 12L60-36" fill="#eaf1fd" stroke="#8faadb" strokeWidth="6" {...round} />
    </>
  ),
  badEnvelope: (time: number) => (
    <>
      <rect x="-64" y="-42" width="128" height="86" rx="10" fill="#ffe3df" stroke="#e2645a" strokeWidth="5" />
      <path d="M-60-36L0 12L60-36" fill="#ffd0ca" stroke="#e2645a" strokeWidth="6" {...round} />
      <g transform={`translate(52 -40) rotate(${Math.sin(time / 160) * 10})`}>
        <path d="M0-30L30 22H-30Z" fill="#f7b02c" stroke="#f7b02c" strokeWidth="10" {...round} />
        <path d="M0-12V6M0 16V17" stroke="#3b2608" strokeWidth="7" {...round} />
      </g>
    </>
  ),
  phone: () => (
    <>
      <rect x="-30" y="-58" width="60" height="116" rx="13" fill="#1d2848" />
      <rect x="-24" y="-48" width="48" height="92" rx="5" fill="#8fd0ff" />
      <path d="M-14-32H14M-14-18H6" stroke="white" strokeWidth="6" {...round} />
      <circle cx="0" cy="14" r="13" fill="white" opacity="0.8" />
    </>
  ),
  laptop: () => (
    <>
      <rect x="-70" y="-56" width="140" height="92" rx="9" fill="#26345c" />
      <rect x="-62" y="-48" width="124" height="76" rx="4" fill="#dcecff" />
      <path d={heart} transform="translate(-34 -18) scale(0.55)" fill="#ef5b62" />
      <path d="M-6-28H46M-6-14H34M-48 10H46" stroke="#86a6dc" strokeWidth="6" {...round} />
      <path d="M-84 36H84L74 52H-74Z" fill="#aebfdd" stroke="#aebfdd" strokeWidth="6" {...round} />
    </>
  ),
  lockedLaptop: () => (
    <>
      <rect x="-70" y="-56" width="140" height="92" rx="9" fill="#26345c" />
      <rect x="-62" y="-48" width="124" height="76" rx="4" fill="#16469e" />
      <rect x="-18" y="-14" width="36" height="30" rx="6" fill="#ffc65c" />
      <path d="M-11-14V-24A11 11 0 0 1 11-24V-14" fill="none" stroke="#ffc65c" strokeWidth="7" />
      <path d="M-84 36H84L74 52H-74Z" fill="#aebfdd" stroke="#aebfdd" strokeWidth="6" {...round} />
    </>
  ),
  lock: () => (
    <>
      <path d="M-26-8V-30A26 26 0 0 1 26-30V-8" fill="none" stroke="#b9c6df" strokeWidth="15" />
      <rect x="-46" y="-12" width="92" height="74" rx="14" fill="#f7b02c" />
      <path d="M-46 24H46V48A14 14 0 0 1 32 62H-32A14 14 0 0 1-46 48Z" fill="#de8f17" opacity="0.6" />
      <circle cx="0" cy="18" r="11" fill="#4a3007" />
      <path d="M0 22V40" stroke="#4a3007" strokeWidth="9" {...round} />
    </>
  ),
  openLock: () => (
    <>
      <path d="M-26-8V-38A26 26 0 0 1 22-50" fill="none" stroke="#b9c6df" strokeWidth="15" strokeLinecap="round" />
      <rect x="-46" y="-12" width="92" height="74" rx="14" fill="#e9605a" />
      <circle cx="0" cy="18" r="11" fill="#4d0f12" />
      <path d="M0 22V40" stroke="#4d0f12" strokeWidth="9" {...round} />
    </>
  ),
  key: () => (
    <g transform="rotate(-38)">
      <circle cx="-30" cy="0" r="27" fill="none" stroke="#f7b02c" strokeWidth="15" />
      <path d="M-2 0H62M40 0V22M58 0V18" stroke="#f7b02c" strokeWidth="14" {...round} />
    </g>
  ),
  shield: () => (
    <>
      <path d="M0-66L56-46V-2C56 36 30 58 0 70C-30 58-56 36-56-2V-46Z" fill="#2f7df0" />
      <path d="M0-66L56-46V-2C56 36 30 58 0 70Z" fill="#1c5bcc" />
      <path d="M-25 0L-6 20L28-20" fill="none" stroke="white" strokeWidth="14" {...round} />
    </>
  ),
  tick: () => (
    <>
      <circle r="52" fill="#22a565" />
      <path d="M-24 2L-6 20L26-18" fill="none" stroke="white" strokeWidth="14" {...round} />
    </>
  ),
  cross: () => (
    <>
      <circle r="52" fill="#e04a4f" />
      <path d="M-18-18L18 18M18-18L-18 18" stroke="white" strokeWidth="14" {...round} />
    </>
  ),
  alert: (time: number) => (
    <g transform={`scale(${1 + Math.sin(time / 190) * 0.05})`}>
      <path d="M0-50L54 42H-54Z" fill="#f7b02c" stroke="#f7b02c" strokeWidth="18" {...round} />
      <path d="M0-18V12M0 30V31" stroke="#3b2608" strokeWidth="12" {...round} />
    </g>
  ),
  question: () => (
    <>
      <circle r="52" fill="#7a5be0" />
      <path d="M-16-14A17 17 0 1 1 8 2C0 6 0 10 0 16M0 32V33" fill="none" stroke="white" strokeWidth="12" {...round} />
    </>
  ),
  scroll: () => (
    <>
      <path d="M-46-52H46V40H-46Z" fill="#ffefcf" />
      <rect x="-60" y="-66" width="120" height="22" rx="11" fill="#e2a85a" />
      <rect x="-60" y="38" width="120" height="22" rx="11" fill="#e2a85a" />
      {lines("#c79a5c", [-26, -10, 6, 22])}
    </>
  ),
  gavel: (time: number) => (
    <>
      <rect x="-56" y="42" width="94" height="18" rx="8" fill="#8a5230" />
      <g transform={`rotate(${-24 + Math.max(0, Math.sin(time / 260)) * 24} 46 20)`}>
        <path d="M-10-6L60 22" stroke="#b87642" strokeWidth="14" {...round} />
        <rect x="-44" y="-38" width="50" height="62" rx="10" fill="#9a5c34" transform="rotate(20 -20 -6)" />
        <path d="M-40-20L2-5M-48 2L-6 17" stroke="#f0c27c" strokeWidth="7" {...round} />
      </g>
    </>
  ),
  heart: (time: number) => (
    <g transform={`scale(${1.6 + Math.sin(time / 240) * 0.06})`}>
      <path d={heart} fill="#ef5b62" />
      <path d="M-18-20C-22-12-20-4-14 2" fill="none" stroke="#ffc1c1" strokeWidth="5" {...round} />
    </g>
  ),
  calendar: () => (
    <>
      <rect x="-54" y="-48" width="108" height="106" rx="14" fill="white" />
      <path d="M-54-34A14 14 0 0 1-40-48H40A14 14 0 0 1 54-34V-16H-54Z" fill="#e9605a" />
      <path d="M-28-60V-38M28-60V-38" stroke="#5b6f99" strokeWidth="9" {...round} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <rect key={i} x={-42 + (i % 4) * 23} y={-2 + Math.floor(i / 4) * 26} width="15" height="15" rx="4" fill={i === 6 ? "#2f7df0" : "#c9d6ee"} />
      ))}
    </>
  ),
  magnifier: () => (
    <>
      <path d="M24 24L56 56" stroke="#5b6f99" strokeWidth="19" {...round} />
      <circle cx="-8" cy="-8" r="42" fill="#cfe7ff" stroke="#2c4a86" strokeWidth="12" />
      <path d="M-32-14A26 26 0 0 1-12-34" fill="none" stroke="white" strokeWidth="8" {...round} />
    </>
  ),
  robot: (time: number) => (
    <>
      <path d="M0-44V-62" stroke="#5b6f99" strokeWidth="8" {...round} />
      <circle cx="0" cy="-66" r="9" fill={Math.sin(time / 200) > 0 ? "#3fd0d6" : "#f7b02c"} />
      <rect x="-54" y="-46" width="108" height="88" rx="26" fill="#e8f0ff" stroke="#8faadb" strokeWidth="5" />
      <rect x="-40" y="-30" width="80" height="46" rx="18" fill="#1d2848" />
      <circle cx="-17" cy="-7" r="9" fill="#3fd0d6" />
      <circle cx="17" cy="-7" r="9" fill="#3fd0d6" />
      <path d="M-13 28H13" stroke="#8faadb" strokeWidth="7" {...round} />
    </>
  ),
  cloud: () => (
    <path d="M-34 34A26 26 0 0 1-38-16A34 34 0 0 1 26-26A30 30 0 0 1 34 34Z" fill="white" stroke="#8faadb" strokeWidth="6" {...round} />
  ),
  coffee: (time: number) => (
    <>
      <path d="M-12-44Q-22-56-12-68M10-44Q0-56 10-68" fill="none" stroke="white" strokeWidth="6" opacity={0.5 + Math.sin(time / 400) * 0.3} {...round} />
      <path d="M-34-30H34L26 46A10 10 0 0 1 16 54H-16A10 10 0 0 1-26 46Z" fill="#e9605a" />
      <rect x="-40" y="-40" width="80" height="16" rx="8" fill="#6a4632" />
      <path d="M-31-4H31L28 26H-28Z" fill="#fff8ee" />
    </>
  ),
  bell: (time: number) => (
    <g transform={`rotate(${Math.sin(time / 110) * 11} 0 -50)`}>
      <circle cx="0" cy="46" r="13" fill="#c9790c" />
      <path d="M-48 36C-32 20-38-40 0-44C38-40 32 20 48 36Z" fill="#f7b02c" stroke="#f7b02c" strokeWidth="10" {...round} />
      <circle cx="0" cy="-52" r="9" fill="#f7b02c" />
    </g>
  ),
  clock: (time: number) => (
    <>
      <circle r="54" fill="white" stroke="#2c4a86" strokeWidth="10" />
      <path d="M0 0V-34" stroke="#2c4a86" strokeWidth="9" transform={`rotate(${time / 8})`} {...round} />
      <path d="M0 0V-22" stroke="#e9605a" strokeWidth="9" transform={`rotate(${time / 96 + 100})`} {...round} />
      <circle r="7" fill="#2c4a86" />
    </>
  ),
  hospital: () => (
    <>
      <rect x="-56" y="-40" width="112" height="100" rx="8" fill="#eef4ff" />
      <rect x="-26" y="-64" width="52" height="46" rx="8" fill="#ef5b62" />
      <path d="M0-54V-28M-13-41H13" stroke="white" strokeWidth="10" {...round} />
      {[-40, 20].flatMap((x) => [-8, 20].map((y) => <rect key={`${x} ${y}`} x={x} y={y} width="20" height="16" rx="3" fill="#82b4ff" />))}
      <rect x="-13" y="22" width="26" height="38" rx="4" fill="#2c4a86" />
    </>
  ),
  office: () => (
    <>
      <rect x="-40" y="-62" width="80" height="122" rx="8" fill="#5a8df0" />
      <rect x="0" y="-62" width="40" height="122" rx="8" fill="#3f6fd2" />
      {[-26, 8].flatMap((x) => [-48, -22, 4].map((y) => <rect key={`${x} ${y}`} x={x} y={y} width="18" height="15" rx="3" fill="#dcecff" />))}
      <rect x="-13" y="32" width="26" height="28" rx="4" fill="#17305f" />
    </>
  ),
  card: () => (
    <>
      <rect x="-66" y="-44" width="132" height="90" rx="13" fill="#12a5a0" />
      <rect x="-66" y="-30" width="132" height="18" fill="#0b6f6c" />
      <circle cx="-38" cy="16" r="15" fill="#d5fbf7" />
      <path d="M-10 8H44M-10 24H26" stroke="#d5fbf7" strokeWidth="7" {...round} />
    </>
  ),
  talk: () => (
    <>
      <path d="M-58-50H40A16 16 0 0 1 56-34V6A16 16 0 0 1 40 22H-18L-42 44V22H-58A0 0 0 0 1-58 22A14 14 0 0 1-70 8V-36A14 14 0 0 1-58-50Z" fill="white" />
      {lines("#82b4ff", [-28, -12, 4], -48, 34)}
    </>
  ),
  people: () => (
    <>
      <circle cx="-32" cy="-26" r="20" fill="#f7b84a" />
      <path d="M-66 46C-66-8 2-8 2 46Z" fill="#f7b84a" />
      <circle cx="28" cy="-30" r="23" fill="#3fd0d6" />
      <path d="M-12 50C-12-12 68-12 68 50Z" fill="#3fd0d6" />
    </>
  ),
  camera: () => (
    <>
      <rect x="-60" y="-36" width="120" height="82" rx="16" fill="#33456e" />
      <path d="M-22-36L-12-54H12L22-36Z" fill="#33456e" stroke="#33456e" strokeWidth="6" {...round} />
      <circle cx="0" cy="6" r="28" fill="#8fd0ff" stroke="white" strokeWidth="7" />
      <circle cx="42" cy="-18" r="6" fill="#ef5b62" />
    </>
  ),
  printer: () => (
    <>
      <rect x="-36" y="-60" width="72" height="50" rx="5" fill="white" />
      <rect x="-62" y="-22" width="124" height="60" rx="13" fill="#7186b3" />
      <rect x="-40" y="12" width="80" height="48" rx="5" fill="white" stroke="#c9d6ee" strokeWidth="3" />
      {lines("#9db2d6", [28, 42], -26, 26)}
      <circle cx="42" cy="-6" r="6" fill="#5fd690" />
    </>
  ),
  trash: () => (
    <>
      <path d="M-40-30H40L30 60H-30Z" fill="#8ea1c6" stroke="#8ea1c6" strokeWidth="8" {...round} />
      <path d="M-16-12L-12 44M16-12L12 44" stroke="#5b6f99" strokeWidth="7" {...round} />
      <rect x="-52" y="-46" width="104" height="17" rx="8" fill="#5b6f99" />
    </>
  ),
  shredder: (time: number) => (
    <>
      <rect x="-34" y={-66 + ((time / 30) % 22)} width="68" height="50" rx="4" fill="white" />
      <rect x="-58" y="-24" width="116" height="34" rx="11" fill="#33456e" />
      <path d="M-30 12V50M-16 12V58M-2 12V48M12 12V56M26 12V50" stroke="white" strokeWidth="8" {...round} />
    </>
  ),
  usb: () => (
    <g transform="rotate(-24)">
      <rect x="-56" y="-22" width="78" height="44" rx="11" fill="#e9605a" />
      <rect x="22" y="-14" width="34" height="28" rx="3" fill="#b9c6df" />
      <path d="M32-5H42M32 6H42" stroke="#5b6f99" strokeWidth="6" />
    </g>
  ),
  fish: (time: number) => (
    <g transform={`rotate(${Math.sin(time / 300) * 7})`}>
      <path d="M0-86V-30C0 4-34 4-34-18" fill="none" stroke="#c4d0e6" strokeWidth="9" {...round} />
      <rect x="-30" y="-10" width="92" height="62" rx="8" fill="white" stroke="#e2645a" strokeWidth="5" />
      <path d="M-26-5L16 26L58-5" fill="none" stroke="#e2645a" strokeWidth="6" {...round} />
    </g>
  ),
  globe: () => (
    <>
      <circle r="52" fill="#4d9cf0" />
      <path d="M-30-26C-10-40 4-20-8-6C-20 8-38 4-44-6ZM10 10C30 0 44 12 34 30C22 42 8 34 10 10Z" fill="#5fd690" />
      <ellipse rx="24" ry="52" fill="none" stroke="white" strokeWidth="4" opacity="0.6" />
      <path d="M-52 0H52" stroke="white" strokeWidth="4" opacity="0.6" />
    </>
  ),
  medal: () => (
    <>
      <path d="M-30-64L-6-10H14L-8-64ZM30-64L6-10H-14L8-64Z" fill="#2f7df0" />
      <circle cx="0" cy="20" r="40" fill="#f7b02c" />
      <circle cx="0" cy="20" r="28" fill="#ffd778" />
      <path d="M0 0L6 14L21 15L9 25L13 39L0 31L-13 39L-9 25L-21 15L-6 14Z" fill="#de8f17" />
    </>
  ),
  money: () => (
    <>
      <rect x="-64" y="-36" width="128" height="76" rx="10" fill="#22a565" />
      <rect x="-52" y="-25" width="104" height="54" rx="6" fill="none" stroke="#a8ecc9" strokeWidth="4" />
      <circle cx="0" cy="2" r="20" fill="#a8ecc9" />
      <path d="M7-6C2-12-8-9-7-3C-6 4 8 1 8 8C8 15-4 16-9 10M0-13V18" fill="none" stroke="#12683c" strokeWidth="4.5" {...round} />
    </>
  ),
  pill: () => (
    <g transform="rotate(-35)">
      <rect x="-60" y="-25" width="120" height="50" rx="25" fill="white" />
      <path d="M0-25H35A25 25 0 0 1 35 25H0Z" fill="#ef5b62" />
      <path d="M-40-10H-12" stroke="#dbe6fb" strokeWidth="7" {...round} />
    </g>
  ),
  wifi: () => (
    <g fill="none" stroke="#3fd0d6" strokeWidth="13" {...round}>
      <path d="M-54-14C-24-44 24-44 54-14M-32 10C-14-8 14-8 32 10" />
      <circle cx="0" cy="34" r="6" fill="#3fd0d6" />
    </g>
  ),
  eye: (time: number) => (
    <>
      <path d="M-64 0C-34-44 34-44 64 0C34 44-34 44-64 0Z" fill="white" />
      <circle cx={Math.sin(time / 500) * 14} cy="0" r="25" fill="#2f7df0" />
      <circle cx={Math.sin(time / 500) * 14} cy="0" r="12" fill="#17203c" />
    </>
  ),
  house: () => (
    <>
      <path d="M-44-4V54H44V-4" fill="#fff3df" stroke="#fff3df" strokeWidth="8" {...round} />
      <path d="M-62 2L0-54L62 2" fill="none" stroke="#e9605a" strokeWidth="17" {...round} />
      <rect x="-15" y="14" width="30" height="44" rx="5" fill="#8a5230" />
    </>
  ),
} satisfies Record<string, Thing>;

export type ThingName = keyof typeof THINGS;

export function Thing({ name, time }: { name: ThingName; time: number }) {
  return <>{THINGS[name](time)}</>;
}
