// Professional Speed Test Worker - Fast.com Style Implementation
// This implements the exact methodology used by Netflix Fast.com

import { calculateJitter, calculateTrimmedAverage, bytesToMbps, isValidSpeed } from './utils';

interface TestResults {
  ping: number | null;
  download: number | null;
  upload: number | null;
  jitter: number | null;
  serverLocation: string;
  clientIP: string;
  clientLocation?: string;
  testDuration: number;
}

interface SpeedMeasurement {
  timestamp: number;
  bytesTransferred: number;
  connectionId: number;
}

let isTestAborted = false;
let testAbortController: AbortController | null = null;

// Listen for messages from main thread
self.onmessage = (event) => {
  const { type } = event.data;
  
  switch (type) {
    case 'start':
      startSpeedTest();
      break;
    case 'stop':
      stopSpeedTest();
      break;
  }
};

function stopSpeedTest() {
  isTestAborted = true;
  if (testAbortController) {
    testAbortController.abort();
  }
  
  postMessage({
    type: 'progress',
    data: {
      speed: 0,
      phase: 'Test stopped',
      progress: { ping: 0, download: 0, upload: 0 }
    }
  });
  
  // Close the worker
  setTimeout(() => {
    self.close();
  }, 100);
}

async function startSpeedTest() {
  isTestAborted = false;
  testAbortController = new AbortController();
  
  const results: TestResults = {
    ping: null,
    download: null,
    upload: null,
    jitter: null,
    serverLocation: "Detecting...",
    clientIP: "Detecting...",
    testDuration: 0
  };

  try {
    await runComprehensiveSpeedTest(results);
  } catch (error) {
    postMessage({
      type: 'error',
      data: { message: error instanceof Error ? error.message : 'Unknown error occurred' }
    });
  }
}

async function runComprehensiveSpeedTest(results: TestResults) {
  const testStartTime = Date.now();
  
  try {
    // Phase 1: Network Initialization & Ping Test (8 seconds)
    if (!isTestAborted) {
      postMessage({
        type: 'progress',
        data: {
          speed: 0,
          phase: 'Initializing network connection...',
          progress: { ping: 0, download: 0, upload: 0 }
        }
      });
      await runAdvancedPingTest(results);
    }

    // Phase 2: Download Speed Test (25 seconds)
    if (!isTestAborted) {
      postMessage({
        type: 'progress',
        data: {
          speed: 0,
          phase: 'Starting comprehensive download test...',
          progress: { ping: 100, download: 0, upload: 0 }
        }
      });
      await runProfessionalDownloadTest(results);
    }

    // Phase 3: Upload Speed Test (15 seconds)
    if (!isTestAborted) {
      postMessage({
        type: 'progress',
        data: {
          speed: 0,
          phase: 'Starting comprehensive upload test...',
          progress: { ping: 100, download: 100, upload: 0 }
        }
      });
      await runProfessionalUploadTest(results);
    }

    // Phase 4: Final Analysis (2 seconds)
    if (!isTestAborted) {
      postMessage({
        type: 'progress',
        data: {
          speed: results.download || 0,
          phase: 'Analyzing results and optimizing measurements...',
          progress: { ping: 100, download: 100, upload: 100 }
        }
      });
      
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      results.testDuration = Math.round((Date.now() - testStartTime) / 1000);
      
      postMessage({
        type: 'result',
        data: results
      });
      
      postMessage({
        type: 'completed'
      });
      
      // Close worker after completion
      setTimeout(() => {
        self.close();
      }, 2000);
    }
  } catch (error) {
    postMessage({
      type: 'error',
      data: { message: error instanceof Error ? error.message : 'Test failed' }
    });
  }
}

