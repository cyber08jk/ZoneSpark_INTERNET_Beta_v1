import { useState } from "react";
import { Zap, Menu, Signal, Download, Upload, BarChart3, Info, Play, Pause, Share, Save, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import SpeedMeter from "@/components/speed-meter";
import TestProgress from "@/components/test-progress";
import TestResults from "@/components/test-results";
import { useSpeedTest } from "@/hooks/use-speed-test";

export default function SpeedTest() {
  const {
    isTestRunning,
    currentSpeed,
    testPhase,
    progress,
    results,
    startTest,
    stopTest,
    shareResults,
    saveResults
  } = useSpeedTest();

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border">
        <div className="container mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <Zap className="text-primary-foreground text-sm" />
              </div>
              <h1 className="text-xl font-bold">ZoneSpark</h1>
            </div>
            <nav className="hidden md:flex items-center space-x-6">
              <a href="#" className="text-muted-foreground hover:text-foreground transition-colors">About</a>
              <a href="#" className="text-muted-foreground hover:text-foreground transition-colors">FAQ</a>
              <a href="#" className="text-muted-foreground hover:text-foreground transition-colors">History</a>
            </nav>
            <button className="md:hidden text-muted-foreground" data-testid="button-mobile-menu">
              <Menu size={20} />
            </button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-4xl mx-auto">
          
          {/* Hero Section */}
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-bold mb-4">Test Your Internet Speed</h2>
            <p className="text-muted-foreground text-lg max-w-2xl mx-auto">
              Measure your connection's download speed, upload speed, and latency with our advanced testing engine.
            </p>
          </div>

          {/* Speed Display */}
          <div className="text-center mb-12">
            <div className="relative inline-block mb-6">
              <SpeedMeter
                speed={currentSpeed}
                phase={testPhase}
                progress={progress}
                isRunning={isTestRunning}
                results={results}
              />
            </div>

            {/* Test Duration Display */}
            {isTestRunning && (
              <div className="text-center mb-4">
                <div className="text-sm text-muted-foreground">
                  Expected Duration: ~60 seconds
                </div>
                <div className="text-xs text-muted-foreground mt-1">
                  Ping (10s) → Download (30s) → Upload (20s)
                </div>
              </div>
            )}

            {/* Start/Pause Button */}
            <Button 
              className={`px-12 py-4 rounded-full text-lg font-semibold transition-all hover:scale-105 glow-effect ${
                isTestRunning 
                  ? 'bg-destructive hover:bg-destructive/90 text-destructive-foreground' 
                  : 'bg-primary hover:bg-primary/90 text-primary-foreground'
              }`}
              onClick={isTestRunning ? stopTest : startTest}
              data-testid={isTestRunning ? "button-stop-test" : "button-start-test"}
              disabled={isTestRunning && testPhase.includes('Analyzing')}
            >
              {isTestRunning ? (testPhase.includes('Analyzing') ? 'Finalizing...' : 'Stop Test') : 'Start Test'}
            </Button>
          </div>

          {/* Test Progress Stages */}
          <TestProgress 
            pingResult={results.ping}
            downloadResult={results.download}
            uploadResult={results.upload}
            pingProgress={progress.ping}
            downloadProgress={progress.download}
            uploadProgress={progress.upload}
            currentPhase={testPhase}
          />

          {/* Detailed Results */}
          <TestResults 
            results={results}
            onRetestSpeed={startTest}
            onShareResults={shareResults}
            onSaveResults={saveResults}
          />

          {/* Additional Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="bg-card border-border">
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold mb-4 flex items-center">
                  <Info className="text-primary mr-2" size={20} />
                  About This Test
                </h3>
                <p className="text-muted-foreground text-sm leading-relaxed">
                  Our speed test measures your internet connection's performance by downloading and uploading data to our servers. 
                  Results are averaged over multiple connections for accuracy and include ping latency measurements.
                </p>
              </CardContent>
            </Card>

            <Card className="bg-card border-border">
              <CardContent className="p-6">
                <h3 className="text-lg font-semibold mb-4 flex items-center">
                  <BarChart3 className="text-secondary mr-2" size={20} />
                  Connection Quality
                </h3>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Stability</span>
                    <div className="flex space-x-1" data-testid="indicator-stability">
                      <div className="w-2 h-2 bg-primary rounded-full"></div>
                      <div className="w-2 h-2 bg-primary rounded-full"></div>
                      <div className="w-2 h-2 bg-primary rounded-full"></div>
                      <div className="w-2 h-2 bg-muted rounded-full"></div>
                      <div className="w-2 h-2 bg-muted rounded-full"></div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Consistency</span>
                    <div className="flex space-x-1" data-testid="indicator-consistency">
                      <div className="w-2 h-2 bg-secondary rounded-full"></div>
                      <div className="w-2 h-2 bg-secondary rounded-full"></div>
                      <div className="w-2 h-2 bg-secondary rounded-full"></div>
                      <div className="w-2 h-2 bg-secondary rounded-full"></div>
                      <div className="w-2 h-2 bg-muted rounded-full"></div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-border mt-16">
        <div className="container mx-auto px-4 py-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="col-span-1 md:col-span-2">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                  <Zap className="text-primary-foreground text-sm" />
                </div>
                <h3 className="text-lg font-bold">ZoneSpark</h3>
              </div>
              <p className="text-muted-foreground text-sm max-w-md">
                Professional internet speed testing with accurate measurements and detailed analytics. 
                Test your connection speed and optimize your network performance.
              </p>
            </div>
            <div>
              <h4 className="font-semibold mb-3">Tools</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground transition-colors">Speed Test</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Ping Test</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Network Monitor</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Speed History</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-3">Support</h4>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li><a href="#" className="hover:text-foreground transition-colors">Help Center</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Contact Us</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Privacy Policy</a></li>
                <li><a href="#" className="hover:text-foreground transition-colors">Terms of Service</a></li>
              </ul>
            </div>
          </div>
          <div className="border-t border-border mt-8 pt-8 flex flex-col md:flex-row justify-between items-center">
            <p className="text-muted-foreground text-sm">
              © 2025 ZoneSpark. All rights reserved.
            </p>
            <div className="flex space-x-4 mt-4 md:mt-0">
              <a href="#" className="text-muted-foreground hover:text-foreground transition-colors">
                <i className="fab fa-twitter"></i>
              </a>
              <a href="#" className="text-muted-foreground hover:text-foreground transition-colors">
                <i className="fab fa-github"></i>
              </a>
              <a href="#" className="text-muted-foreground hover:text-foreground transition-colors">
                <i className="fab fa-linkedin"></i>
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
