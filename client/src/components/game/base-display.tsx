interface BaseDisplayProps {
  firstBase?: string | null;
  secondBase?: string | null;
  thirdBase?: string | null;
}

export default function BaseDisplay({ firstBase, secondBase, thirdBase }: BaseDisplayProps) {
  return (
    <div className="flex items-center justify-center space-x-2">
      <div className="text-xs text-green-200 mr-2">Bases:</div>
      
      {/* Baseball Diamond Layout */}
      <div className="relative">
        <svg width="60" height="60" viewBox="0 0 60 60" className="text-green-100">
          {/* Diamond outline */}
          <path
            d="M30 5 L55 30 L30 55 L5 30 Z"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          
          {/* Home Plate */}
          <circle cx="30" cy="50" r="3" fill="currentColor" />
          
          {/* First Base */}
          <rect
            x="47"
            y="27"
            width="6"
            height="6"
            fill={firstBase ? "#ea580c" : "currentColor"}
            className={firstBase ? "fill-orange-600" : "fill-current"}
          />
          
          {/* Second Base */}
          <rect
            x="27"
            y="7"
            width="6"
            height="6"
            fill={secondBase ? "#ea580c" : "currentColor"}
            className={secondBase ? "fill-orange-600" : "fill-current"}
          />
          
          {/* Third Base */}
          <rect
            x="7"
            y="27"
            width="6"
            height="6"
            fill={thirdBase ? "#ea580c" : "currentColor"}
            className={thirdBase ? "fill-orange-600" : "fill-current"}
          />
        </svg>
      </div>
      
      {/* Base Status Text */}
      <div className="text-xs text-green-200 space-y-0.5">
        {firstBase && <div>1B: {firstBase}</div>}
        {secondBase && <div>2B: {secondBase}</div>}
        {thirdBase && <div>3B: {thirdBase}</div>}
        {!firstBase && !secondBase && !thirdBase && <div>Bases Empty</div>}
      </div>
    </div>
  );
}