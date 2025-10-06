// Cookie-based Storage Implementation for ZoneSpark
import { randomUUID } from "crypto";
import type { IStorage } from "../storage.js";
import type { User, InsertUser, SpeedTestResult as SpeedTestResultType, InsertSpeedTestResult } from "@shared/mongodb-schema";

// In-memory storage for current session
const sessionResults = new Map<string, SpeedTestResultType[]>();
const sessionStats = new Map<string, {
  totalTests: number;
  avgDownload: number;
  avgUpload: number;
  avgPing: number;
  lastTestTime: Date;
}>();

export class CookieStorage implements IStorage {
  
  async getUser(id: string): Promise<User | undefined> {
    // Simple user simulation - not needed for speed test
    return {
      id,
      username: `user_${id.slice(0, 8)}`,
      password: 'not_used',
      email: undefined,
      createdAt: new Date()
    };
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    // Simple user simulation - not needed for speed test
    const id = randomUUID();
    return {
      id,
      username,
      password: 'not_used',
      email: undefined,
      createdAt: new Date()
    };
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    // Simple user creation - not needed for speed test
    const id = randomUUID();
    return {
      id,
      username: insertUser.username,
      password: insertUser.password,
      email: insertUser.email,
      createdAt: new Date()
    };
  }

  async saveSpeedTestResult(insertResult: InsertSpeedTestResult, sessionId?: string): Promise<SpeedTestResultType> {
    // Validate input data
    if (!insertResult.downloadSpeed || !insertResult.uploadSpeed || !insertResult.ping) {
      throw new Error('Missing required speed test data');
    }

    const id = randomUUID();
    const now = new Date();
    
    const result: SpeedTestResultType = {
      id,
      downloadSpeed: Math.round(insertResult.downloadSpeed * 100) / 100,
      uploadSpeed: Math.round(insertResult.uploadSpeed * 100) / 100,
      ping: Math.round(insertResult.ping * 100) / 100,
      jitter: insertResult.jitter ? Math.round(insertResult.jitter * 100) / 100 : null,
      serverLocation: insertResult.serverLocation || 'Unknown Server',
      clientIP: insertResult.clientIP || 'Unknown IP',
      clientLocation: insertResult.clientLocation || null,
      userAgent: insertResult.userAgent || null,
      testDuration: insertResult.testDuration || null,
      createdAt: now
    };

    // Store in session-based memory
    if (sessionId) {
      if (!sessionResults.has(sessionId)) {
        sessionResults.set(sessionId, []);
      }
      const results = sessionResults.get(sessionId)!;
      results.push(result);
      
      // Keep only last 50 results per session
      if (results.length > 50) {
        results.shift();
      }

      // Update session stats
      this.updateSessionStats(sessionId, result);
    }

    return result;
  }

  async getSpeedTestResults(limit: number = 10, sessionId?: string): Promise<SpeedTestResultType[]> {
    if (!sessionId || !sessionResults.has(sessionId)) {
      return [];
    }

    const results = sessionResults.get(sessionId)!;
    const validLimit = Math.min(Math.max(1, limit), 50);
    
    return results
      .slice(-validLimit) // Get last N results
      .reverse(); // Most recent first
  }

  async getTotalTestCount(sessionId?: string): Promise<number> {
    if (!sessionId || !sessionResults.has(sessionId)) {
      return 0;
    }
    return sessionResults.get(sessionId)!.length;
  }

  // Additional methods for cookie-based storage
  getSessionStats(sessionId: string) {
    return sessionStats.get(sessionId) || {
      totalTests: 0,
      avgDownload: 0,
      avgUpload: 0,
      avgPing: 0,
      lastTestTime: new Date()
    };
  }

  private updateSessionStats(sessionId: string, result: SpeedTestResultType) {
    const currentStats = this.getSessionStats(sessionId);
    const totalTests = currentStats.totalTests + 1;
    
    // Calculate running averages
    const avgDownload = ((currentStats.avgDownload * currentStats.totalTests) + result.downloadSpeed) / totalTests;
    const avgUpload = ((currentStats.avgUpload * currentStats.totalTests) + result.uploadSpeed) / totalTests;
    const avgPing = ((currentStats.avgPing * currentStats.totalTests) + result.ping) / totalTests;

    sessionStats.set(sessionId, {
      totalTests,
      avgDownload: Math.round(avgDownload * 100) / 100,
      avgUpload: Math.round(avgUpload * 100) / 100,
      avgPing: Math.round(avgPing * 100) / 100,
      lastTestTime: new Date()
    });
  }

  // Get results as cookie data (serializable)
  getSessionData(sessionId: string) {
    const results = sessionResults.get(sessionId) || [];
    const stats = this.getSessionStats(sessionId);
    
    return {
      results: results.slice(-10), // Last 10 results for cookie
      stats,
      sessionId
    };
  }

  // Load session data from cookie
  loadSessionData(sessionId: string, data: any) {
    if (data.results && Array.isArray(data.results)) {
      sessionResults.set(sessionId, data.results);
    }
    if (data.stats) {
      sessionStats.set(sessionId, data.stats);
    }
  }

  // Clean up old sessions (memory management)
  cleanupOldSessions() {
    const cutoffTime = Date.now() - (24 * 60 * 60 * 1000); // 24 hours ago
    
    // Convert to array to avoid iterator issues
    const sessionsToCheck = Array.from(sessionStats.entries());
    
    for (const [sessionId, stats] of sessionsToCheck) {
      if (stats.lastTestTime.getTime() < cutoffTime) {
        sessionResults.delete(sessionId);
        sessionStats.delete(sessionId);
      }
    }
  }
}
