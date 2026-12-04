// The places in the cartoons, 1740 wide and 850 high. People stand at about y = 800. `front` is drawn before them.
import { Thing } from "./things";

type Place = { back: (time: number) => React.ReactNode; front?: (time: number) => React.ReactNode };

const round = { strokeLinecap: "round", strokeLinejoin: "round" } as const;

function Room({ wall, floor, line, base = "#ffffff" }: { wall: string; floor: string; line: string; base?: string }) {
  return (
    <>
      <rect width="1740" height="850" fill={wall} />
      <rect y="640" width="1740" height="210" fill={floor} />
      <rect y="622" width="1740" height="20" fill={base} />
      <g stroke={line} strokeWidth="4">
        <path d="M0 700H1740M0 775H1740M210 642L90 850M560 642L500 850M910 642L910 850M1260 642L1320 850M1580 642L1700 850" />
      </g>
    </>
  );
}

function Window({ x, y = 90, w = 340, h = 300, time, night }: { x: number; y?: number; w?: number; h?: number; time: number; night?: boolean }) {
  const id = `window-${x}`;
  const drift = (time / 90) % (w + 260);
  return (
    <g transform={`translate(${x} ${y})`}>
      <clipPath id={id}>
        <rect width={w} height={h} rx="12" />
      </clipPath>
      <g clipPath={`url(#${id})`}>
        <rect width={w} height={h} fill={night ? "#1d2f66" : "#9fd4ff"} />
        {night ? (
          <>
            <circle cx={w - 80} cy="74" r="36" fill="#fff2c4" />
            <circle cx={w - 64} cy="64" r="30" fill="#1d2f66" />
            {[[50, 60], [110, 110], [170, 46], [70, 170], [230, 150]].map(([a, b]) => (
              <circle key={a} cx={a} cy={b} r={2.5 + Math.sin(time / 300 + a) * 1.2} fill="white" />
            ))}
          </>
        ) : (
          <>
            <circle cx={w - 70} cy="66" r="34" fill="#ffe08a" />
            <g fill="white" opacity="0.92">
              <path transform={`translate(${drift - 150} 92)`} d="M0 40A22 22 0 0 1 8-2A34 34 0 0 1 72-10A26 26 0 0 1 104 40Z" />
              <path transform={`translate(${((drift + 260) % (w + 260)) - 150} 168) scale(0.7)`} d="M0 40A22 22 0 0 1 8-2A34 34 0 0 1 72-10A26 26 0 0 1 104 40Z" />
            </g>
          </>
        )}
        <g fill={night ? "#152350" : "#7fb0e6"}>
          {[[0, 96], [58, 140], [124, 84], [184, 120], [250, 160], [312, 100]].map(([a, b]) => (
            <rect key={a} x={a} y={h - b} width="54" height={b} />
          ))}
        </g>
        <g fill={night ? "#ffd778" : "#cfe7ff"} opacity="0.85">
          {[[14, 70], [74, 112], [74, 70], [138, 56], [200, 88], [264, 130], [264, 80]].map(([a, b]) => (
            <rect key={`${a} ${b}`} x={a} y={h - b} width="22" height="16" />
          ))}
        </g>
      </g>
      <rect width={w} height={h} rx="12" fill="none" stroke="white" strokeWidth="16" />
      <path d={`M${w / 2} 0V${h}`} stroke="white" strokeWidth="10" />
      <rect x="-20" y={h - 2} width={w + 40} height="20" rx="8" fill="#e4ecf8" />
    </g>
  );
}

function Plant({ x, y, s = 1, time }: { x: number; y: number; s?: number; time: number }) {
  const sway = Math.sin(time / 900 + x) * 2;
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="0" rx="70" ry="11" fill="#0a1a3c" opacity="0.15" />
      <g transform={`rotate(${sway} 0 -90)`}>
        {[-62, -38, -14, 14, 38, 62].map((a, i) => (
          <path key={a} transform={`rotate(${a} 0 -86)`} d="M0-86C-34-140-30-200 0-244C30-200 34-140 0-86Z" fill={i % 2 ? "#2fa56f" : "#238a5d"} />
        ))}
      </g>
      <path d="M-46-94H46L34 0H-34Z" fill="#f08a5d" />
      <rect x="-52" y="-104" width="104" height="22" rx="8" fill="#d9713f" />
    </g>
  );
}

