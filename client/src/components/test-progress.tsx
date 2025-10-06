import { Signal, Download, Upload } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

interface TestProgressProps {
  pingResult: number | null;
  downloadResult: number | null;
  uploadResult: number | null;
  pingProgress: number;
  downloadProgress: number;
  uploadProgress: number;
  currentPhase: string;
}

export default function TestProgress({
  pingResult,
  downloadResult,
  uploadResult,
  pingProgress,
  downloadProgress,
  uploadProgress,
  currentPhase
}: TestProgressProps) {
  const isPingActive = currentPhase.includes('ping') || currentPhase.includes('Ping');
  const isDownloadActive = currentPhase.includes('download') || currentPhase.includes('Download');
  const isUploadActive = currentPhase.includes('upload') || currentPhase.includes('Upload');

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
      {/* Ping Test */}
      <Card className={`test-stage bg-card border-border ${isPingActive ? 'active' : ''} ${pingResult !== null ? 'completed' : ''}`}>
        <CardContent className="p-6 text-center">
          <div className="w-12 h-12 bg-secondary/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <Signal className="text-secondary text-xl" />
          </div>
          <h3 className="font-semibold mb-2">Ping Test</h3>
          <div className="text-2xl font-bold text-secondary mb-1" data-testid="text-ping-result">
            {pingResult !== null ? Math.round(pingResult) : '--'}
          </div>
          <div className="text-sm text-muted-foreground">ms</div>
          <div className="mt-3 bg-muted rounded-full h-2">
            <div 
              className="progress-bar h-2 rounded-full" 
              style={{ width: `${pingProgress}%` }}
              data-testid="progress-ping"
            />
          </div>
        </CardContent>
      </Card>

      {/* Download Test */}
      <Card className={`test-stage bg-card border-border ${isDownloadActive ? 'active' : ''} ${downloadResult !== null ? 'completed' : ''}`}>
        <CardContent className="p-6 text-center">
          <div className="w-12 h-12 bg-primary/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <Download className="text-primary text-xl" />
          </div>
          <h3 className="font-semibold mb-2">Download</h3>
          <div className="text-2xl font-bold text-primary mb-1" data-testid="text-download-result">
            {downloadResult !== null ? Math.round(downloadResult) : '--'}
          </div>
          <div className="text-sm text-muted-foreground">Mbps</div>
          <div className="mt-3 bg-muted rounded-full h-2">
            <div 
              className="progress-bar h-2 rounded-full" 
              style={{ width: `${downloadProgress}%` }}
              data-testid="progress-download"
            />
          </div>
        </CardContent>
      </Card>

      {/* Upload Test */}
      <Card className={`test-stage bg-card border-border ${isUploadActive ? 'active' : ''} ${uploadResult !== null ? 'completed' : ''}`}>
        <CardContent className="p-6 text-center">
          <div className="w-12 h-12 bg-accent/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <Upload className="text-accent text-xl" />
          </div>
          <h3 className="font-semibold mb-2">Upload</h3>
          <div className="text-2xl font-bold text-accent mb-1" data-testid="text-upload-result">
            {uploadResult !== null ? Math.round(uploadResult) : '--'}
          </div>
          <div className="text-sm text-muted-foreground">Mbps</div>
          <div className="mt-3 bg-muted rounded-full h-2">
            <div 
              className="progress-bar h-2 rounded-full" 
              style={{ width: `${uploadProgress}%` }}
              data-testid="progress-upload"
            />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
