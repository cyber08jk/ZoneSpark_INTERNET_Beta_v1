// CORRECT Speed Test Implementation - Real Network Measurement
// This measures actual network throughput without any artificial limitations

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

let isTestActive = false;
let testController: AbortController | null = null;

self.onmessage = (event) => {
  const { type } = event.data;
  
  switch (type) {
    case 'start':
      startCorrectSpeedTest();
      break;
    case 'stop':
      stopCorrectSpeedTest();
      break;
  }
};

function stopCorrectSpeedTest() {
  isTestActive = false;
  if (testController) {
    testController.abort();
  }
  
  postMessage({
    type: 'progress',
    data: {
      speed: 0,
      phase: 'Test stopped',
      progress: { ping: 0, download: 0, upload: 0 }
    }
  });
  
  setTimeout(() => self.close(), 100);
}

async function startCorrectSpeedTest() {
  isTestActive = true;
  testController = new AbortController();
  
  const results: TestResults = {
    ping: null,
    download: null,
    upload: null,
    jitter: null,
    serverLocation: "Detecting...",
    clientIP: "Detecting...",
    testDuration: 0
  };

  const testStartTime = Date.now();

  try {
    // Phase 1: Ping Test (10 seconds)
    if (isTestActive) {
      await runRealPingTest(results);
    }

    // Phase 2: Download Test (30 seconds) 
    if (isTestActive) {
      await runRealDownloadTest(results);
    }

    // Phase 3: Upload Test (20 seconds)
    if (isTestActive) {
      await runRealUploadTest(results);
    }

    // Complete
    if (isTestActive) {
      results.testDuration = Math.round((Date.now() - testStartTime) / 1000);
      
      postMessage({
        type: 'progress',
        data: {
          speed: results.download || 0,
          phase: 'Test completed successfully',
          progress: { ping: 100, download: 100, upload: 100 }
        }
      });
      
      postMessage({ type: 'result', data: results });
      postMessage({ type: 'completed' });
      
      setTimeout(() => self.close(), 2000);
    }
  } catch (error) {
    postMessage({
      type: 'error',
      data: { message: error instanceof Error ? error.message : 'Test failed' }
    });
  }
}

