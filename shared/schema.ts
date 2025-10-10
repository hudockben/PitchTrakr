import { sql } from 'drizzle-orm';
import {
  index,
  jsonb,
  pgTable,
  timestamp,
  varchar,
  text,
  integer,
  decimal,
  boolean,
  primaryKey
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

// Session storage table (required for Replit Auth)
export const sessions = pgTable(
  "sessions",
  {
    sid: varchar("sid").primaryKey(),
    sess: jsonb("sess").notNull(),
    expire: timestamp("expire").notNull(),
  },
  (table) => [index("IDX_session_expire").on(table.expire)],
);

// User storage table (supports both Replit Auth and local credentials)
export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: varchar("email").unique(),
  firstName: varchar("first_name"),
  lastName: varchar("last_name"),
  profileImageUrl: varchar("profile_image_url"),
  state: varchar("state", { length: 50 }),
  role: varchar("role", { enum: ["coach", "player", "admin"] }).notNull().default("admin"),
  // Local authentication fields
  passwordHash: varchar("password_hash"),
  authMethod: varchar("auth_method", { enum: ["replit", "local"] }).default("replit"),
  isEmailVerified: boolean("is_email_verified").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const passwordResetTokens = pgTable("password_reset_tokens", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id).notNull(),
  token: varchar("token").notNull().unique(),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  usedAt: timestamp("used_at"),
});

export const teams = pgTable("teams", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: varchar("name").notNull(),
  description: text("description"),
  state: varchar("state", { length: 50 }),
  sport: varchar("sport", { enum: ["baseball", "softball"] }).notNull(),
  coachId: varchar("coach_id").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
});

export const teamJoinCodes = pgTable("team_join_codes", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").references(() => teams.id).notNull(),
  joinCode: varchar("join_code", { length: 12 }).notNull().unique(),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const teamPlayers = pgTable("team_players", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").references(() => teams.id).notNull(),
  playerId: varchar("player_id").references(() => users.id), // nullable for manual entries
  playerName: varchar("player_name"), // for manual player entries
  position: varchar("position"),
  jerseyNumber: integer("jersey_number"),
  joinedAt: timestamp("joined_at").defaultNow(),
});

export const teamStaff = pgTable("team_staff", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").references(() => teams.id).notNull(),
  userId: varchar("user_id").references(() => users.id).notNull(),
  role: varchar("role", { enum: ["coach", "assistant_coach", "manager", "staff"] }).notNull().default("staff"),
  permissions: text("permissions").default("read"), // "read", "write", "admin"
  joinedAt: timestamp("joined_at").defaultNow(),
});

export const staffInvitations = pgTable("staff_invitations", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").references(() => teams.id).notNull(),
  email: varchar("email").notNull(),
  role: varchar("role", { enum: ["coach", "assistant_coach", "manager", "staff"] }).notNull().default("staff"),
  permissions: text("permissions").default("read"), // "read", "write", "admin"
  invitedBy: varchar("invited_by").references(() => users.id).notNull(),
  status: varchar("status", { enum: ["pending", "accepted", "expired"] }).notNull().default("pending"),
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at").notNull(), // Invitations expire after 30 days
});

export const shortUrls = pgTable("short_urls", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  shortCode: varchar("short_code", { length: 8 }).notNull().unique(),
  originalUrl: text("original_url").notNull(),
  createdAt: timestamp("created_at").defaultNow(),
  expiresAt: timestamp("expires_at"), // Optional expiration
});

export const games = pgTable("games", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").references(() => teams.id).notNull(),
  opponent: varchar("opponent").notNull(),
  gameDate: timestamp("game_date").notNull(),
  homeTeam: boolean("home_team").default(true),
  finalScore: varchar("final_score"), // "7-4" format
  status: varchar("status", { enum: ["scheduled", "live", "completed"] }).default("scheduled"),
  inning: integer("inning").default(1),
  halfInning: varchar("half_inning", { enum: ["top", "bottom"] }).default("top"),
  outs: integer("outs").default(0),
  lineup: jsonb("lineup"), // Contains both team and opponent lineup data
  // Base tracking
  firstBase: varchar("first_base"), // Player name on first base
  secondBase: varchar("second_base"), // Player name on second base
  thirdBase: varchar("third_base"), // Player name on third base
  // Scoring
  teamScore: integer("team_score").default(0), // Team's runs
  opponentScore: integer("opponent_score").default(0), // Opponent's runs
  createdAt: timestamp("created_at").defaultNow(),
});

