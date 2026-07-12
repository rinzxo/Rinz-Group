export function VerifiedBadge({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg 
      className={`shrink-0 ${className}`} 
      viewBox="0 0 24 24" 
      fill="none" 
      xmlns="http://www.w3.org/2000/svg" 
    >
      <title>Verified Account</title>
      <circle cx="12" cy="12" r="10" fill="url(#verified-gradient)" />
      <path 
        d="M8.5 12.5L11 15L16 9" 
        stroke="#050607" 
        strokeWidth="2.5" 
        strokeLinecap="round" 
        strokeLinejoin="round" 
      />
      <defs>
        <linearGradient id="verified-gradient" x1="2" y1="2" x2="22" y2="22" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FDE047" />
          <stop offset="0.5" stopColor="#d0b06f" />
          <stop offset="1" stopColor="#927339" />
        </linearGradient>
      </defs>
    </svg>
  )
}
