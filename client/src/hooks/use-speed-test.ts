import { useState, useRef, useCallback, useEffect } from "react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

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

interface TestProgress {
  ping: number;
  download: number;
  upload: number;
}

export function useSpeedTest() {
  const [isTestRunning, setIsTestRunning] = useState(false);
  const [currentSpeed, setCurrentSpeed] = useState(0);
  const [testPhase, setTestPhase] = useState("Click Start Test to begin");
  const [progress, setProgress] = useState<TestProgress>({ ping: 0, download: 0, upload: 0 });
  const [results, setResults] = useState<TestResults>({
    ping: null,
    download: null,
    upload: null,
    jitter: null,
    serverLocation: "New York, NY",
    clientIP: "Detecting...",
    testDuration: 0
  });

  const workerRef = useRef<Worker | null>(null);
  const testStartTime = useRef<number>(0);
  const { toast } = useToast();

  const startTest = useCallback(() => {
    if (isTestRunning) return;

    setIsTestRunning(true);
    setCurrentSpeed(0);
    setTestPhase("Initializing test...");
    setProgress({ ping: 0, download: 0, upload: 0 });
    setResults(prev => ({
      ...prev,
      ping: null,
      download: null,
      upload: null,
      jitter: null,
      testDuration: 0
    }));
    
    testStartTime.current = Date.now();

    // Create and start CORRECT Web Worker for speed test
    if (window.Worker) {
      workerRef.current = new Worker(new URL('../workers/correct-speed-test.ts', import.meta.url), {
        type: 'module'
      });
      workerRef.current.onmessage = (event) => {
        const { type, data } = event.data;

        switch (type) {
          case 'progress':
            setCurrentSpeed(data.speed || 0);
            setTestPhase(data.phase || "Testing...");
            setProgress(data.progress || { ping: 0, download: 0, upload: 0 });
            break;
          
          case 'serverInfo':
            setResults(prev => ({
              ...prev,
              clientIP: data.clientIP || prev.clientIP,
              serverLocation: data.serverLocation || prev.serverLocation
            }));
            break;
          
          case 'result':
            setResults(prev => ({
              ...prev,
              ping: data.ping || prev.ping,
              download: data.download || prev.download,
              upload: data.upload || prev.upload,
              jitter: data.jitter || prev.jitter,
              testDuration: Math.round((Date.now() - testStartTime.current) / 1000)
            }));
            break;
          
          case 'completed':
            setIsTestRunning(false);
            setTestPhase("Test completed");
            // Don't reset currentSpeed to 0, keep the last measured speed
            toast({
              title: "Speed test completed",
              description: "Your internet speed test has finished successfully.",
            });
            break;
          
          case 'error':
            setIsTestRunning(false);
            setTestPhase("Test failed");
            setCurrentSpeed(0);
            toast({
              title: "Test failed",
              description: data.message || "An error occurred during the speed test.",
              variant: "destructive",
            });
            break;
        }
      };

      workerRef.current.postMessage({ type: 'start' });
    } else {
      toast({
        title: "Browser not supported",
        description: "Your browser doesn't support Web Workers required for the speed test.",
        variant: "destructive",
      });
      setIsTestRunning(false);
    }
  }, [isTestRunning, toast]);

  const stopTest = useCallback(() => {
    if (workerRef.current) {
      workerRef.current.postMessage({ type: 'stop' });
      workerRef.current.terminate();
      workerRef.current = null;
    }
    
    setIsTestRunning(false);
    setTestPhase("Test stopped");
    // Keep the current speed and progress when manually stopped
  }, []);

  const shareResults = useCallback(async () => {
    if (!results.download && !results.upload && !results.ping) {
      toast({
        title: "No results to share",
        description: "Please run a speed test first.",
        variant: "destructive",
      });
      return;
    }

    const shareText = `My internet speed test results:
Download: ${results.download ? Math.round(results.download) + ' Mbps' : 'N/A'}
Upload: ${results.upload ? Math.round(results.upload) + ' Mbps' : 'N/A'}
Ping: ${results.ping ? Math.round(results.ping) + ' ms' : 'N/A'}

Tested with SpeedTest Pro`;

    if (navigator.share) {
      try {
        await navigator.share({
          title: 'SpeedTest Pro Results',
          text: shareText,
          url: window.location.href,
        });
      } catch (error) {
        console.error('Error sharing:', error);
        await navigator.clipboard.writeText(shareText);
        toast({
          title: "Results copied",
          description: "Speed test results copied to clipboard.",
        });
      }
    } else {
      await navigator.clipboard.writeText(shareText);
      toast({
        title: "Results copied",
        description: "Speed test results copied to clipboard.",
      });
    }
  }, [results, toast]);

  const saveResults = useCallback(async () => {
    if (!results.download && !results.upload && !results.ping) {
      toast({
        title: "No results to save",
        description: "Please run a speed test first.",
        variant: "destructive",
      });
      return;
    }

    try {
      await apiRequest('POST', '/api/results', {
        downloadSpeed: results.download || 0,
        uploadSpeed: results.upload || 0,
        ping: results.ping || 0,
        jitter: results.jitter || 0,
        serverLocation: results.serverLocation,
        clientIP: results.clientIP,
        testDuration: results.testDuration,
      });

      toast({
        title: "Results saved",
        description: "Your speed test results have been saved successfully.",
      });
    } catch (error) {
      toast({
        title: "Failed to save results",
        description: "An error occurred while saving your test results.",
        variant: "destructive",
      });
    }
  }, [results, toast]);

  // Auto-detect client location and server info on component mount
  useEffect(() => {
    let cancelled = false;
    
    const detectLocationInfo = async () => {
      try {
        // First, get comprehensive IP and location data
        const locationServices = [
          {
            url: 'https://ipapi.co/json/',
            parser: (data: any) => ({
              ip: data.ip,
              city: data.city,
              region: data.region,
              country: data.country_name,
              countryCode: data.country_code,
              location: `${data.city}, ${data.region}, ${data.country_code}`
            })
          },
          {
            url: 'https://api.ipgeolocation.io/ipgeo?apiKey=free',
            parser: (data: any) => ({
              ip: data.ip,
              city: data.city,
              region: data.state_prov,
              country: data.country_name,
              countryCode: data.country_code2,
              location: `${data.city}, ${data.state_prov}, ${data.country_code2}`
            })
          },
          {
            url: 'https://api.ipify.org?format=json',
            parser: (data: any) => ({
              ip: data.ip,
              location: 'Location detection failed'
            })
          }
        ];
        
        for (const service of locationServices) {
          if (cancelled) break;
          
          try {
            const response = await fetch(service.url);
            const data = await response.json();
            const locationInfo = service.parser(data);
            
            if (locationInfo.ip && !cancelled) {
              setResults(prev => ({ 
                ...prev, 
                clientIP: locationInfo.ip,
                clientLocation: locationInfo.location || 'Unknown Location'
              }));
              
              // If we got full location info, break
              if ('city' in locationInfo && 'country' in locationInfo && locationInfo.city && locationInfo.country) {
                break;
              }
            }
          } catch (error) {
            console.log(`Location service failed:`, error);
            continue;
          }
        }
        
        // Also get server info from our ping endpoint
        try {
          const serverResponse = await fetch('/api/ping?' + Date.now());
          if (serverResponse.ok) {
            const serverData = await serverResponse.json();
            if (!cancelled) {
              setResults(prev => ({
                ...prev,
                serverLocation: serverData.serverLocation || prev.serverLocation,
                clientIP: serverData.clientIP || prev.clientIP
              }));
            }
          }
        } catch (error) {
          console.log('Server info detection failed:', error);
        }
        
      } catch (error) {
        if (!cancelled) {
          setResults(prev => ({ 
            ...prev, 
            clientIP: "Detection failed",
            clientLocation: "Unknown"
          }));
        }
      }
    };
    
    detectLocationInfo();
    
    return () => {
      cancelled = true;
    };
  }, []);

  return {
    isTestRunning,
    currentSpeed,
    testPhase,
    progress,
    results,
    startTest,
    stopTest,
    shareResults,
    saveResults,
  };
}