export const practiceSessions = pgTable("practice_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  teamId: varchar("team_id").references(() => teams.id).notNull(),
  title: varchar("title").notNull(),
  description: text("description"),
  sessionDate: timestamp("session_date").notNull(),
  status: varchar("status", { enum: ["active", "completed"] }).default("active"),
  participants: jsonb("participants"), // Array of player IDs/names participating
  totalPitches: integer("total_pitches").default(0),
  strikePercentage: decimal("strike_percentage", { precision: 5, scale: 2 }).default("0"),
  duration: integer("duration").default(0), // Duration in minutes
  completedAt: timestamp("completed_at"), // When the session was completed
  createdAt: timestamp("created_at").defaultNow(),
});

export const atBats = pgTable("at_bats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  gameId: varchar("game_id").references(() => games.id).notNull(),
  batterId: varchar("batter_id").references(() => users.id), // nullable for opponent batters
  batterName: varchar("batter_name"), // for opponent batter names
  pitcherId: varchar("pitcher_id").references(() => users.id), // nullable for opponent pitchers  
  pitcherName: varchar("pitcher_name"), // for opponent pitcher names
  inning: integer("inning").notNull(),
  halfInning: varchar("half_inning", { enum: ["top", "bottom"] }).notNull(),
  outs: integer("outs").notNull(),
  balls: integer("balls").notNull().default(0), // Ball count for automatic walks
  strikes: integer("strikes").notNull().default(0), // Strike count for automatic strikeouts
  result: varchar("result"), // "single", "strikeout", etc.
  runnersOnBase: jsonb("runners_on_base"), // JSON array of base positions
  createdAt: timestamp("created_at").defaultNow(),
});

export const practiceAtBats = pgTable("practice_at_bats", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  practiceSessionId: varchar("practice_session_id").references(() => practiceSessions.id).notNull(),
  batterId: varchar("batter_id").references(() => users.id), // nullable for guest batters
  batterName: varchar("batter_name"), // for guest batter names
  pitcherId: varchar("pitcher_id").references(() => users.id), // nullable for guest pitchers
  pitcherName: varchar("pitcher_name"), // for guest pitcher names
  scenario: varchar("scenario"), // "bullpen", "batting_practice", "scrimmage", etc.
  balls: integer("balls").notNull().default(0), // Ball count for automatic walks
  strikes: integer("strikes").notNull().default(0), // Strike count for automatic strikeouts
  result: varchar("result"), // "single", "strikeout", etc.
  notes: text("notes"), // Coach notes about the at-bat
  createdAt: timestamp("created_at").defaultNow(),
});

export const pitches = pgTable("pitches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  atBatId: varchar("at_bat_id").references(() => atBats.id).notNull(),
  pitchNumber: integer("pitch_number").notNull(), // sequence in at-bat
  pitchType: varchar("pitch_type").notNull(), // "fastball", "slider", etc.
  velocity: decimal("velocity", { precision: 4, scale: 1 }), // MPH
  location: varchar("location"), // strike zone (1-9) or coordinates
  umpireCall: varchar("umpire_call", { enum: ["strike", "called_strike", "ball", "foul", "in_play"] }).notNull(),
  result: varchar("result"), // "single", "strikeout", etc. if pitch ends at-bat
  createdAt: timestamp("created_at").defaultNow(),
});

