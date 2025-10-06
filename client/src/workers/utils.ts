// Shared utilities for speed test workers

/**
 * Calculate jitter (variation in ping times) from an array of ping measurements
 * @param pingTimes Array of ping times in milliseconds
 * @returns Average jitter in milliseconds
 */
export function calculateJitter(pingTimes: number[]): number {
  if (pingTimes.length < 2) return 0;
  
  const differences: number[] = [];
  for (let i = 1; i < pingTimes.length; i++) {
    differences.push(Math.abs(pingTimes[i] - pingTimes[i - 1]));
  }
  
  return differences.reduce((sum, diff) => sum + diff, 0) / differences.length;
}

/**
 * Calculate statistics from an array of speed samples
 * @param samples Array of speed measurements
 * @param trimPercent Percentage to trim from each end (default 10%)
 * @returns Trimmed average speed
 */
export function calculateTrimmedAverage(samples: number[], trimPercent: number = 0.1): number {
  if (samples.length === 0) return 0;
  
  const sortedSamples = [...samples].sort((a, b) => a - b);
  const trimStart = Math.floor(sortedSamples.length * trimPercent);
  const trimEnd = Math.floor(sortedSamples.length * (1 - trimPercent));
  const trimmedSamples = sortedSamples.slice(trimStart, trimEnd);
  
  if (trimmedSamples.length === 0) return samples[0];
  
  return trimmedSamples.reduce((sum, s) => sum + s, 0) / trimmedSamples.length;
}

/**
 * Convert bytes per second to Mbps
 * @param bytesPerSecond Speed in bytes per second
 * @returns Speed in Mbps
 */
export function bytesToMbps(bytesPerSecond: number): number {
  return (bytesPerSecond * 8) / 1000000;
}

/**
 * Validate speed measurement to ensure it's within reasonable bounds
 * @param speed Speed in Mbps
 * @param min Minimum acceptable speed
 * @param max Maximum acceptable speed
 * @returns True if speed is valid
 */
export function isValidSpeed(speed: number, min: number = 0.01, max: number = 10000): boolean {
  return speed >= min && speed <= max && !isNaN(speed) && isFinite(speed);
}
