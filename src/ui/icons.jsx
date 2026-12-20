// The app's line icons. They take the colour of the text around them and are hidden from screen
// readers, so a button with only an icon needs its own aria-label.
// `size` is in pixels and `weight` is the line's thickness (on a 24 by 24 drawing).

const Svg = ({ size = 20, weight = 1.8, children, ...rest }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={weight} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...rest}>
    {children}
  </svg>
);

export const SearchIcon = (props) => (
  <Svg size={18} weight={2} {...props}>
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.5-3.5" />
  </Svg>
);

export const ScanIcon = (props) => (
  <Svg size={18} weight={2} {...props}>
    <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M7 8v8M10 8v8M13 8v8M17 8v8" />
  </Svg>
);

export const FilterIcon = (props) => (
  <Svg weight={1.9} {...props}>
    <path d="M4 7h10M18 7h2M4 17h4M12 17h8" />
    <circle cx="16" cy="7" r="2.2" />
    <circle cx="10" cy="17" r="2.2" />
  </Svg>
);

export const DiceIcon = (props) => (
  <Svg {...props}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <g fill="currentColor" stroke="none">
      <circle cx="8.5" cy="8.5" r="1.3" />
      <circle cx="15.5" cy="8.5" r="1.3" />
      <circle cx="12" cy="12" r="1.3" />
      <circle cx="8.5" cy="15.5" r="1.3" />
      <circle cx="15.5" cy="15.5" r="1.3" />
    </g>
  </Svg>
);

export const TickIcon = (props) => (
  <Svg weight={2.4} {...props}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Svg>
);

export const ArrowIcon = (props) => (
  <Svg {...props}>
    <path d="M5 12h13M13 6l6 6-6 6" />
  </Svg>
);

export const AlertIcon = (props) => (
  <Svg {...props}>
    <path d="M12 7v6M12 17h.01" />
  </Svg>
);

export const BackIcon = (props) => (
  <Svg size={22} weight={2} {...props}>
    <path d="M15 5l-7 7 7 7" />
  </Svg>
);

export const ForwardIcon = (props) => (
  <Svg size={16} weight={2} {...props}>
    <path d="M9 5l7 7-7 7" />
  </Svg>
);

export const PersonIcon = (props) => (
  <Svg {...props}>
    <circle cx="12" cy="8.5" r="3.6" />
    <path d="M4.8 20c1.2-3.6 4-5.4 7.2-5.4s6 1.8 7.2 5.4" />
  </Svg>
);

export const CloudIcon = (props) => (
  <Svg size={18} weight={1.9} {...props}>
    <path d="M17.5 19H8a5 5 0 1 1 1.6-9.7A6 6 0 0 1 21 11.5 3.8 3.8 0 0 1 17.5 19z" />
  </Svg>
);

export const GearIcon = (props) => (
  <Svg {...props}>
    <circle cx="12" cy="12" r="3" />
    <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
  </Svg>
);

export const SignOutIcon = (props) => (
  <Svg {...props}>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="M16 17l5-5-5-5" />
    <path d="M21 12H9" />
  </Svg>
);

export const TableIcon = (props) => (
  <Svg {...props}>
    <rect x="3.5" y="4" width="17" height="16" rx="2" />
    <path d="M3.5 9.5h17M3.5 15h17M9.5 9.5V20" />
  </Svg>
);

export const DownloadIcon = (props) => (
  <Svg {...props}>
    <path d="M12 4v11" />
    <path d="M7 10l5 5 5-5" />
    <path d="M4 20h16" />
  </Svg>
);

export const UploadIcon = (props) => (
  <Svg {...props}>
    <path d="M12 15V4" />
    <path d="M7 9l5-5 5 5" />
    <path d="M4 20h16" />
  </Svg>
);

// A slip of paper tucked into a book: lending it.
export const LendIcon = (props) => (
  <Svg {...props}>
    <path d="M5 6h9a2 2 0 0 1 2 2v12H7a2 2 0 0 1-2-2z" />
    <path d="M9 6V3h7v5" />
    <path d="M19 12h-3M17.5 10.5 19 12l-1.5 1.5" />
  </Svg>
);