export const practicePitches = pgTable("practice_pitches", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  practiceAtBatId: varchar("practice_at_bat_id").references(() => practiceAtBats.id).notNull(),
  pitchNumber: integer("pitch_number").notNull(), // sequence in at-bat
  pitchType: varchar("pitch_type").notNull(), // "fastball", "slider", etc.
  velocity: decimal("velocity", { precision: 4, scale: 1 }), // MPH
  location: varchar("location"), // strike zone (1-9) or coordinates
  umpireCall: varchar("umpire_call", { enum: ["strike", "called_strike", "ball", "foul", "in_play"] }).notNull(),
  result: varchar("result"), // "single", "strikeout", etc. if pitch ends at-bat
  quality: varchar("quality", { enum: ["excellent", "good", "average", "needs_work"] }), // Practice-specific rating
  notes: text("notes"), // Coach feedback on the pitch
  createdAt: timestamp("created_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  teams: many(teams),
  staffRoles: many(teamStaff),
}));

export const teamsRelations = relations(teams, ({ one, many }) => ({
  coach: one(users, {
    fields: [teams.coachId],
    references: [users.id],
  }),
  players: many(teamPlayers),
  staff: many(teamStaff),
  staffInvitations: many(staffInvitations),
  games: many(games),
  practiceSessions: many(practiceSessions),
}));

export const teamPlayersRelations = relations(teamPlayers, ({ one }) => ({
  team: one(teams, {
    fields: [teamPlayers.teamId],
    references: [teams.id],
  }),
  player: one(users, {
    fields: [teamPlayers.playerId],
    references: [users.id],
  }),
}));

export const teamStaffRelations = relations(teamStaff, ({ one }) => ({
  team: one(teams, {
    fields: [teamStaff.teamId],
    references: [teams.id],
  }),
  user: one(users, {
    fields: [teamStaff.userId],
    references: [users.id],
  }),
}));

export const staffInvitationsRelations = relations(staffInvitations, ({ one }) => ({
  team: one(teams, {
    fields: [staffInvitations.teamId],
    references: [teams.id],
  }),
  invitedBy: one(users, {
    fields: [staffInvitations.invitedBy],
    references: [users.id],
  }),
}));

export const gamesRelations = relations(games, ({ one, many }) => ({
  team: one(teams, {
    fields: [games.teamId],
    references: [teams.id],
  }),
  atBats: many(atBats),
}));

export const practiceSessionsRelations = relations(practiceSessions, ({ one, many }) => ({
  team: one(teams, {
    fields: [practiceSessions.teamId],
    references: [teams.id],
  }),
  practiceAtBats: many(practiceAtBats),
}));

export const atBatsRelations = relations(atBats, ({ one, many }) => ({
  game: one(games, {
    fields: [atBats.gameId],
    references: [games.id],
  }),
  batter: one(users, {
    fields: [atBats.batterId],
    references: [users.id],
    relationName: "batter",
  }),
  pitcher: one(users, {
    fields: [atBats.pitcherId],
    references: [users.id],
    relationName: "pitcher",
  }),
  pitches: many(pitches),
}));

export const pitchesRelations = relations(pitches, ({ one }) => ({
  atBat: one(atBats, {
    fields: [pitches.atBatId],
    references: [atBats.id],
  }),
}));

export const practiceAtBatsRelations = relations(practiceAtBats, ({ one, many }) => ({
  practiceSession: one(practiceSessions, {
    fields: [practiceAtBats.practiceSessionId],
    references: [practiceSessions.id],
  }),
  batter: one(users, {
    fields: [practiceAtBats.batterId],
    references: [users.id],
    relationName: "practiceBatter",
  }),
  pitcher: one(users, {
    fields: [practiceAtBats.pitcherId],
    references: [users.id],
    relationName: "practicePitcher",
  }),
  practicePitches: many(practicePitches),
}));

export const practicePitchesRelations = relations(practicePitches, ({ one }) => ({
  practiceAtBat: one(practiceAtBats, {
    fields: [practicePitches.practiceAtBatId],
    references: [practiceAtBats.id],
  }),
}));

// Insert schemas
export const upsertUserSchema = createInsertSchema(users).omit({ 
  createdAt: true, 
  updatedAt: true 
});