function Lamp({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <path d="M0 0V56" stroke="#5b6f99" strokeWidth="5" />
      <path d="M-58 92C-54 50 54 50 58 92Z" fill="#ffc65c" />
      <path d="M-58 92H58L150 420H-150Z" fill="#fff4cf" opacity="0.16" />
    </g>
  );
}

function Frame({ x, y, w = 130, h = 100, children }: { x: number; y: number; w?: number; h?: number; children: React.ReactNode }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height={h} rx="8" fill="white" stroke="#c9d6ee" strokeWidth="6" />
      <g transform={`translate(${w / 2} ${h / 2})`}>{children}</g>
    </g>
  );
}

function Desk({ x, y = 800, w = 560, color = "#d49a63" }: { x: number; y?: number; w?: number; color?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cx={w / 2} cy="2" rx={w / 2} ry="12" fill="#0a1a3c" opacity="0.16" />
      <path d={`M30-190V0M${w - 30}-190V0`} stroke="#7a5338" strokeWidth="20" />
      <rect x={w - 190} y="-190" width="150" height="130" fill="#b87d4b" />
      <path d={`M${w - 140}-150H${w - 90}M${w - 140}-96H${w - 90}`} stroke="#7a5338" strokeWidth="8" {...round} />
      <path d={`M${w - 190}-124H${w - 40}`} stroke="#a36b3d" strokeWidth="4" />
      <rect y="-212" width={w} height="28" rx="10" fill={color} />
    </g>
  );
}

const cabinet = (x: number) => (
  <g transform={`translate(${x} 640)`}>
    <rect y="-290" width="170" height="300" rx="8" fill="#8ea6d2" />
    {[-278, -184, -90].map((y) => (
      <g key={y}>
        <rect x="12" y={y} width="146" height="82" rx="6" fill="#a9bee3" />
        <rect x="58" y={y + 18} width="54" height="20" rx="4" fill="white" />
        <path d={`M62 ${y + 56}H108`} stroke="#5b6f99" strokeWidth="8" {...round} />
      </g>
    ))}
  </g>
);

