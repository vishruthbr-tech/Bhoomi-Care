function BhoomiCareLogo({ size = 56, className = '', variant = 'circle' }) {
  const isRoundedRect = variant === 'rect';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 96 96"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="bc-sky-grad" x1="48" y1="8" x2="48" y2="72" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ecfdf5" />
          <stop offset="100%" stopColor="#d1fae5" />
        </linearGradient>
        <linearGradient id="bc-soil-top" x1="48" y1="54" x2="48" y2="88" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8d5524" />
          <stop offset="55%" stopColor="#6b3e1b" />
          <stop offset="100%" stopColor="#46260f" />
        </linearGradient>
        <linearGradient id="bc-leaf-left" x1="22" y1="24" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#4ade80" />
          <stop offset="100%" stopColor="#15803d" />
        </linearGradient>
        <linearGradient id="bc-leaf-right" x1="74" y1="20" x2="48" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22c55e" />
          <stop offset="100%" stopColor="#14532d" />
        </linearGradient>
        <clipPath id={isRoundedRect ? 'bc-clip-rect' : 'bc-clip-circle'}>
          {isRoundedRect ? (
            <rect x="6" y="6" width="84" height="84" rx="22" />
          ) : (
            <circle cx="48" cy="48" r="42" />
          )}
        </clipPath>
      </defs>

      {/* Outer decorative ring / frame */}
      {isRoundedRect ? (
        <rect
          x="3"
          y="3"
          width="90"
          height="90"
          rx="25"
          fill="#ffffff"
          stroke="#166534"
          strokeWidth="2.5"
        />
      ) : (
        <circle
          cx="48"
          cy="48"
          r="45"
          fill="#ffffff"
          stroke="#166534"
          strokeWidth="2.5"
        />
      )}

      <g clipPath={isRoundedRect ? 'url(#bc-clip-rect)' : 'url(#bc-clip-circle)'}>
        {/* Soft botanical backdrop */}
        <rect x="0" y="0" width="96" height="96" fill="url(#bc-sky-grad)" />

        {/* Subtle warm sun/halo behind the plant */}
        <circle cx="48" cy="36" r="22" fill="#fef3c7" opacity="0.7" />

        {/* Rich brown soil mound & strata */}
        <path
          d="M4 62 C20 52, 36 53, 48 56 C60 53, 76 52, 92 62 L92 96 L4 96 Z"
          fill="url(#bc-soil-top)"
        />
        <path
          d="M4 70 C24 63, 40 66, 48 67 C58 66, 74 63, 92 70 L92 96 L4 96 Z"
          fill="#4a2810"
          opacity="0.65"
        />

        {/* Soil mineral/organic texture specks */}
        <circle cx="26" cy="68" r="1.6" fill="#c68b59" opacity="0.7" />
        <circle cx="38" cy="74" r="1.3" fill="#d4a373" opacity="0.6" />
        <circle cx="58" cy="70" r="1.7" fill="#c68b59" opacity="0.7" />
        <circle cx="69" cy="76" r="1.3" fill="#d4a373" opacity="0.6" />
        <circle cx="48" cy="80" r="1.5" fill="#b07d4f" opacity="0.6" />

        {/* Plant stem */}
        <path
          d="M48 58 C48 48, 48 39, 48 28"
          stroke="#15803d"
          strokeWidth="3.8"
          strokeLinecap="round"
        />

        {/* Left green leaf */}
        <path
          d="M48 46 C36 45, 25 38, 22 25 C34 24, 44 31, 48 42 Z"
          fill="url(#bc-leaf-left)"
        />
        <path
          d="M46 43 C38 38, 31 33, 25 27"
          stroke="#bbf7d0"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.85"
        />

        {/* Right green leaf */}
        <path
          d="M48 41 C59 38, 70 30, 74 18 C61 18, 52 26, 48 38 Z"
          fill="url(#bc-leaf-right)"
        />
        <path
          d="M49 38 C57 32, 64 26, 70 20"
          stroke="#bbf7d0"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.85"
        />

        {/* Top center young sprout */}
        <path
          d="M48 29 C44 21, 46 14, 49 12 C52 15, 53 22, 48 29 Z"
          fill="#22c55e"
        />
      </g>

      {/* Crisp inner border ring */}
      {isRoundedRect ? (
        <rect
          x="6"
          y="6"
          width="84"
          height="84"
          rx="22"
          stroke="#bbf7d0"
          strokeWidth="1.5"
        />
      ) : (
        <circle
          cx="48"
          cy="48"
          r="42"
          stroke="#bbf7d0"
          strokeWidth="1.5"
        />
      )}
    </svg>
  );
}

export default BhoomiCareLogo;
