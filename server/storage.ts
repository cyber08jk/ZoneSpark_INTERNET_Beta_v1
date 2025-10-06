// Simple Cookie-based Storage for ZoneSpark Speed Test - No Database Required!
import type { User, InsertUser, SpeedTestResult, InsertSpeedTestResult } from "@shared/mongodb-schema";
import { CookieStorage } from "./storage/cookie-storage.js";

export interface IStorage {
  getUser(id: string): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  saveSpeedTestResult(result: InsertSpeedTestResult): Promise<SpeedTestResult>;
  getSpeedTestResults(limit?: number): Promise<SpeedTestResult[]>;
}

// Use cookie-based storage - no database needed!
export const storage: IStorage = new CookieStorage();
