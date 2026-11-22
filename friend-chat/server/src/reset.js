/**
 * Reset script for Friend Chat Server database.
 * Completely clears users, OTP challenges, conversations, messages, and media
 * for a clean slate during testing.
 */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { loadConfig } from './config.js';
import { openDatabase } from './db.js';

export function resetDatabase(db) {
  db.exec('PRAGMA foreign_keys = OFF;');
  db.exec(`
    DELETE FROM messages;
    DELETE FROM media;
    DELETE FROM conversation_members;
    DELETE FROM conversations;
    DELETE FROM otp_challenges;
    DELETE FROM business_docs;
    DELETE FROM devices;
    DELETE FROM audit_log;
    DELETE FROM users;
  `);
  db.exec('PRAGMA foreign_keys = ON;');
  console.log('[friend-chat] Database reset complete: all users, OTPs, and messages cleared.');
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  const config = loadConfig();
  console.log(`[friend-chat] Resetting database at: ${config.dbFile}`);
  const db = openDatabase(config.dbFile);
  try {
    resetDatabase(db);
  } finally {
    db.close();
  }
}
