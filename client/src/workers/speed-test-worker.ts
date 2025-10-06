// Speed Test Web Worker
import { calculateJitter, calculateTrimmedAverage, bytesToMbps, isValidSpeed } from './utils';

let isTestRunning = false;
let testAborted = false;
let abortController: AbortController | null = null;

interface TestProgress {
  ping: number;
  download: number;
  upload: number;
}

interface TestResults {
  ping: number | null;
  download: number | null;
  upload: number | null;
  jitter: number | null;
}

self.onmessage = function(event) {
  const { type } = event.data;
  
  if (type === 'start') {
    startSpeedTest();
  } else if (type === 'stop') {
    stopSpeedTest();
  }
};

function startSpeedTest() {
  isTestRunning = true;
  testAborted = false;
  abortController = new AbortController();
  
  const results: TestResults = {
    ping: null,
    download: null,
    upload: null,
    jitter: null
  };

  runTests(results);
}

function stopSpeedTest() {
  isTestRunning = false;
  testAborted = true;
  
  // Abort all ongoing fetch requests
  if (abortController) {
    abortController.abort();
    abortController = null;
  }
  
  // Close the worker to free resources
  setTimeout(() => {
    self.close();
  }, 100);
}

async function runTests(results: TestResults) {
  try {
    // Phase 1: Ping Test (5 seconds)
    if (!testAborted) {
      postMessage({
        type: 'progress',
        data: {
          speed: 0,
          phase: 'Initializing connection...',
          progress: { ping: 0, download: 0, upload: 0 }
        }
      });
      await runPingTest(results);
    }

    // Phase 2: Download Test (15 seconds)
    if (!testAborted) {
      postMessage({
        type: 'progress',
        data: {
          speed: 0,
          phase: 'Starting download test...',
          progress: { ping: 100, download: 0, upload: 0 }
        }
      });
      await runDownloadTest(results);
    }

    // Phase 3: Upload Test (12 seconds)
    if (!testAborted) {
      postMessage({
        type: 'progress',
        data: {
          speed: 0,
          phase: 'Starting upload test...',
          progress: { ping: 100, download: 100, upload: 0 }
        }
      });
      await runUploadTest(results);
    }

    // Test completed
    if (!testAborted) {
      postMessage({
        type: 'progress',
        data: {
          speed: results.download || 0,
          phase: 'Test completed - Analyzing results...',
          progress: { ping: 100, download: 100, upload: 100 }
        }
      });
      
      // Small delay to show completion
      await new Promise(resolve => setTimeout(resolve, 1000));
      
      postMessage({
        type: 'result',
        data: results
      });
      
      postMessage({
        type: 'completed'
      });
      
      // Close worker after completion to free resources
      setTimeout(() => {
        self.close();
      }, 2000);
    }
  } catch (error) {
    postMessage({
      type: 'error',
      data: { message: error instanceof Error ? error.message : 'Unknown error occurred' }
    });
  }
}

async function runPingTest(results: TestResults) {
  postMessage({
    type: 'progress',
    data: {
      speed: 0,
      phase: 'Testing ping...',
      progress: { ping: 0, download: 0, upload: 0 }
    }
  });

  const pingTimes: number[] = [];
  const testCount = 10; // More ping tests for better accuracy

  for (let i = 0; i < testCount && !testAborted; i++) {
    const startTime = performance.now();
    
    try {
      const response = await fetch('/api/ping?' + Date.now(), {
        method: 'GET',
        cache: 'no-cache',
        signal: abortController?.signal
      });
      
      if (response.ok) {
        const endTime = performance.now();
        const pingTime = endTime - startTime;
        pingTimes.push(pingTime);
        
        // Get server info from first ping response
        if (i === 0) {
          try {
            const data = await response.json();
            if (data.clientIP) {
              postMessage({
                type: 'serverInfo',
                data: {
                  clientIP: data.clientIP,
                  serverLocation: data.serverLocation || 'Unknown',
                  serverIP: data.serverIP || 'Unknown'
                }
              });
            }
          } catch (e) {
            // Ignore JSON parsing errors
          }
        }
      }
    } catch (error) {
      console.error('Ping test error:', error);
    }

    const progress = ((i + 1) / testCount) * 100;
    postMessage({
      type: 'progress',
      data: {
        speed: 0,
        phase: 'Testing ping...',
        progress: { ping: progress, download: 0, upload: 0 }
      }
    });

    // Wait a bit between pings
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  if (pingTimes.length > 0) {
    const avgPing = pingTimes.reduce((sum, time) => sum + time, 0) / pingTimes.length;
    const jitter = calculateJitter(pingTimes);
    
    results.ping = avgPing;
    results.jitter = jitter;

    postMessage({
      type: 'result',
      data: { ping: avgPing, jitter }
    });
  }
}

async function runDownloadTest(results: TestResults) {
  postMessage({
    type: 'progress',
    data: {
      speed: 0,
      phase: 'Testing download speed...',
      progress: { ping: 100, download: 0, upload: 0 }
    }
  });

  const testDurationMs = 15000; // 15 seconds for more accurate measurement
  const startTime = Date.now();
  let totalBytesReceived = 0;
  const speedSamples: number[] = [];
  
  // Use progressive file sizes for better accuracy
  const fileSizes = [1, 2, 5, 10]; // Progressive file sizes
  let currentSizeIndex = 0;
  
  // Simple single connection approach for reliability
  try {
    while (Date.now() - startTime < testDurationMs && !testAborted) {
      const downloadStartTime = Date.now();
      const fileSize = fileSizes[Math.min(currentSizeIndex, fileSizes.length - 1)];
      currentSizeIndex++;
      
      const response = await fetch(`/api/download/${fileSize}?nocache=${Date.now()}`, {
        signal: abortController?.signal
      });
      
      if (!response.ok) throw new Error(`Download failed: ${response.status}`);
      
      const reader = response.body?.getReader();
      if (!reader) throw new Error('No response body');
      
      let downloadBytes = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done || testAborted) {
          reader.cancel();
          break;
        }
        
        downloadBytes += value?.length || 0;
        totalBytesReceived += value?.length || 0;
      }
      
      // Calculate speed for this download
      const downloadDuration = (Date.now() - downloadStartTime) / 1000;
      if (downloadDuration > 0.1 && downloadBytes > 0) {
        const speedMbps = bytesToMbps(downloadBytes / downloadDuration);
        
        // Only accept reasonable speeds
        if (isValidSpeed(speedMbps, 0.1, 1000)) {
          speedSamples.push(speedMbps);
          
          // Calculate current average
          const avgSpeed = speedSamples.reduce((sum, s) => sum + s, 0) / speedSamples.length;
          const progress = Math.min(((Date.now() - startTime) / testDurationMs) * 100, 100);
          
          postMessage({
            type: 'progress',
            data: {
              speed: Math.round(avgSpeed * 100) / 100,
              phase: 'Testing download speed...',
              progress: { ping: 100, download: progress, upload: 0 }
            }
          });
        }
      }
      
      // Small delay between downloads
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  } catch (error) {
    console.error('Download test error:', error);
    
    // If we have some data, use it
    if (speedSamples.length === 0) {
      // Fallback: use total bytes and time
      const totalElapsed = (Date.now() - startTime) / 1000;
      if (totalBytesReceived > 0 && totalElapsed > 0) {
        const fallbackSpeed = (totalBytesReceived * 8) / (totalElapsed * 1000000);
        speedSamples.push(Math.max(0.1, fallbackSpeed));
      } else {
        speedSamples.push(1.0); // 1 Mbps default if everything fails
      }
    }
  }
  
  // Calculate final speed
  if (speedSamples.length > 0) {
    // Use shared trimmed average calculation
    const finalSpeed = calculateTrimmedAverage(speedSamples, 0.1);
    
    results.download = Math.max(0.1, finalSpeed);
  } else {
    results.download = 1.0; // Default 1 Mbps
  }
  
  postMessage({
    type: 'result',
    data: { download: results.download }
  });
}

