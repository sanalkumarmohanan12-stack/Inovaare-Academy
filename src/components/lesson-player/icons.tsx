const icon = (path: React.ReactNode, size = 24) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    width={size}
    height={size}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    {path}
  </svg>
);

const speaker = <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5Z" fill="currentColor" />;

const note = (
  <>
    <path d="M9.5 17.5V6l9-2v11.5" />
    <circle cx="7" cy="17.5" r="2.5" fill="currentColor" />
    <circle cx="16" cy="15.5" r="2.5" fill="currentColor" />
  </>
);

export const icons = {
  question: icon(
    <path d="M9 9.2a3.1 3.1 0 1 1 4.4 2.9c-1 .5-1.4 1.1-1.4 2.1M12 17.6v.1M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0" />,
    20,
  ),
  play: icon(<path d="M8 5.5v13l10.5-6.5Z" fill="currentColor" />),
  pause: icon(<path d="M8.5 6v12M15.5 6v12" strokeWidth="4" />),
  /** Back and forward 10 seconds: a circular arrow with 10 in it. */
  back10: icon(
    <>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4 3.5v3.7h3.7" />
      <text
        x="12.4"
        y="15.3"
        textAnchor="middle"
        fontSize="7.6"
        fontWeight="700"
        fill="currentColor"
        stroke="none"
      >
        10
      </text>
    </>,
  ),
  forward10: icon(
    <>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3M20 3.5v3.7h-3.7" />
      <text
        x="11.6"
        y="15.3"
        textAnchor="middle"
        fontSize="7.6"
        fontWeight="700"
        fill="currentColor"
        stroke="none"
      >
        10
      </text>
    </>,
  ),
  previous: icon(<path d="m14.5 6-6 6 6 6" />),
  next: icon(<path d="m9.5 6 6 6-6 6" />),
  sound: icon(
    <>
      {speaker}
      <path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a7.8 7.8 0 0 1 0 11" />
    </>,
  ),
  muted: icon(
    <>
      {speaker}
      <path d="m16 9.5 5 5m0-5-5 5" />
    </>,
  ),
  music: icon(note),
  noMusic: icon(
    <>
      <g opacity="0.55">{note}</g>
      <path d="m4 4 16 16" />
    </>,
  ),
  fullScreen: icon(<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5" />),
  click: icon(<path d="M9 9.5 20 13l-4.6 2.2L13 20ZM8 3v2.5M3 8h2.5M4.5 4.5l1.8 1.8" />, 18),
};
