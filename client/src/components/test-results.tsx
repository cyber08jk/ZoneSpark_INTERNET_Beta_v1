import { RotateCcw, Share, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface TestResultsProps {
  results: {
    ping: number | null;
    download: number | null;
    upload: number | null;
    jitter: number | null;
    serverLocation: string;
    clientIP: string;
    clientLocation?: string;
    testDuration: number;
  };
  onRetestSpeed: () => void;
  onShareResults: () => void;
  onSaveResults: () => void;
}

export default function TestResults({ 
  results, 
  onRetestSpeed, 
  onShareResults, 
  onSaveResults 
}: TestResultsProps) {
  const hasResults = results.ping !== null || results.download !== null || results.upload !== null;

  return (
    <Card className="bg-card border-border mb-8">
      <CardContent className="p-6">
        <h3 className="text-xl font-semibold mb-6">Test Results</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="text-center">
            <div className="text-sm text-muted-foreground mb-1">Ping</div>
            <div className="text-2xl font-bold text-secondary" data-testid="text-final-ping">
              {results.ping !== null ? `${Math.round(results.ping)} ms` : '-- ms'}
            </div>
          </div>
          <div className="text-center">
            <div className="text-sm text-muted-foreground mb-1">Download</div>
            <div className="text-2xl font-bold text-primary" data-testid="text-final-download">
              {results.download !== null ? `${Math.round(results.download)} Mbps` : '-- Mbps'}
            </div>
          </div>
          <div className="text-center">
            <div className="text-sm text-muted-foreground mb-1">Upload</div>
            <div className="text-2xl font-bold text-accent" data-testid="text-final-upload">
              {results.upload !== null ? `${Math.round(results.upload)} Mbps` : '-- Mbps'}
            </div>
          </div>
          <div className="text-center">
            <div className="text-sm text-muted-foreground mb-1">Jitter</div>
            <div className="text-2xl font-bold text-muted-foreground" data-testid="text-jitter-result">
              {results.jitter !== null ? `${Math.round(results.jitter)} ms` : '-- ms'}
            </div>
          </div>
        </div>
        
        {/* Additional Details */}
        <div className="border-t border-border mt-6 pt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Server Location:</span>
                <span data-testid="text-server-location" className="font-medium">{results.serverLocation}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Client Location:</span>
                <span data-testid="text-client-location" className="font-medium">
                  {results.clientLocation || 'Detecting...'}
                </span>
              </div>
            </div>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Your IP:</span>
                <span data-testid="text-client-ip" className="font-medium">{results.clientIP}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Test Duration:</span>
                <span data-testid="text-test-duration" className="font-medium">{results.testDuration}s</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 mt-6">
          <Button 
            className="flex-1 bg-primary hover:bg-primary/90 text-primary-foreground"
            onClick={onRetestSpeed}
            data-testid="button-retest-speed"
          >
            <RotateCcw className="mr-2" size={16} />
            Test Again
          </Button>
          <Button 
            className="flex-1 bg-secondary hover:bg-secondary/90 text-secondary-foreground"
            onClick={onShareResults}
            disabled={!hasResults}
            data-testid="button-share-results"
          >
            <Share className="mr-2" size={16} />
            Share Results
          </Button>
          <Button 
            className="flex-1 bg-muted hover:bg-muted/80 text-muted-foreground"
            onClick={onSaveResults}
            disabled={!hasResults}
            data-testid="button-save-results"
          >
            <Save className="mr-2" size={16} />
            Save Results
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
