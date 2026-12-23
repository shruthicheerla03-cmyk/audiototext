export default function BrandMark({ size = 32, variant = 'plum' }) {
  const gradientId = `saywise-grad-${variant}-${size}`
  return (
    <span className={`brand-emblem brand-emblem--${variant}`} style={{ width: size, height: size }} aria-hidden="true">
      <svg width={size} height={size} viewBox="0 0 36 36" fill="none">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            {variant === 'light' ? (
              <>
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="100%" stopColor="#fdede3" />
              </>
            ) : (
              <>
                <stop offset="0%" stopColor="#3b1e4e" />
                <stop offset="60%" stopColor="#6e3ea8" />
                <stop offset="100%" stopColor="#e85d4a" />
              </>
            )}
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="10" fill={`url(#${gradientId})`} />
        {/* Left side: voice waveform */}
        <path
          d="M8.5 14.5v7M12.5 10.5v15M16.5 13v10"
          stroke={variant === 'light' ? '#3b1e4e' : '#ffffff'}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        {/* Right side: crisp transcribed text lines */}
        <path
          d="M21.5 13h6.5M21.5 18h5M21.5 23h6.5"
          stroke={variant === 'light' ? '#e85d4a' : '#fad6c1'}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    </span>
  )
}
