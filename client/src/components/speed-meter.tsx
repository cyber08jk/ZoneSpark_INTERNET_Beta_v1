interface SpeedMeterProps {
  speed: number;
  phase: string;
  progress: { ping: number; download: number; upload: number };
  isRunning: boolean;
  results: {
    download: number | null;
    upload: number | null;
    ping: number | null;
  };
}

export default function SpeedMeter({ speed, phase, progress, isRunning, results }: SpeedMeterProps) {
  // Determine what speed to display
  const getDisplaySpeed = () => {
    if (isRunning) {
      // During testing, show real-time speed
      return Math.round(speed);
    } else if (phase === "Test completed" && results.download) {
      // After completion, show final download speed
      return Math.round(results.download);
    } else if (results.download) {
      // If we have results but test isn't running, show download speed
      return Math.round(results.download);
    }
    // Default to current speed
    return Math.round(speed);
  };

  // Calculate overall progress for the circular indicator
  const getOverallProgress = () => {
    if (typeof progress === 'number') return progress;
    const totalProgress = (progress.ping + progress.download + progress.upload) / 3;
    return totalProgress;
  };

  const displaySpeed = getDisplaySpeed();
  const overallProgress = getOverallProgress();

  return (
    <div 
      className="speed-meter w-64 h-64 md:w-80 md:h-80 mx-auto glow-effect relative" 
      style={{ '--progress': `${overallProgress}%` } as React.CSSProperties}
      data-testid="speed-meter"
    >
      {/* Circular progress background */}
      <svg className="absolute inset-0 w-full h-full transform -rotate-90" viewBox="0 0 100 100">
        {/* Background circle */}
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          className="text-muted-foreground/20"
        />
        
        {/* Animated loading circle (always spinning during test) */}
        {isRunning && (
          <circle
            cx="50"
            cy="50"
            r="45"
            fill="none"
            stroke="currentColor"
            strokeWidth="3"
            strokeDasharray="20 10"
            className="text-secondary animate-spin origin-center"
            style={{ 
              animation: 'spin 2s linear infinite',
              transformOrigin: '50% 50%'
            }}
          />
        )}
        
        {/* Progress circle */}
        <circle
          cx="50"
          cy="50"
          r="45"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeDasharray={`${2 * Math.PI * 45}`}
          strokeDashoffset={`${2 * Math.PI * 45 * (1 - overallProgress / 100)}`}
          className="text-primary transition-all duration-500 ease-out"
          strokeLinecap="round"
        />
      </svg>
      
      {/* Speed display */}
      <div className="absolute inset-0 flex flex-col items-center justify-center z-10">
        <div className={`text-5xl md:text-7xl font-black text-primary mb-2 transition-all duration-300 ${isRunning ? 'pulse-animation' : ''}`} data-testid="text-current-speed">
          {displaySpeed}
        </div>
        <div className="text-lg md:text-xl text-muted-foreground font-medium">
          Mbps
        </div>
        <div className="text-sm text-muted-foreground mt-2 text-center px-4" data-testid="text-test-phase">
          {phase}
        </div>
        
        {/* Show additional info when test is complete */}
        {!isRunning && results.download && (
          <div className="text-xs text-muted-foreground mt-2 text-center">
            {results.ping && `${Math.round(results.ping)}ms ping`}
            {results.upload && ` • ${Math.round(results.upload)} Mbps up`}
          </div>
        )}
      </div>
    </div>
  );
}
