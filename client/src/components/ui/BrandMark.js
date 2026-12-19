export default function BrandMark({ size = 24, className = "" }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="MeetFlow"
      role="img"
    >
      <rect
        x="3"
        y="7"
        width="30"
        height="34"
        rx="9"
        stroke="currentColor"
        strokeWidth="3.5"
      />
      <path
        d="M10 31V17L18 26L26 17V31"
        stroke="currentColor"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M34 18L44 12V36L34 30V18Z"
        fill="#38BDF8"
        stroke="#38BDF8"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M37 21L42 24L37 27V21Z"
        fill="#0F172A"
      />
    </svg>
  );
}
