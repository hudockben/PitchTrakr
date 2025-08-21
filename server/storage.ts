import {
  users,
  teams,
  games,
  atBats,
  pitches,
  teamPlayers,
  type User,
  type UpsertUser,
  type Team,
  type InsertTeam,
  type Game,
  type InsertGame,
  type AtBat,
  type InsertAtBat,
  type Pitch,
  type InsertPitch,
  type TeamPlayer,
  type InsertTeamPlayer,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, count, avg, sql } from "drizzle-orm";

export interface IStorage {
  // User operations (supports both Replit Auth and local auth)
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  createLocalUser(userData: {
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
  }): Promise<User>;
  addPasswordToReplitUser(userId: string, passwordHash: string): Promise<User>;

  // Team operations
  createTeam(team: InsertTeam): Promise<Team>;
  getTeamsByCoach(coachId: string): Promise<Team[]>;
  getTeam(id: string): Promise<Team | undefined>;
  updateTeam(id: string, updates: Partial<Team>): Promise<Team>;
  deleteTeam(id: string): Promise<void>;
  addPlayerToTeam(teamPlayer: InsertTeamPlayer): Promise<TeamPlayer>;
  getTeamPlayers(teamId: string): Promise<TeamPlayer[]>;
  updateTeamPlayer(id: string, updates: Partial<TeamPlayer>): Promise<TeamPlayer>;
  removePlayerFromTeam(id: string): Promise<void>;

  // Game operations
  createGame(game: InsertGame): Promise<Game>;
  getGamesByTeam(teamId: string): Promise<Game[]>;
  getGame(id: string): Promise<Game | undefined>;
  updateGame(id: string, updates: Partial<Game>): Promise<Game>;
  getLiveGames(teamId: string): Promise<Game[]>;

  // At-bat operations
  createAtBat(atBat: InsertAtBat): Promise<AtBat>;
  getAtBatsByGame(gameId: string): Promise<AtBat[]>;
  updateAtBat(id: string, updates: Partial<AtBat>): Promise<AtBat>;

  // Pitch operations
  createPitch(pitch: InsertPitch): Promise<Pitch>;
  getPitchesByAtBat(atBatId: string): Promise<Pitch[]>;
  getPitchesByGame(gameId: string): Promise<Pitch[]>;

  // Analytics
  getTeamStats(teamId: string): Promise<any>;
  getPlayerStats(playerId: string): Promise<any>;
}