export const insertTeamSchema = createInsertSchema(teams).omit({ 
  id: true, 
  createdAt: true 
});

export const insertGameSchema = createInsertSchema(games).omit({ 
  id: true, 
  createdAt: true 
});

export const insertAtBatSchema = createInsertSchema(atBats).omit({ 
  id: true, 
  createdAt: true 
});

export const insertPitchSchema = createInsertSchema(pitches).omit({ 
  id: true, 
  createdAt: true 
});

export const insertPracticeSessionSchema = createInsertSchema(practiceSessions).omit({ 
  id: true, 
  createdAt: true,
  totalPitches: true,
  strikePercentage: true,
  duration: true,
  completedAt: true
}).extend({
  sessionDate: z.union([z.date(), z.string().transform((val) => new Date(val))])
});

export const insertPracticeAtBatSchema = createInsertSchema(practiceAtBats).omit({ 
  id: true, 
  createdAt: true 
});

export const insertPracticePitchSchema = createInsertSchema(practicePitches).omit({ 
  id: true, 
  createdAt: true 
});

export const insertTeamPlayerSchema = createInsertSchema(teamPlayers).omit({ 
  joinedAt: true 
});

export const insertTeamStaffSchema = createInsertSchema(teamStaff).omit({ 
  id: true,
  joinedAt: true 
});

export const insertStaffInvitationSchema = createInsertSchema(staffInvitations).omit({ 
  id: true,
  createdAt: true,
  status: true 
});

export const insertPasswordResetTokenSchema = createInsertSchema(passwordResetTokens).omit({ 
  id: true,
  createdAt: true,
  usedAt: true 
});

export const insertShortUrlSchema = createInsertSchema(shortUrls).omit({ 
  id: true,
  createdAt: true 
});

export const insertTeamJoinCodeSchema = createInsertSchema(teamJoinCodes).omit({ 
  id: true,
  createdAt: true,
  updatedAt: true 
});

// Types
export type UpsertUser = z.infer<typeof upsertUserSchema>;
export type User = typeof users.$inferSelect;
export type Team = typeof teams.$inferSelect;
export type InsertTeam = z.infer<typeof insertTeamSchema>;
export type Game = typeof games.$inferSelect;
export type InsertGame = z.infer<typeof insertGameSchema>;
export type AtBat = typeof atBats.$inferSelect;
export type InsertAtBat = z.infer<typeof insertAtBatSchema>;
export type Pitch = typeof pitches.$inferSelect;
export type InsertPitch = z.infer<typeof insertPitchSchema>;
export type TeamPlayer = typeof teamPlayers.$inferSelect;
export type InsertTeamPlayer = z.infer<typeof insertTeamPlayerSchema>;
export type TeamStaff = typeof teamStaff.$inferSelect;
export type InsertTeamStaff = z.infer<typeof insertTeamStaffSchema>;
export type StaffInvitation = typeof staffInvitations.$inferSelect;
export type InsertStaffInvitation = z.infer<typeof insertStaffInvitationSchema>;
export type PracticeSession = typeof practiceSessions.$inferSelect;
export type InsertPracticeSession = z.infer<typeof insertPracticeSessionSchema>;
export type PracticeAtBat = typeof practiceAtBats.$inferSelect;
export type InsertPracticeAtBat = z.infer<typeof insertPracticeAtBatSchema>;
export type PracticePitch = typeof practicePitches.$inferSelect;
export type InsertPracticePitch = z.infer<typeof insertPracticePitchSchema>;
export type PasswordResetToken = typeof passwordResetTokens.$inferSelect;
export type InsertPasswordResetToken = z.infer<typeof insertPasswordResetTokenSchema>;
export type ShortUrl = typeof shortUrls.$inferSelect;
export type InsertShortUrl = z.infer<typeof insertShortUrlSchema>;
export type TeamJoinCode = typeof teamJoinCodes.$inferSelect;
export type InsertTeamJoinCode = z.infer<typeof insertTeamJoinCodeSchema>;
