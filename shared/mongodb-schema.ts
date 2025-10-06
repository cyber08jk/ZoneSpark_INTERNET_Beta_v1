// MongoDB Schema for ZoneSpark - Replaces Drizzle PostgreSQL Schema
import { z } from "zod";

// User Schema
export const insertUserSchema = z.object({
  username: z.string().min(1).max(50),
  password: z.string().min(6).max(100),
  email: z.string().email().optional(),
});

export const userSchema = z.object({
  id: z.string(),
  username: z.string(),
  password: z.string(),
  email: z.string().optional(),
  createdAt: z.date().optional(),
});

// Speed Test Result Schema
export const insertSpeedTestResultSchema = z.object({
  downloadSpeed: z.number().min(0).max(10000), // Max 10 Gbps
  uploadSpeed: z.number().min(0).max(10000),   // Max 10 Gbps
  ping: z.number().min(0).max(10000),          // Max 10 seconds
  jitter: z.number().min(0).max(1000).nullable().optional(),
  serverLocation: z.string().max(200).nullable().optional(),
  clientIP: z.string().max(45).nullable().optional(),
  clientLocation: z.string().max(200).nullable().optional(),
  userAgent: z.string().max(500).nullable().optional(),
  testDuration: z.number().min(0).max(300).nullable().optional(), // Max 5 minutes
});

export const speedTestResultSchema = z.object({
  id: z.string(),
  downloadSpeed: z.number(),
  uploadSpeed: z.number(),
  ping: z.number(),
  jitter: z.number().nullable(),
  serverLocation: z.string().nullable(),
  clientIP: z.string().nullable(),
  clientLocation: z.string().nullable(),
  userAgent: z.string().nullable().optional(),
  testDuration: z.number().nullable(),
  createdAt: z.date().nullable(),
});

// Additional MongoDB-specific schemas
export const userSessionSchema = z.object({
  sessionId: z.string(),
  userId: z.string().optional(),
  clientIP: z.string(),
  userAgent: z.string(),
  location: z.string().optional(),
  createdAt: z.date(),
  lastActivity: z.date(),
  testHistory: z.array(z.string()),
});

export const serverStatsSchema = z.object({
  date: z.date(),
  totalTests: z.number().min(0),
  averageDownload: z.number().min(0),
  averageUpload: z.number().min(0),
  averagePing: z.number().min(0),
  uniqueUsers: z.number().min(0),
  topLocations: z.array(z.object({
    location: z.string(),
    count: z.number().min(0)
  })),
  speedDistribution: z.object({
    download: z.object({
      under1Mbps: z.number().min(0),
      mbps1to10: z.number().min(0),
      mbps10to50: z.number().min(0),
      mbps50to100: z.number().min(0),
      over100Mbps: z.number().min(0)
    }),
    upload: z.object({
      under1Mbps: z.number().min(0),
      mbps1to10: z.number().min(0),
      mbps10to50: z.number().min(0),
      over50Mbps: z.number().min(0)
    })
  })
});

// Type exports
export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = z.infer<typeof userSchema>;
export type SpeedTestResult = z.infer<typeof speedTestResultSchema>;
export type InsertSpeedTestResult = z.infer<typeof insertSpeedTestResultSchema>;
export type UserSession = z.infer<typeof userSessionSchema>;
export type ServerStats = z.infer<typeof serverStatsSchema>;

// Validation functions
export function validateInsertUser(data: unknown): InsertUser {
  return insertUserSchema.parse(data);
}

export function validateInsertSpeedTestResult(data: unknown): InsertSpeedTestResult {
  return insertSpeedTestResultSchema.parse(data);
}

export function validateUser(data: unknown): User {
  return userSchema.parse(data);
}

export function validateSpeedTestResult(data: unknown): SpeedTestResult {
  return speedTestResultSchema.parse(data);
}
