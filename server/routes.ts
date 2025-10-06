import { Express, Request, Response } from "express";
import { createServer, Server } from "http";
import { randomFillSync } from "crypto";
import { once } from "events";
import multer from "multer";
import { z } from "zod";
import { insertSpeedTestResultSchema } from "@shared/mongodb-schema";
import { getServerConfig, getServerConfigSync } from "./config/global-servers";
import { storage } from "./storage";
import { CookieStorage } from "./storage/cookie-storage";

const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB max
    files: 1
  }
});

// Pre-generate high-entropy random buffer for download tests
const CHUNK_SIZE = 64 * 1024; // 64KB chunks for optimal performance
const randomBuffer = Buffer.alloc(CHUNK_SIZE);
randomFillSync(randomBuffer); // Use crypto-strong randomness once

export async function registerRoutes(app: Express): Promise<Server> {
  // Ping endpoint for latency testing
  app.get("/api/ping", (req, res) => {
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
    
    // Get real client IP
    const clientIP = req.headers['x-forwarded-for'] || 
                     req.headers['x-real-ip'] || 
                     req.connection.remoteAddress || 
                     req.socket.remoteAddress || 
                     req.ip || 
                     'Unknown';
    
    // Get server configuration (synchronous for fast response)
    const serverConfig = getServerConfigSync();
    const serverIP = req.get('host') || 'localhost:5001';
    
    // Clean up client IP for display
    let displayClientIP = clientIP;
    if (clientIP === '::1' || clientIP === '127.0.0.1' || clientIP === '::ffff:127.0.0.1') {
      displayClientIP = 'localhost';
    }
    
    res.json({ 
      timestamp: Date.now(),
      message: "pong",
      clientIP: displayClientIP,
      serverLocation: serverConfig.location,
      serverCountry: serverConfig.country,
      serverIP: serverIP,
      // Additional info for client location detection
      headers: {
        'cf-ipcountry': req.headers['cf-ipcountry'], // Cloudflare country
        'x-forwarded-for': req.headers['x-forwarded-for'],
        'user-agent': req.headers['user-agent']
      }
    });
  });

  // Download endpoint - serves random data for download speed testing with throttling
  app.get("/api/download/:size", async (req, res) => {
    const sizeParam = req.params.size;
    const sizeInMB = parseInt(sizeParam);
    const clientIP = req.headers['x-forwarded-for'] || 
                     req.headers['x-real-ip'] || 
                     req.connection.remoteAddress || 
                     req.socket.remoteAddress || 
                     req.ip || 
                     'Unknown';
    
    if (isNaN(sizeInMB) || sizeInMB < 1 || sizeInMB > 100) {
      return res.status(400).json({ error: "Invalid size. Must be between 1-100 MB" });
    }

    const sizeInBytes = sizeInMB * 1024 * 1024;
    const nocache = req.query.nocache || Date.now();
    const startTime = Date.now();

    res.set({
      'Content-Type': 'application/octet-stream',
      'Content-Length': sizeInBytes.toString(),
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0',
      'X-Nocache': nocache.toString(),
      'X-Content-Type-Options': 'nosniff'
    });

    // Flush headers immediately for better latency
    res.flushHeaders();

    let sent = 0;
    // Maximum throughput configuration - no artificial limits
    const MAX_CHUNK = 2 * 1024 * 1024; // 2MB chunks for maximum speed
    
    try {
      while (sent < sizeInBytes) {
        if (req.destroyed || res.destroyed) {
          break; // Client disconnected
        }

        const remainingBytes = Math.min(MAX_CHUNK, sizeInBytes - sent);
        let chunk: Buffer;
        
        // Use pre-generated buffer efficiently
        if (remainingBytes <= CHUNK_SIZE) {
          chunk = randomBuffer.subarray(0, remainingBytes);
        } else {
          // For larger chunks, repeat the buffer
          chunk = Buffer.alloc(remainingBytes);
          let offset = 0;
          while (offset < remainingBytes) {
            const copySize = Math.min(CHUNK_SIZE, remainingBytes - offset);
            randomBuffer.copy(chunk, offset, 0, copySize);
            offset += copySize;
          }
        }

        const canContinue = res.write(chunk);
        sent += remainingBytes;

        // Only respect backpressure - no artificial delays
        if (!canContinue) {
          await once(res, 'drain');
        }
      }
      
      res.end();
      
      // Log performance metrics
      const duration = Date.now() - startTime;
      const mbps = (sizeInBytes * 8) / (duration * 1000);
      console.log(`Download: ${sizeInMB}MB in ${duration}ms (${mbps.toFixed(2)} Mbps) to ${clientIP}`);
      
    } catch (error) {
      console.error('Download error:', error);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Download failed' });
      }
    }
  });

  // Upload endpoint for upload speed testing with realistic simulation
  app.post("/api/upload", async (req, res) => {
    const startTime = Date.now();
    let bytesReceived = 0;
    const isLocalhost = req.headers.host?.includes('localhost') || req.headers.host?.includes('127.0.0.1');
    
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Pragma': 'no-cache',
      'Expires': '0'
    });

    // Stream the upload without buffering in memory
    req.on('data', async (chunk) => {
      bytesReceived += chunk.length;
      
      // Abort if too large (100MB limit)
      if (bytesReceived > 100 * 1024 * 1024) {
        req.destroy();
        if (!res.headersSent) {
          res.status(413).json({ error: 'Upload too large' });
        }
        return;
      }
      
      // No artificial delays - let network determine upload speed
    });

    req.on('end', () => {
      const duration = Date.now() - startTime;
      const mbps = (bytesReceived * 8) / (duration * 1000);
      
      console.log(`Upload: ${(bytesReceived / 1024 / 1024).toFixed(2)}MB in ${duration}ms (${mbps.toFixed(2)} Mbps) from ${req.ip}`);
      
      res.json({ 
        received: bytesReceived,
        timestamp: Date.now(),
        duration: duration,
        message: "Upload completed successfully"
      });
    });

    req.on('error', (error) => {
      console.error('Upload error:', error);
      if (!res.headersSent) {
        res.status(500).json({ error: 'Upload failed' });
      }
    });

    req.on('aborted', () => {
      console.log('Upload aborted by client');
    });
  });

  // Save test results with session support
  app.post("/api/results", async (req, res) => {
    try {
      const validatedData = insertSpeedTestResultSchema.parse(req.body);
      
      // Get or create session ID
      let sessionId = req.cookies?.speedtest_session;
      if (!sessionId) {
        sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        res.cookie('speedtest_session', sessionId, {
          maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
          httpOnly: true,
          secure: process.env.NODE_ENV === 'production'
        });
      }
      
      // Save result with session ID
      const cookieStorage = storage as CookieStorage;
      const result = await cookieStorage.saveSpeedTestResult(validatedData, sessionId);
      
      // Update session cookie with latest data
      const sessionData = cookieStorage.getSessionData(sessionId);
      res.cookie('speedtest_data', JSON.stringify(sessionData), {
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
        httpOnly: false, // Allow client-side access for display
        secure: process.env.NODE_ENV === 'production'
      });
      
      res.json(result);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ error: "Invalid test result data", details: error.errors });
      } else {
        res.status(500).json({ error: "Failed to save test results" });
      }
    }
  });

  // Get test history from session
  app.get("/api/results", async (req, res) => {
    try {
      const sessionId = req.cookies?.speedtest_session;
      const limit = parseInt(req.query.limit as string) || 10;
      
      if (!sessionId) {
        res.json([]); // No session, no results
        return;
      }
      
      const cookieStorage = storage as CookieStorage;
      const results = await cookieStorage.getSpeedTestResults(limit, sessionId);
      res.json(results);
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch test results" });
    }
  });

  // Get session statistics
  app.get("/api/stats", async (req, res) => {
    try {
      const sessionId = req.cookies?.speedtest_session;
      
      if (!sessionId) {
        res.json({
          totalTests: 0,
          avgDownload: 0,
          avgUpload: 0,
          avgPing: 0,
          last24Hours: 0,
          topSpeed: { download: 0, upload: 0 }
        });
        return;
      }
      
      const cookieStorage = storage as CookieStorage;
      const stats = cookieStorage.getSessionStats(sessionId);
      
      res.json({
        totalTests: stats.totalTests,
        avgDownload: stats.avgDownload,
        avgUpload: stats.avgUpload,
        avgPing: stats.avgPing,
        last24Hours: stats.totalTests, // All tests are within session
        topSpeed: { download: stats.avgDownload, upload: stats.avgUpload }
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch statistics" });
    }
  });

  // Simple session info endpoint
  app.get("/api/session", async (req, res) => {
    try {
      const sessionId = req.cookies?.speedtest_session;
      
      if (!sessionId) {
        res.json({ hasSession: false, sessionId: null });
        return;
      }
      
      const cookieStorage = storage as CookieStorage;
      const sessionData = cookieStorage.getSessionData(sessionId);
      
      res.json({ 
        hasSession: true, 
        sessionId,
        totalTests: sessionData.stats.totalTests,
        lastTest: sessionData.stats.lastTestTime
      });
    } catch (error) {
      res.status(500).json({ error: "Failed to fetch session info" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