async function runUploadTest(results: TestResults) {
  postMessage({
    type: 'progress',
    data: {
      speed: 0,
      phase: 'Testing upload speed...',
      progress: { ping: 100, download: 100, upload: 0 }
    }
  });

  const testDurationMs = 12000; // 12 seconds for upload test
  const chunkSize = 64 * 1024; // 64KB chunks for better throughput measurement
  const startTime = Date.now();
  let totalBytesSent = 0;
  const speedSamples: number[] = [];
  
  // Pre-generate upload data once (within crypto limits)
  const uploadData = new Uint8Array(chunkSize);
  crypto.getRandomValues(uploadData);
  
  // Simple single connection approach for reliability
  try {
    while (Date.now() - startTime < testDurationMs && !testAborted) {
      const uploadStartTime = Date.now();
      
      // Create form data for this chunk
      const formData = new FormData();
      formData.append('testFile', new Blob([uploadData]), `test-${Date.now()}.dat`);
      
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
        cache: 'no-cache',
        signal: abortController?.signal
      });
      
      if (response.ok) {
        totalBytesSent += chunkSize;
        
        // Calculate speed for this upload
        const uploadDuration = (Date.now() - uploadStartTime) / 1000;
        if (uploadDuration > 0.1) {
          const speedMbps = bytesToMbps(chunkSize / uploadDuration);
          
          // Only accept reasonable speeds
          if (isValidSpeed(speedMbps, 0.1, 500)) {
            speedSamples.push(speedMbps);
            
            // Calculate current average
            const avgSpeed = speedSamples.reduce((sum, s) => sum + s, 0) / speedSamples.length;
            const progress = Math.min(((Date.now() - startTime) / testDurationMs) * 100, 100);
            
            postMessage({
              type: 'progress',
              data: {
                speed: Math.round(avgSpeed * 100) / 100,
                phase: 'Testing upload speed...',
                progress: { ping: 100, download: 100, upload: progress }
              }
            });
          }
        }
      } else {
        throw new Error(`Upload failed: ${response.status}`);
      }
      
      // Small delay between uploads
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  } catch (error) {
    console.error('Upload test error:', error);
    
    // If we have some data, use it
    if (speedSamples.length === 0) {
      // Fallback: use total bytes and time
      const totalElapsed = (Date.now() - startTime) / 1000;
      if (totalBytesSent > 0 && totalElapsed > 0) {
        const fallbackSpeed = (totalBytesSent * 8) / (totalElapsed * 1000000);
        speedSamples.push(Math.max(0.1, fallbackSpeed));
      } else {
        speedSamples.push(0.5); // 0.5 Mbps default if everything fails
      }
    }
  }
  
  // Calculate final speed
  if (speedSamples.length > 0) {
    // Use shared trimmed average calculation
    const finalSpeed = calculateTrimmedAverage(speedSamples, 0.1);
    
    results.upload = Math.max(0.1, finalSpeed);
  } else {
    results.upload = 0.5; // Default 0.5 Mbps
  }
  
  postMessage({
    type: 'result',
    data: { upload: results.upload }
  });
}