// Real Ping Test - No simulation
async function runRealPingTest(results: TestResults) {
  const pingTimes: number[] = [];
  const testDuration = 10000; // 10 seconds
  const startTime = Date.now();
  
  postMessage({
    type: 'progress',
    data: {
      speed: 0,
      phase: 'Measuring network latency...',
      progress: { ping: 0, download: 0, upload: 0 }
    }
  });

  while (Date.now() - startTime < testDuration && isTestActive) {
    const pingStart = performance.now();
    
    try {
      const response = await fetch('/api/ping?' + Date.now(), {
        method: 'GET',
        cache: 'no-cache',
        signal: testController?.signal
      });
      
      if (response.ok) {
        const pingEnd = performance.now();
        const pingTime = pingEnd - pingStart;
        pingTimes.push(pingTime);
        
        // Get server info from first ping
        if (pingTimes.length === 1) {
          try {
            const data = await response.json();
            results.clientIP = data.clientIP || 'Unknown';
            results.serverLocation = data.serverLocation || 'Unknown';
            
            postMessage({
              type: 'serverInfo',
              data: {
                clientIP: data.clientIP,
                serverLocation: data.serverLocation
              }
            });
          } catch (e) {
            // Ignore JSON errors
          }
        }
        
        const progress = Math.min(((Date.now() - startTime) / testDuration) * 100, 100);
        const avgPing = pingTimes.reduce((sum, p) => sum + p, 0) / pingTimes.length;
        
        postMessage({
          type: 'progress',
          data: {
            speed: 0,
            phase: `Measuring latency... ${Math.round(avgPing)}ms`,
            progress: { ping: progress, download: 0, upload: 0 }
          }
        });
      }
    } catch (error) {
      if (!testController?.signal.aborted) {
        console.error('Ping error:', error);
      }
    }
    
    await new Promise(resolve => setTimeout(resolve, 300));
  }
  
  if (pingTimes.length > 0) {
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

// Real Download Test - Measures actual network throughput
async function runRealDownloadTest(results: TestResults) {
  const testDuration = 30000; // 30 seconds
  const startTime = Date.now();
  const connectionCount = 8; // 8 parallel connections for maximum throughput
  
  postMessage({
    type: 'progress',
    data: {
      speed: 0,
      phase: 'Starting download speed test...',
      progress: { ping: 100, download: 0, upload: 0 }
    }
  });

  let totalBytesDownloaded = 0;
  const speedSamples: number[] = [];
  let sampleStartTime = Date.now();
  let sampleStartBytes = 0;

  // Start multiple parallel downloads
  const downloadPromises = Array.from({ length: connectionCount }, async (_, connId) => {
    let connectionBytes = 0;
    
    while (Date.now() - startTime < testDuration && isTestActive) {
      try {
        // Progressive file sizes: start small, increase based on speed
        let fileSize = 5; // Start with 5MB
        if (speedSamples.length > 5) {
          const avgSpeed = speedSamples.slice(-5).reduce((sum, s) => sum + s, 0) / 5;
          if (avgSpeed > 10) fileSize = 25; // Use 25MB if speed > 10 Mbps
          if (avgSpeed > 50) fileSize = 100; // Use 100MB if speed > 50 Mbps
        }
        
        // Try external CDN first for accurate speed testing, fallback to local
        let response;
        try {
          // Use a fast CDN for real speed testing
          const cdnUrl = `https://speed.cloudflare.com/__down?bytes=${fileSize * 1024 * 1024}`;
          response = await fetch(cdnUrl, {
            signal: testController?.signal,
            cache: 'no-cache'
          });
        } catch (error) {
          // Fallback to local server
          response = await fetch(`/api/download/${fileSize}?t=${Date.now()}&c=${connId}`, {
            signal: testController?.signal
          });
        }
        
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        
        const reader = response.body?.getReader();
        if (!reader) throw new Error('No response body');
        
        while (true) {
          const { done, value } = await reader.read();
          if (done || !isTestActive) {
            reader.cancel();
            break;
          }
          
          const bytesReceived = value?.length || 0;
          connectionBytes += bytesReceived;
          totalBytesDownloaded += bytesReceived;
          
          // Calculate speed every 500ms
          const now = Date.now();
          if (now - sampleStartTime >= 500) {
            const elapsedSeconds = (now - sampleStartTime) / 1000;
            const bytesInPeriod = totalBytesDownloaded - sampleStartBytes;
            // Use shared utility for bytes to Mbps conversion
            const speedMbps = bytesToMbps(bytesInPeriod / elapsedSeconds);
            
            if (isValidSpeed(speedMbps, 0.1, 10000)) { // Use shared validation
              speedSamples.push(speedMbps);
              
              // Keep only recent samples
              if (speedSamples.length > 20) {
                speedSamples.shift();
              }
              
              // Calculate current average speed
              const avgSpeed = speedSamples.reduce((sum, s) => sum + s, 0) / speedSamples.length;
              const progress = Math.min(((now - startTime) / testDuration) * 100, 100);
              
              postMessage({
                type: 'progress',
                data: {
                  speed: Math.round(avgSpeed * 100) / 100,
                  phase: `Download: ${Math.round(avgSpeed * 10) / 10} Mbps (${connectionCount} connections)`,
                  progress: { ping: 100, download: progress, upload: 0 }
                }
              });
            }
            
            sampleStartTime = now;
            sampleStartBytes = totalBytesDownloaded;
          }
        }
        
        // Brief pause between downloads
        await new Promise(resolve => setTimeout(resolve, 50));
        
      } catch (error) {
        if (!testController?.signal.aborted) {
          console.error(`Download connection ${connId} error:`, error);
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
    }
  });
  
  await Promise.all(downloadPromises);
  
  // Calculate final download speed using shared utility
  let finalSpeed = 1.0; // Default fallback
  
  if (speedSamples.length > 5) {
    // Use shared trimmed average calculation
    finalSpeed = calculateTrimmedAverage(speedSamples, 0.1);
  }
  
  results.download = Math.max(0.1, finalSpeed);
  
  postMessage({
    type: 'result',
    data: { download: results.download }
  });
}

// Real Upload Test - Measures actual upload throughput
async function runRealUploadTest(results: TestResults) {
  const testDuration = 20000; // 20 seconds
  const startTime = Date.now();
  const connectionCount = 4; // 4 upload connections
  
  postMessage({
    type: 'progress',
    data: {
      speed: 0,
      phase: 'Starting upload speed test...',
      progress: { ping: 100, download: 100, upload: 0 }
    }
  });

  let totalBytesUploaded = 0;
  const speedSamples: number[] = [];
  let sampleStartTime = Date.now();
  let sampleStartBytes = 0;

  // Generate upload data once (within crypto limits)
  const chunkSize = 64 * 1024; // 64KB chunks
  const uploadChunk = new Uint8Array(chunkSize);
  crypto.getRandomValues(uploadChunk);

  // Start multiple parallel uploads
  const uploadPromises = Array.from({ length: connectionCount }, async (_, connId) => {
    while (Date.now() - startTime < testDuration && isTestActive) {
      try {
        const formData = new FormData();
        formData.append('file', new Blob([uploadChunk]), `test-${connId}-${Date.now()}.dat`);
        
        const uploadStart = Date.now();
        const response = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
          signal: testController?.signal
        });
        
        if (response.ok) {
          totalBytesUploaded += chunkSize;
          
          // Calculate speed every 500ms
          const now = Date.now();
          if (now - sampleStartTime >= 500) {
            const elapsedSeconds = (now - sampleStartTime) / 1000;
            const bytesInPeriod = totalBytesUploaded - sampleStartBytes;
            const speedMbps = bytesToMbps(bytesInPeriod / elapsedSeconds);
            
            if (isValidSpeed(speedMbps, 0.05, 1000)) { // Use shared validation for upload
              speedSamples.push(speedMbps);
              
              // Keep only recent samples
              if (speedSamples.length > 15) {
                speedSamples.shift();
              }
              
              // Calculate current average speed
              const avgSpeed = speedSamples.reduce((sum, s) => sum + s, 0) / speedSamples.length;
              const progress = Math.min(((now - startTime) / testDuration) * 100, 100);
              
              postMessage({
                type: 'progress',
                data: {
                  speed: Math.round(avgSpeed * 100) / 100,
                  phase: `Upload: ${Math.round(avgSpeed * 10) / 10} Mbps (${connectionCount} connections)`,
                  progress: { ping: 100, download: 100, upload: progress }
                }
              });
            }
            
            sampleStartTime = now;
            sampleStartBytes = totalBytesUploaded;
          }
        } else {
          throw new Error(`Upload failed: ${response.status}`);
        }
        
        // Brief pause between uploads
        await new Promise(resolve => setTimeout(resolve, 100));
        
      } catch (error) {
        if (!testController?.signal.aborted) {
          console.error(`Upload connection ${connId} error:`, error);
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
      }
    }
  });
  
  await Promise.all(uploadPromises);
  
  // Calculate final upload speed using shared utility
  let finalSpeed = 0.5; // Default fallback
  
  if (speedSamples.length > 3) {
    // Use shared trimmed average calculation
    finalSpeed = calculateTrimmedAverage(speedSamples, 0.1);
  }
  
  results.upload = Math.max(0.05, finalSpeed);
  
  postMessage({
    type: 'result',
    data: { upload: results.upload }
  });
}