export class DatabaseStorage implements IStorage {
  // User operations (supports both Replit Auth and local auth)
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async createLocalUser(userData: {
    email: string;
    passwordHash: string;
    firstName: string;
    lastName: string;
  }): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        email: userData.email,
        passwordHash: userData.passwordHash,
        firstName: userData.firstName,
        lastName: userData.lastName,
        authMethod: "local",
        isEmailVerified: true, // For demo purposes
      })
      .returning();
    return user;
  }

  async addPasswordToReplitUser(userId: string, passwordHash: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        passwordHash,
        authMethod: "local", // Now supports local login
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  // Team operations
  async createTeam(team: InsertTeam): Promise<Team> {
    const [newTeam] = await db.insert(teams).values(team).returning();
    return newTeam;
  }

  async getTeamsByCoach(coachId: string): Promise<Team[]> {
    return db.select().from(teams).where(eq(teams.coachId, coachId));
  }

  async getTeam(id: string): Promise<Team | undefined> {
    const [team] = await db.select().from(teams).where(eq(teams.id, id));
    return team;
  }

  async updateTeam(id: string, updates: Partial<Team>): Promise<Team> {
    const [updatedTeam] = await db
      .update(teams)
      .set(updates)
      .where(eq(teams.id, id))
      .returning();
    return updatedTeam;
  }

  async deleteTeam(id: string): Promise<void> {
    // First delete all players from the team
    await db.delete(teamPlayers).where(eq(teamPlayers.teamId, id));
    // Then delete all games for the team
    await db.delete(games).where(eq(games.teamId, id));
    // Finally delete the team itself
    await db.delete(teams).where(eq(teams.id, id));
  }

  async addPlayerToTeam(teamPlayer: InsertTeamPlayer): Promise<TeamPlayer> {
    const [newTeamPlayer] = await db.insert(teamPlayers).values(teamPlayer).returning();
    return newTeamPlayer;
  }

  async getTeamPlayers(teamId: string): Promise<TeamPlayer[]> {
    return db.select().from(teamPlayers).where(eq(teamPlayers.teamId, teamId));
  }

  async updateTeamPlayer(id: string, updates: Partial<TeamPlayer>): Promise<TeamPlayer> {
    const [updatedPlayer] = await db
      .update(teamPlayers)
      .set(updates)
      .where(eq(teamPlayers.id, id))
      .returning();
    return updatedPlayer;
  }

  async removePlayerFromTeam(id: string): Promise<void> {
    await db.delete(teamPlayers).where(eq(teamPlayers.id, id));
  }

  // Game operations
  async createGame(game: InsertGame): Promise<Game> {
    const [newGame] = await db.insert(games).values(game).returning();
    return newGame;
  }

  async getGamesByTeam(teamId: string): Promise<Game[]> {
    return db
      .select()
      .from(games)
      .where(eq(games.teamId, teamId))
      .orderBy(desc(games.gameDate));
  }

  async getGame(id: string): Promise<Game | undefined> {
    const [game] = await db.select().from(games).where(eq(games.id, id));
    return game;
  }

  async updateGame(id: string, updates: Partial<Game>): Promise<Game> {
    const [updatedGame] = await db
      .update(games)
      .set(updates)
      .where(eq(games.id, id))
      .returning();
    return updatedGame;
  }

  async getLiveGames(teamId: string): Promise<Game[]> {
    return db
      .select()
      .from(games)
      .where(and(eq(games.teamId, teamId), eq(games.status, "live")));
  }

  // At-bat operations
  async createAtBat(atBat: InsertAtBat): Promise<AtBat> {
    const [newAtBat] = await db.insert(atBats).values(atBat).returning();
    return newAtBat;
  }

  async getAtBatsByGame(gameId: string): Promise<AtBat[]> {
    return db
      .select()
      .from(atBats)
      .where(eq(atBats.gameId, gameId))
      .orderBy(atBats.createdAt);
  }

  async updateAtBat(id: string, updates: Partial<AtBat>): Promise<AtBat> {
    const [updatedAtBat] = await db
      .update(atBats)
      .set(updates)
      .where(eq(atBats.id, id))
      .returning();
    return updatedAtBat;
  }

  // Pitch operations
  async createPitch(pitch: InsertPitch): Promise<Pitch> {
    const [newPitch] = await db.insert(pitches).values(pitch).returning();
    return newPitch;
  }

  async getPitchesByAtBat(atBatId: string): Promise<Pitch[]> {
    return db
      .select()
      .from(pitches)
      .where(eq(pitches.atBatId, atBatId))
      .orderBy(pitches.pitchNumber);
  }

  async getPitchesByGame(gameId: string): Promise<Pitch[]> {
    return db
      .select({
        id: pitches.id,
        atBatId: pitches.atBatId,
        pitchNumber: pitches.pitchNumber,
        pitchType: pitches.pitchType,
        velocity: pitches.velocity,
        location: pitches.location,
        umpireCall: pitches.umpireCall,
        result: pitches.result,
        createdAt: pitches.createdAt,
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .where(eq(atBats.gameId, gameId))
      .orderBy(pitches.createdAt);
  }

  // Analytics
  async getTeamStats(teamId: string): Promise<any> {
    const gamesPlayed = await db
      .select({ count: count() })
      .from(games)
      .where(and(eq(games.teamId, teamId), eq(games.status, "completed")));

    const totalPitches = await db
      .select({ count: count() })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .innerJoin(games, eq(atBats.gameId, games.id))
      .where(eq(games.teamId, teamId));

    const avgVelocity = await db
      .select({ avg: avg(pitches.velocity) })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .innerJoin(games, eq(atBats.gameId, games.id))
      .where(eq(games.teamId, teamId));

    const strikePercentage = await db
      .select({
        strikes: count(sql`CASE WHEN ${pitches.umpireCall} = 'strike' THEN 1 END`),
        total: count(),
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .innerJoin(games, eq(atBats.gameId, games.id))
      .where(eq(games.teamId, teamId));

    return {
      gamesPlayed: gamesPlayed[0]?.count || 0,
      totalPitches: totalPitches[0]?.count || 0,
      avgVelocity: avgVelocity[0]?.avg || 0,
      strikePercentage: strikePercentage[0]
        ? (Number(strikePercentage[0].strikes) / Number(strikePercentage[0].total)) * 100
        : 0,
    };
  }

  async getPlayerStats(playerId: string): Promise<any> {
    const atBatsCount = await db
      .select({ count: count() })
      .from(atBats)
      .where(eq(atBats.batterId, playerId));

    const pitchesThrown = await db
      .select({ count: count() })
      .from(atBats)
      .where(eq(atBats.pitcherId, playerId));

    return {
      atBats: atBatsCount[0]?.count || 0,
      pitchesThrown: pitchesThrown[0]?.count || 0,
    };
  }
}

export const storage = new DatabaseStorage();