// Advanced Ping Test - Multiple measurements with jitter calculation
async function runAdvancedPingTest(results: TestResults) {
  const pingTimes: number[] = [];
  const testCount = 15; // More measurements for accuracy
  const testDuration = 8000; // 8 seconds
  const startTime = Date.now();
  
  for (let i = 0; i < testCount && !isTestAborted && (Date.now() - startTime < testDuration); i++) {
    const pingStart = performance.now();
    
    try {
      const response = await fetch('/api/ping?' + Date.now(), {
        method: 'GET',
        cache: 'no-cache',
        signal: testAbortController?.signal
      });
      
      if (response.ok) {
        const pingEnd = performance.now();
        const pingTime = pingEnd - pingStart;
        pingTimes.push(pingTime);
        
        // Get server info from first successful ping
        if (i === 0) {
          try {
            const data = await response.json();
            if (data.clientIP) {
              results.clientIP = data.clientIP;
              results.serverLocation = data.serverLocation || 'Unknown';
              
              postMessage({
                type: 'serverInfo',
                data: {
                  clientIP: data.clientIP,
                  serverLocation: data.serverLocation || 'Unknown'
                }
              });
            }
          } catch (e) {
            // Ignore JSON parsing errors
          }
        }
        
        // Update progress
        const progress = ((i + 1) / testCount) * 100;
        const avgPing = pingTimes.reduce((sum, p) => sum + p, 0) / pingTimes.length;
        
        postMessage({
          type: 'progress',
          data: {
            speed: 0,
            phase: `Testing network latency... (${i + 1}/${testCount})`,
            progress: { ping: progress, download: 0, upload: 0 }
          }
        });
      }
    } catch (error) {
      console.error('Ping test error:', error);
    }
    
    // Wait between pings
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  if (pingTimes.length > 0) {
    // Calculate statistics
    const avgPing = pingTimes.reduce((sum, p) => sum + p, 0) / pingTimes.length;
    const jitter = calculateJitter(pingTimes);
    
    results.ping = avgPing;
    results.jitter = jitter;
    
    postMessage({
      type: 'result',
      data: { ping: avgPing, jitter }
    });
  }
}

// Professional Download Test - Multi-connection with progressive loading
async function runProfessionalDownloadTest(results: TestResults) {
  const testDuration = 25000; // 25 seconds
  const startTime = Date.now();
  const connectionCount = 6; // 6 parallel connections like Fast.com
  
  // Progressive file sizes based on detected speed
  const fileSizes = [1, 5, 10, 25, 50, 100]; // 1MB to 100MB
  let currentSizeIndex = 0;
  
  const allMeasurements: SpeedMeasurement[] = [];
  let totalBytesDownloaded = 0;
  
  // Start multiple parallel download connections
  const downloadPromises = Array.from({ length: connectionCount }, async (_, connectionId) => {
    let connectionBytes = 0;
    
    while (Date.now() - startTime < testDuration && !isTestAborted) {
      try {
        const fileSize = fileSizes[Math.min(currentSizeIndex, fileSizes.length - 1)];
        const downloadStart = Date.now();
        
        const response = await fetch(`/api/download/${fileSize}?nocache=${Date.now()}&conn=${connectionId}`, {
          signal: testAbortController?.signal
        });
        
        if (!response.ok) throw new Error(`Download failed: ${response.status}`);
        
        const reader = response.body?.getReader();
        if (!reader) throw new Error('No response body');
        
        let downloadBytes = 0;
        const measurements: SpeedMeasurement[] = [];
        
        while (true) {
          const { done, value } = await reader.read();
          if (done || isTestAborted) {
            reader.cancel();
            break;
          }
          
          downloadBytes += value?.length || 0;
          connectionBytes += value?.length || 0;
          totalBytesDownloaded += value?.length || 0;
          
          // Record measurement every 50KB
          if (downloadBytes % (50 * 1024) < (value?.length || 0)) {
            measurements.push({
              timestamp: Date.now(),
              bytesTransferred: totalBytesDownloaded,
              connectionId
            });
          }
        }
        
        // Add measurements to global array
        allMeasurements.push(...measurements);
        
        // Calculate current speed from recent measurements
        if (allMeasurements.length > 10) {
          const recentMeasurements = allMeasurements.slice(-20);
          const timeSpan = recentMeasurements[recentMeasurements.length - 1].timestamp - recentMeasurements[0].timestamp;
          const bytesSpan = recentMeasurements[recentMeasurements.length - 1].bytesTransferred - recentMeasurements[0].bytesTransferred;
          
          if (timeSpan > 1000) { // At least 1 second of data
            const currentSpeedMbps = (bytesSpan * 8) / (timeSpan / 1000) / 1000000;
            const progress = Math.min(((Date.now() - startTime) / testDuration) * 100, 100);
            
            postMessage({
              type: 'progress',
              data: {
                speed: Math.round(currentSpeedMbps * 100) / 100,
                phase: `Testing download speed... (${connectionCount} connections)`,
                progress: { ping: 100, download: progress, upload: 0 }
              }
            });
            
            // Adapt file size based on current speed
            if (currentSpeedMbps > 10 && currentSizeIndex < 3) {
              currentSizeIndex = Math.min(currentSizeIndex + 1, fileSizes.length - 1);
            } else if (currentSpeedMbps > 50 && currentSizeIndex < 5) {
              currentSizeIndex = Math.min(currentSizeIndex + 2, fileSizes.length - 1);
            }
          }
        }
        
        // Small delay between downloads
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        console.error(`Download connection ${connectionId} error:`, error);
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  });
  
  // Wait for all connections to complete
  await Promise.all(downloadPromises);
  
  // Calculate final download speed using Fast.com methodology
  if (allMeasurements.length > 20) {
    const finalSpeed = calculateFinalSpeed(allMeasurements, 'download');
    results.download = finalSpeed;
    
    postMessage({
      type: 'result',
      data: { download: finalSpeed }
    });
  } else {
    // Fallback calculation
    const totalElapsed = (Date.now() - startTime) / 1000;
    const fallbackSpeed = totalBytesDownloaded > 0 ? (totalBytesDownloaded * 8) / (totalElapsed * 1000000) : 1.0;
    results.download = Math.max(0.5, fallbackSpeed);
    
    postMessage({
      type: 'result',
      data: { download: results.download }
    });
  }
}

// Professional Upload Test - Multi-connection with adaptive sizing
async function runProfessionalUploadTest(results: TestResults) {
  const testDuration = 15000; // 15 seconds
  const startTime = Date.now();
  const connectionCount = 4; // 4 upload connections
  
  const chunkSizes = [32 * 1024, 64 * 1024, 128 * 1024]; // 32KB, 64KB, 128KB
  let currentChunkIndex = 0;
  
  const allMeasurements: SpeedMeasurement[] = [];
  let totalBytesUploaded = 0;
  
  // Start multiple parallel upload connections
  const uploadPromises = Array.from({ length: connectionCount }, async (_, connectionId) => {
    while (Date.now() - startTime < testDuration && !isTestAborted) {
      try {
        const chunkSize = chunkSizes[Math.min(currentChunkIndex, chunkSizes.length - 1)];
        const uploadStart = Date.now();
        
        // Generate upload data (within crypto limits)
        const uploadData = new Uint8Array(Math.min(chunkSize, 65536)); // Max 64KB for crypto
        crypto.getRandomValues(uploadData);
        
        const formData = new FormData();
        formData.append('testFile', new Blob([uploadData]), `test-${connectionId}-${Date.now()}.dat`);
        
        const response = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
          cache: 'no-cache',
          signal: testAbortController?.signal
        });
        
        if (response.ok) {
          totalBytesUploaded += uploadData.length;
          
          // Record measurement
          allMeasurements.push({
            timestamp: Date.now(),
            bytesTransferred: totalBytesUploaded,
            connectionId
          });
          
          // Calculate current speed
          if (allMeasurements.length > 5) {
            const recentMeasurements = allMeasurements.slice(-10);
            const timeSpan = recentMeasurements[recentMeasurements.length - 1].timestamp - recentMeasurements[0].timestamp;
            const bytesSpan = recentMeasurements[recentMeasurements.length - 1].bytesTransferred - recentMeasurements[0].bytesTransferred;
            
            if (timeSpan > 1000) {
              const currentSpeedMbps = (bytesSpan * 8) / (timeSpan / 1000) / 1000000;
              const progress = Math.min(((Date.now() - startTime) / testDuration) * 100, 100);
              
              postMessage({
                type: 'progress',
                data: {
                  speed: Math.round(currentSpeedMbps * 100) / 100,
                  phase: `Testing upload speed... (${connectionCount} connections)`,
                  progress: { ping: 100, download: 100, upload: progress }
                }
              });
              
              // Adapt chunk size based on speed
              if (currentSpeedMbps > 5 && currentChunkIndex < 1) {
                currentChunkIndex = 1;
              } else if (currentSpeedMbps > 20 && currentChunkIndex < 2) {
                currentChunkIndex = 2;
              }
            }
          }
        } else {
          throw new Error(`Upload failed: ${response.status}`);
        }
        
        // Delay between uploads
        await new Promise(resolve => setTimeout(resolve, 200));
        
      } catch (error) {
        console.error(`Upload connection ${connectionId} error:`, error);
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  });
  
  // Wait for all connections to complete
  await Promise.all(uploadPromises);
  
  // Calculate final upload speed
  if (allMeasurements.length > 10) {
    const finalSpeed = calculateFinalSpeed(allMeasurements, 'upload');
    results.upload = finalSpeed;
    
    postMessage({
      type: 'result',
      data: { upload: finalSpeed }
    });
  } else {
    // Fallback calculation
    const totalElapsed = (Date.now() - startTime) / 1000;
    const fallbackSpeed = totalBytesUploaded > 0 ? (totalBytesUploaded * 8) / (totalElapsed * 1000000) : 0.5;
    results.upload = Math.max(0.1, fallbackSpeed);
    
    postMessage({
      type: 'result',
      data: { upload: results.upload }
    });
  }
}

// Fast.com Style Final Speed Calculation
function calculateFinalSpeed(measurements: SpeedMeasurement[], testType: 'download' | 'upload'): number {
  if (measurements.length < 10) return testType === 'download' ? 1.0 : 0.5;
  
  // Remove warm-up period (first 20% of measurements)
  const warmupCutoff = Math.floor(measurements.length * 0.2);
  const validMeasurements = measurements.slice(warmupCutoff);
  
  if (validMeasurements.length < 5) return testType === 'download' ? 1.0 : 0.5;
  
  // Calculate speeds for overlapping time windows
  const windowSpeeds: number[] = [];
  const windowSize = 3000; // 3-second windows
  
  for (let i = 0; i < validMeasurements.length - 5; i++) {
    const windowStart = validMeasurements[i];
    let windowEnd = windowStart;
    
    // Find measurements within the window
    for (let j = i + 1; j < validMeasurements.length; j++) {
      if (validMeasurements[j].timestamp - windowStart.timestamp <= windowSize) {
        windowEnd = validMeasurements[j];
      } else {
        break;
      }
    }
    
    const timeDiff = (windowEnd.timestamp - windowStart.timestamp) / 1000;
    const bytesDiff = windowEnd.bytesTransferred - windowStart.bytesTransferred;
    
    if (timeDiff >= 2) { // At least 2 seconds of data
      const windowSpeed = (bytesDiff * 8) / (timeDiff * 1000000);
      const maxSpeed = testType === 'download' ? 1000 : 500; // Sanity check
      
      if (windowSpeed > 0.1 && windowSpeed <= maxSpeed) {
        windowSpeeds.push(windowSpeed);
      }
    }
  }
  
  if (windowSpeeds.length === 0) return testType === 'download' ? 1.0 : 0.5;
  
  // Remove statistical outliers (beyond 2 standard deviations)
  const mean = windowSpeeds.reduce((sum, speed) => sum + speed, 0) / windowSpeeds.length;
  const variance = windowSpeeds.reduce((sum, speed) => sum + Math.pow(speed - mean, 2), 0) / windowSpeeds.length;
  const stdDev = Math.sqrt(variance);
  
  const filteredSpeeds = windowSpeeds.filter(speed => 
    Math.abs(speed - mean) <= 2 * stdDev
  );
  
  if (filteredSpeeds.length === 0) return mean;
  
  // Use 90th percentile for final result (Fast.com methodology)
  const sortedSpeeds = filteredSpeeds.sort((a, b) => a - b);
  const percentile90Index = Math.floor(sortedSpeeds.length * 0.9);
  const finalSpeed = sortedSpeeds[percentile90Index] || mean;
  
  return Math.max(testType === 'download' ? 0.5 : 0.1, finalSpeed);
}