export const SETS = {
  office: {
    back: (time) => (
      <>
        <Room wall="#dbe8fb" floor="#b8c9e6" line="#a9bcdd" />
        <Window x={110} time={time} />
        <Window x={1290} time={time} />
        <Lamp x={650} />
        <Lamp x={1090} />
        <Frame x={800} y={130} w={150} h={170}>
          <g transform="scale(0.85)">
            <Thing name="shield" time={time} />
          </g>
        </Frame>
        {cabinet(560)}
        <Plant x={1140} y={664} s={0.9} time={time} />
      </>
    ),
  },
  desk: {
    back: (time) => (
      <>
        <Room wall="#dbe8fb" floor="#b8c9e6" line="#a9bcdd" />
        <Window x={120} time={time} />
        <Lamp x={870} />
        {cabinet(1470)}
        <Frame x={1150} y={120} w={170} h={130}>
          <g transform="scale(0.8)">
            <Thing name="people" time={time} />
          </g>
        </Frame>
        <Plant x={96} y={668} s={0.9} time={time} />
      </>
    ),
    front: () => <Desk x={590} y={834} />,
  },
  clinic: {
    back: (time) => (
      <>
        <Room wall="#d7f1f0" floor="#b5d9da" line="#a2cbcc" />
        <rect y="470" width="1740" height="152" fill="#bfe5e4" />
        <Window x={1330} y={80} w={300} time={time} />
        <g transform="translate(770 70)">
          <rect x="-250" width="500" height="104" rx="18" fill="white" />
          <g transform="translate(-190 52) scale(0.62)">
            <rect x="-52" y="-52" width="104" height="104" rx="26" fill="#ef5b62" />
            <path d="M0-30V30M-30 0H30" stroke="white" strokeWidth="20" {...round} />
          </g>
          <text x="32" y="70" textAnchor="middle" fontSize="52" fontWeight="750" fill="#0b6f6c">City Clinic</text>
        </g>
        <g transform="translate(110 120)">
          <Frame x={0} y={0} w={170} h={210}>
            <Thing name="heart" time={time} />
          </Frame>
        </g>
        <Plant x={1640} y={668} s={0.95} time={time} />
      </>
    ),
    front: () => (
      <g transform="translate(480 834)">
        <path d="M0-236H580V0H0Z" fill="#f3fbfb" />
        <path d="M0-236H580V-196H0Z" fill="#cfe9e8" />
        <rect x="-22" y="-262" width="624" height="34" rx="12" fill="#12a5a0" />
        <path d="M50-150H530" stroke="#cfe9e8" strokeWidth="12" {...round} />
      </g>
    ),
  },
  elevator: {
    back: (time) => (
      <>
        <rect width="1740" height="850" fill="#8194ba" />
        <rect y="700" width="1740" height="150" fill="#56678f" />
        {[130, 480, 830, 1180, 1530].map((x) => (
          <rect key={x} x={x - 130} y="60" width="300" height="600" rx="14" fill={x === 830 ? "#b9c7e2" : "#a3b4d6"} />
        ))}
        <path d="M850 60V660" stroke="#8ea1c6" strokeWidth="6" />
        <path d="M40 440H660M1040 440H1700" stroke="#dfe8f7" strokeWidth="16" {...round} />
        <rect y="0" width="1740" height="38" fill="#eef4ff" />
        <g transform="translate(850 46)">
          <rect x="-96" width="192" height="80" rx="16" fill="#1d2848" />
          <text x="22" y="58" textAnchor="middle" fontSize="52" fontWeight="750" fill="#ffc65c">{Math.max(2, 9 - Math.floor(time / 2600))}</text>
          <path d="M-56 30H-20L-38 56Z" fill="#ffc65c" />
        </g>
        <g transform="translate(1590 260)">
          <rect x="-46" y="-50" width="92" height="250" rx="16" fill="#dfe8f7" />
          {[0, 1, 2, 3].flatMap((r) => [-18, 18].map((x) => <circle key={`${r} ${x}`} cx={x} cy={-16 + r * 46} r="13" fill={r === 2 && x > 0 ? "#ffc65c" : "#8ea1c6"} />))}
        </g>
      </>
    ),
  },
  cafe: {
    back: (time) => (
      <>
        <Room wall="#fbe6cf" floor="#d9ab7f" line="#c99a6d" base="#fff7ec" />
        <rect x="1090" y="80" width="520" height="290" rx="16" fill="#3a4a45" />
        <text x="1130" y="150" fontSize="46" fontWeight="750" fill="#ffe9c9">Corner Café</text>
        <path d="M1130 190H1380M1130 232H1340M1130 274H1400M1130 316H1320M1500 190H1560M1500 232H1560M1500 274H1560M1500 316H1560" stroke="#9fb5ab" strokeWidth="10" {...round} />
        <Window x={120} time={time} w={420} />
        <Lamp x={700} />
        <Lamp x={960} />
        <Plant x={1640} y={668} s={0.9} time={time} />
        <g transform="translate(790 420)">
          <rect x="-150" y="-60" width="300" height="110" rx="18" fill="#12797f" />
          <g transform="translate(-92 -8) scale(0.5)">
            <Thing name="wifi" time={time} />
          </g>
          <text x="42" y="8" textAnchor="middle" fontSize="36" fontWeight="700" fill="white">Free Wi-Fi</text>
        </g>
      </>
    ),
    front: () => (
      <g transform="translate(560 834)">
        <ellipse cx="260" cy="2" rx="140" ry="12" fill="#0a1a3c" opacity="0.18" />
        <path d="M260-190V-8M190-6H330" stroke="#6a4632" strokeWidth="20" {...round} />
        <rect y="-214" width="520" height="28" rx="14" fill="#9a5c34" />
      </g>
    ),
  },
  home: {
    back: (time) => (
      <>
        <Room wall="#ece4fb" floor="#c9a98a" line="#b99777" />
        <Window x={130} time={time} night />
        <g transform="translate(1180 120)">
          <rect width="400" height="20" rx="6" fill="#b87d4b" />
          <rect y="150" width="400" height="20" rx="6" fill="#b87d4b" />
          {["#ef7d57", "#12a5a0", "#5ba4f5", "#f7b02c", "#8a63d8", "#ef5b62", "#22a565"].map((c, i) => (
            <rect key={c} x={24 + i * 30} y={i % 2 ? 48 : 60} width="26" height={i % 2 ? 102 : 90} rx="3" fill={c} />
          ))}
          <g transform="translate(330 96) scale(0.8)">
            <Thing name="house" time={time} />
          </g>
        </g>
        <Frame x={740} y={120} w={190} h={150}>
          <g transform="scale(0.9)">
            <Thing name="heart" time={time} />
          </g>
        </Frame>
        <Lamp x={1010} />
        <Plant x={96} y={668} s={0.85} time={time} />
        <g transform="translate(1180 676)">
          <rect x="0" y="-210" width="480" height="150" rx="40" fill="#7d6bd0" />
          <rect x="-30" y="-120" width="540" height="110" rx="34" fill="#9382e0" />
          <path d="M20-10V14M460-10V14" stroke="#4c3d92" strokeWidth="16" {...round} />
          <rect x="330" y="-190" width="100" height="90" rx="22" fill="#ffc65c" transform="rotate(8 380 -145)" />
        </g>
      </>
    ),
    front: () => <Desk x={560} y={834} color="#c98a58" />,
  },
  server: {
    back: (time) => (
      <>
        <Room wall="#1c2c5c" floor="#16244c" line="#24376d" base="#2b4183" />
        {[70, 340, 610, 880, 1150, 1420].map((x, c) => (
          <g key={x} transform={`translate(${x} 80)`}>
            <rect width="240" height="566" rx="14" fill="#0f1a3b" stroke="#33498c" strokeWidth="5" />
            {Array.from({ length: 9 }, (_, r) => (
              <g key={r} transform={`translate(16 ${18 + r * 60})`}>
                <rect width="208" height="46" rx="7" fill="#203265" />
                {[0, 1, 2].map((i) => (
                  <circle key={i} cx={22 + i * 22} cy="23" r="6.5" fill={Math.sin(time / (170 + i * 60) + r * 2.1 + c * 3 + i) > 0 ? "#5fd690" : "#2d5a66"} />
                ))}
                <path d="M110 23H190" stroke="#3f58a3" strokeWidth="8" strokeDasharray="5 9" />
              </g>
            ))}
          </g>
        ))}
      </>
    ),
  },
  meeting: {
    back: (time) => (
      <>
        <Room wall="#e4ecfa" floor="#b9c7e4" line="#a9b9da" />
        <rect x="560" y="80" width="620" height="350" rx="18" fill="#26345c" />
        <rect x="578" y="98" width="584" height="314" rx="8" fill="#f4f8ff" />
        <path d="M630 350V290M700 350V240M770 350V260M840 350V190" stroke="#2f7df0" strokeWidth="38" />
        <path d="M900 180H1110M900 224H1070M900 268H1110M900 312H1040" stroke="#b7c8e8" strokeWidth="14" {...round} />
        <Window x={110} time={time} w={320} />
        <Window x={1320} time={time} w={320} />
        <Plant x={1650} y={668} s={0.8} time={time} />
      </>
    ),
  },
  /** A desk after work, from above, with everything on it that shouldn't be. */
  messy: {
    back: (time) => (
      <>
        <rect width="1740" height="850" fill="#dbe8fb" />
        <rect y="470" width="1740" height="380" fill="#d49a63" />
        <rect y="470" width="1740" height="26" fill="#e4b27e" />
        <path d="M0 600H1740M0 730H1740" stroke="#c68c55" strokeWidth="4" />
        <Window x={1370} y={50} w={300} h={260} time={time} />
        {/* The screen that nobody locked */}
        <g transform="translate(720 500)">
          <path d="M-40-40H40L60 30H-60Z" fill="#8ea1c6" />
          <rect x="-110" y="22" width="220" height="20" rx="10" fill="#7186b3" />
          <rect x="-300" y="-390" width="600" height="360" rx="20" fill="#26345c" />
          <rect x="-280" y="-370" width="560" height="320" rx="8" fill="#f4f8ff" />
          <rect x="-280" y="-370" width="560" height="54" fill="#1f5be0" />
          <text x="-256" y="-332" fontSize="32" fontWeight="700" fill="white">Member record</text>
          <circle cx="-210" cy="-240" r="42" fill="#82b4ff" />
          <text x="-140" y="-252" fontSize="34" fontWeight="700" fill="#1d2848">Maria Lopez</text>
          <text x="-140" y="-212" fontSize="28" fill="#4a5a80">Born 04/12/1981</text>
          <text x="-250" y="-148" fontSize="28" fill="#4a5a80">Diagnosis: diabetes, type 2</text>
          <path d="M-250-110H180M-250-80H90" stroke="#c9d6ee" strokeWidth="12" {...round} />
        </g>
        {/* The password on a note */}
        <g transform="translate(1120 250) rotate(5)">
          <rect x="-92" y="-82" width="184" height="172" fill="#ffe27a" />
          <path d="M-92 60L-60 90H-92Z" fill="#d9b843" />
          <text x="0" y="-26" textAnchor="middle" fontSize="32" fontWeight="700" fill="#5b4708">Password</text>
          <text x="0" y="26" textAnchor="middle" fontSize="36" fontWeight="750" fill="#c8373b">Summer26!</text>
        </g>
        {/* Papers with health information */}
        <g transform="translate(230 610) rotate(-9)">
          <rect x="-150" y="-95" width="290" height="200" rx="6" fill="#eef3fb" transform="rotate(8)" />
          <rect x="-150" y="-95" width="290" height="200" rx="6" fill="white" stroke="#c9d6ee" strokeWidth="3" />
          <text x="-128" y="-50" fontSize="30" fontWeight="750" fill="#c8373b">Lab results</text>
          <path d="M-128-18H110M-128 12H70M-128 42H100M-128 72H30" stroke="#b7c8e8" strokeWidth="10" {...round} />
        </g>
        {/* Keyboard */}
        <g transform="translate(720 640)">
          <path d="M-250-46H250L284 62H-284Z" fill="#eaf0fb" stroke="#c3d0e8" strokeWidth="6" {...round} />
          <path d="M-232-22H232M-244 8H244M-256 38H256" stroke="#b7c8e8" strokeWidth="18" strokeDasharray="30 9" />
        </g>
        {/* Badge */}
        <g transform="translate(1180 660) rotate(-14)">
          <path d="M-40-70C-190-170-60-210 20-140C80-90 30-70 0-70" fill="none" stroke="#2f7df0" strokeWidth="11" {...round} />
          <rect x="-66" y="-76" width="132" height="176" rx="14" fill="white" stroke="#9db2d6" strokeWidth="5" />
          <rect x="-66" y="-76" width="132" height="42" rx="12" fill="#2f7df0" />
          <circle cx="0" cy="4" r="28" fill="#f7b84a" />
          <path d="M-36 52H36M-24 74H24" stroke="#9db2d6" strokeWidth="9" {...round} />
        </g>
        {/* Bin */}
        <g transform="translate(1520 700)">
          <path d="M-60-110L-20-190L40-170L30-90Z" fill="white" stroke="#c9d6ee" strokeWidth="4" />
          <path d="M10-100L60-200L110-160L80-80Z" fill="#f4f8ff" stroke="#c9d6ee" strokeWidth="4" />
          <path d="M36-136L72-120M28-112L62-98" stroke="#ef8f8f" strokeWidth="7" {...round} />
          <path d="M-110-100H120L94 120H-84Z" fill="#7186b3" />
          <rect x="-124" y="-118" width="258" height="32" rx="14" fill="#5b6f99" />
          <path d="M-50-60L-38 90M6-60V90M60-60L50 90" stroke="#5b6f99" strokeWidth="9" {...round} />
        </g>
        {/* These are fine */}
        <g transform="translate(300 380) scale(1.25)">
          <Plant x={0} y={70} s={0.7} time={time} />
        </g>
        <g transform="translate(1110 436) scale(1.05)">
          <Thing name="coffee" time={time} />
        </g>
      </>
    ),
  },
  /** A message that wants something. */
  mail: {
    back: () => (
      <>
        <rect width="1740" height="850" fill="#26345c" />
        <rect x="90" y="70" width="1560" height="710" rx="24" fill="white" />
        <path d="M90 94A24 24 0 0 1 114 70H1626A24 24 0 0 1 1650 94V160H90Z" fill="#dbe6fa" />
        {["#ef5b62", "#f7b02c", "#5fd690"].map((c, i) => (
          <circle key={c} cx={140 + i * 44} cy="115" r="14" fill={c} />
        ))}
        <circle cx="200" cy="262" r="54" fill="#8a63d8" />
        <text x="200" y="282" textAnchor="middle" fontSize="58" fontWeight="750" fill="white">H</text>
        <g fill="#14224a">
          <text x="290" y="250" fontSize="50" fontWeight="750">Help Desk</text>
          <text x="290" y="304" fontSize="40" fill="#4a5a80">helpdesk@healthp1an.example</text>
          <text x="146" y="420" fontSize="62" fontWeight="800" fill="#c8373b">LAST WARNING!!!</text>
          <text x="146" y="510" fontSize="50">Your account will be closed in 10 minutes.</text>
          <text x="146" y="580" fontSize="50">Send us your list of members to keep it open.</text>
        </g>
        <rect x="146" y="640" width="430" height="92" rx="20" fill="#1f5be0" />
        <text x="361" y="701" textAnchor="middle" fontSize="44" fontWeight="700" fill="white">Send the list now</text>
      </>
    ),
  },
} satisfies Record<string, Place>;

export type SetName = keyof typeof SETS;
