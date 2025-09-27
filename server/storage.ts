import {
  users,
  teams,
  teamJoinCodes,
  games,
  atBats,
  pitches,
  teamPlayers,
  teamStaff,
  staffInvitations,
  practiceSessions,
  practiceAtBats,
  practicePitches,
  passwordResetTokens,
  shortUrls,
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
  type TeamStaff,
  type InsertTeamStaff,
  type StaffInvitation,
  type InsertStaffInvitation,
  type PracticeSession,
  type InsertPracticeSession,
  type PracticeAtBat,
  type InsertPracticeAtBat,
  type PracticePitch,
  type InsertPracticePitch,
  type PasswordResetToken,
  type InsertPasswordResetToken,
  type ShortUrl,
  type InsertShortUrl,
  type TeamJoinCode,
  type InsertTeamJoinCode,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, count, avg, sum, sql } from "drizzle-orm";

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
  getTeamsByUser(userId: string): Promise<Team[]>;
  getTeam(id: string): Promise<Team | undefined>;
  updateTeam(id: string, updates: Partial<Team>): Promise<Team>;
  deleteTeam(id: string): Promise<void>;
  addPlayerToTeam(teamPlayer: InsertTeamPlayer): Promise<TeamPlayer>;
  getTeamPlayers(teamId: string): Promise<TeamPlayer[]>;
  updateTeamPlayer(id: string, updates: Partial<TeamPlayer>): Promise<TeamPlayer>;
  removePlayerFromTeam(id: string): Promise<void>;

  // Team Staff operations
  addStaffToTeam(teamStaff: InsertTeamStaff): Promise<TeamStaff>;
  getTeamStaff(teamId: string): Promise<TeamStaff[]>;
  getUserTeamStaff(userId: string): Promise<TeamStaff[]>;
  updateTeamStaff(id: string, updates: Partial<TeamStaff>): Promise<TeamStaff>;
  removeStaffFromTeam(id: string): Promise<void>;

  // Staff Invitation operations
  createStaffInvitation(invitation: InsertStaffInvitation): Promise<StaffInvitation>;
  getTeamStaffInvitations(teamId: string): Promise<StaffInvitation[]>;
  getPendingInvitationsForEmail(email: string): Promise<StaffInvitation[]>;
  acceptStaffInvitation(invitationId: string, userId: string): Promise<TeamStaff>;
  deleteStaffInvitation(id: string): Promise<void>;

  // Game operations
  createGame(game: InsertGame): Promise<Game>;
  getGamesByTeam(teamId: string): Promise<Game[]>;
  getGame(id: string): Promise<Game | undefined>;
  updateGame(id: string, updates: Partial<Game>): Promise<Game>;
  getLiveGames(teamId: string): Promise<Game[]>;

  // At-bat operations
  createAtBat(atBat: InsertAtBat): Promise<AtBat>;
  getAtBatsByGame(gameId: string): Promise<AtBat[]>;
  getAtBatById(id: string): Promise<AtBat | undefined>;
  updateAtBat(id: string, updates: Partial<AtBat>): Promise<AtBat>;

  // Pitch operations
  createPitch(pitch: InsertPitch): Promise<Pitch>;
  getPitchesByAtBat(atBatId: string): Promise<Pitch[]>;
  getPitchesByGame(gameId: string): Promise<Pitch[]>;

  // Practice operations
  createPracticeSession(practiceSession: InsertPracticeSession): Promise<PracticeSession>;
  getPracticeSessionsByTeam(teamId: string): Promise<PracticeSession[]>;
  getPracticeSession(id: string): Promise<PracticeSession | undefined>;
  updatePracticeSession(id: string, updates: Partial<PracticeSession>): Promise<PracticeSession>;
  deletePracticeSession(id: string): Promise<void>;
  getActivePracticeSessions(teamId: string): Promise<PracticeSession[]>;

  // Practice at-bat operations
  createPracticeAtBat(practiceAtBat: InsertPracticeAtBat): Promise<PracticeAtBat>;
  getPracticeAtBatsBySession(practiceSessionId: string): Promise<PracticeAtBat[]>;
  updatePracticeAtBat(id: string, updates: Partial<PracticeAtBat>): Promise<PracticeAtBat>;

  // Practice pitch operations
  createPracticePitch(practicePitch: InsertPracticePitch): Promise<PracticePitch>;
  getPracticePitchesByAtBat(practiceAtBatId: string): Promise<PracticePitch[]>;
  getPracticePitchesBySession(practiceSessionId: string): Promise<PracticePitch[]>;

  // Analytics
  getTeamStats(teamId: string): Promise<any>;
  getPlayerStats(playerId: string): Promise<any>;
  getPracticeSessionStats(practiceSessionId: string): Promise<any>;
  getSeasonStats(teamId: string): Promise<any>;
  
  // Password reset operations
  createPasswordResetToken(data: InsertPasswordResetToken): Promise<PasswordResetToken>;
  getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined>;
  markPasswordResetTokenAsUsed(tokenId: string): Promise<void>;

  // URL shortener operations
  createShortUrl(data: InsertShortUrl): Promise<ShortUrl>;
  getShortUrl(shortCode: string): Promise<ShortUrl | undefined>;
  cleanExpiredPasswordResetTokens(): Promise<void>;
  updateUserPassword(userId: string, passwordHash: string): Promise<User>;

  // Team join code operations
  createTeamJoinCode(data: InsertTeamJoinCode): Promise<TeamJoinCode>;
  getTeamJoinCode(joinCode: string): Promise<TeamJoinCode | undefined>;
  getTeamJoinCodes(teamId: string): Promise<TeamJoinCode[]>;
  updateTeamJoinCode(id: string, updates: Partial<TeamJoinCode>): Promise<TeamJoinCode>;
  deleteTeamJoinCode(id: string): Promise<void>;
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
    state?: string;
  }): Promise<User> {
    const [user] = await db
      .insert(users)
      .values({
        email: userData.email,
        passwordHash: userData.passwordHash,
        firstName: userData.firstName,
        lastName: userData.lastName,
        state: userData.state,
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

  async getTeamsByUser(userId: string): Promise<Team[]> {
    // Get teams where user is either the coach or a staff member
    const coachTeams = await db.select().from(teams).where(eq(teams.coachId, userId));
    
    const staffTeams = await db
      .select({
        id: teams.id,
        name: teams.name,
        description: teams.description,
        state: teams.state,
        coachId: teams.coachId,
        createdAt: teams.createdAt,
      })
      .from(teamStaff)
      .innerJoin(teams, eq(teamStaff.teamId, teams.id))
      .where(eq(teamStaff.userId, userId));
    
    // Combine and deduplicate
    const allTeams = [...coachTeams, ...staffTeams];
    const uniqueTeams = allTeams.filter((team, index, self) => 
      index === self.findIndex(t => t.id === team.id)
    );
    
    return uniqueTeams;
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
    try {
      console.log(`Starting team deletion process for team ID: ${id}`);
      
      // Delete in the correct order to handle foreign key constraints
      
      // First delete practice pitches (references practice at-bats)
      console.log(`Deleting practice pitches for team ${id}...`);
      const practiceAtBatsForTeam = await db.select({ id: practiceAtBats.id })
        .from(practiceAtBats)
        .innerJoin(practiceSessions, eq(practiceAtBats.practiceSessionId, practiceSessions.id))
        .where(eq(practiceSessions.teamId, id));
      
      for (const practiceAtBat of practiceAtBatsForTeam) {
        await db.delete(practicePitches).where(eq(practicePitches.practiceAtBatId, practiceAtBat.id));
      }
      console.log(`Deleted practice pitches for ${practiceAtBatsForTeam.length} practice at-bats`);
      
      // Delete practice at-bats (references practice sessions)
      console.log(`Deleting practice at-bats for team ${id}...`);
      const practiceSessionsForTeam = await db.select({ id: practiceSessions.id })
        .from(practiceSessions)
        .where(eq(practiceSessions.teamId, id));
      
      for (const session of practiceSessionsForTeam) {
        await db.delete(practiceAtBats).where(eq(practiceAtBats.practiceSessionId, session.id));
      }
      console.log(`Deleted practice at-bats for ${practiceSessionsForTeam.length} practice sessions`);
      
      // Delete practice sessions
      console.log(`Deleting practice sessions for team ${id}...`);
      await db.delete(practiceSessions).where(eq(practiceSessions.teamId, id));
      
      // Delete pitches (references at-bats)
      console.log(`Deleting pitches for team ${id}...`);
      const atBatsForTeam = await db.select({ id: atBats.id })
        .from(atBats)
        .innerJoin(games, eq(atBats.gameId, games.id))
        .where(eq(games.teamId, id));
      
      for (const atBat of atBatsForTeam) {
        await db.delete(pitches).where(eq(pitches.atBatId, atBat.id));
      }
      console.log(`Deleted pitches for ${atBatsForTeam.length} at-bats`);
      
      // Delete at-bats (references games)
      console.log(`Deleting at-bats for team ${id}...`);
      const gamesForTeam = await db.select({ id: games.id })
        .from(games)
        .where(eq(games.teamId, id));
      
      for (const game of gamesForTeam) {
        await db.delete(atBats).where(eq(atBats.gameId, game.id));
      }
      console.log(`Deleted at-bats for ${gamesForTeam.length} games`);
      
      // Delete team staff
      console.log(`Deleting team staff for team ${id}...`);
      await db.delete(teamStaff).where(eq(teamStaff.teamId, id));
      
      // Delete staff invitations
      console.log(`Deleting staff invitations for team ${id}...`);
      await db.delete(staffInvitations).where(eq(staffInvitations.teamId, id));
      
      // Delete team players
      console.log(`Deleting team players for team ${id}...`);
      await db.delete(teamPlayers).where(eq(teamPlayers.teamId, id));
      
      // Delete games for the team
      console.log(`Deleting games for team ${id}...`);
      await db.delete(games).where(eq(games.teamId, id));
      
      // Delete team join codes
      console.log(`Deleting team join codes for team ${id}...`);
      await db.delete(teamJoinCodes).where(eq(teamJoinCodes.teamId, id));
      
      // Finally delete the team itself
      console.log(`Deleting team record for team ${id}...`);
      await db.delete(teams).where(eq(teams.id, id));
      
      console.log(`Successfully completed team deletion for team ID: ${id}`);
    } catch (error) {
      console.error(`Error during team deletion for team ${id}:`, error);
      throw error;
    }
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

  // Team Staff operations
  async addStaffToTeam(teamStaffData: InsertTeamStaff): Promise<TeamStaff> {
    const [newTeamStaff] = await db.insert(teamStaff).values(teamStaffData).returning();
    return newTeamStaff;
  }

  async getTeamStaff(teamId: string): Promise<TeamStaff[]> {
    const staffWithUsers = await db
      .select({
        id: teamStaff.id,
        teamId: teamStaff.teamId,
        userId: teamStaff.userId,
        role: teamStaff.role,
        permissions: teamStaff.permissions,
        userEmail: users.email,
        userFirstName: users.firstName,
        userLastName: users.lastName,
      })
      .from(teamStaff)
      .leftJoin(users, eq(teamStaff.userId, users.id))
      .where(eq(teamStaff.teamId, teamId));

    return staffWithUsers as any;
  }

  async getUserTeamStaff(userId: string): Promise<TeamStaff[]> {
    return db.select().from(teamStaff).where(eq(teamStaff.userId, userId));
  }

  async updateTeamStaff(id: string, updates: Partial<TeamStaff>): Promise<TeamStaff> {
    const [updatedTeamStaff] = await db
      .update(teamStaff)
      .set(updates)
      .where(eq(teamStaff.id, id))
      .returning();
    return updatedTeamStaff;
  }

  async removeStaffFromTeam(id: string): Promise<void> {
    await db.delete(teamStaff).where(eq(teamStaff.id, id));
  }

  // Staff Invitation operations
  async createStaffInvitation(invitationData: InsertStaffInvitation): Promise<StaffInvitation> {
    const [invitation] = await db.insert(staffInvitations).values(invitationData).returning();
    return invitation;
  }

  async getTeamStaffInvitations(teamId: string): Promise<StaffInvitation[]> {
    return db
      .select()
      .from(staffInvitations)
      .where(and(
        eq(staffInvitations.teamId, teamId),
        eq(staffInvitations.status, "pending")
      ));
  }

  async getPendingInvitationsForEmail(email: string): Promise<StaffInvitation[]> {
    return db
      .select()
      .from(staffInvitations)
      .where(and(
        eq(staffInvitations.email, email),
        eq(staffInvitations.status, "pending")
      ));
  }

  async getStaffInvitationById(invitationId: string): Promise<StaffInvitation | null> {
    const [invitation] = await db
      .select()
      .from(staffInvitations)
      .where(eq(staffInvitations.id, invitationId));

    return invitation || null;
  }

  async acceptStaffInvitation(invitationId: string, userId: string): Promise<TeamStaff> {
    // Get the invitation
    const [invitation] = await db
      .select()
      .from(staffInvitations)
      .where(eq(staffInvitations.id, invitationId));

    if (!invitation) {
      throw new Error("Invitation not found");
    }

    // Create team staff record
    const staffData = {
      teamId: invitation.teamId,
      userId: userId,
      role: invitation.role,
      permissions: invitation.permissions,
    };

    const [newStaff] = await db.insert(teamStaff).values(staffData).returning();

    // Mark invitation as accepted
    await db
      .update(staffInvitations)
      .set({ status: "accepted" })
      .where(eq(staffInvitations.id, invitationId));

    return newStaff;
  }

  async deleteStaffInvitation(id: string): Promise<void> {
    await db.delete(staffInvitations).where(eq(staffInvitations.id, id));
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

  async clearGameData(id: string): Promise<void> {
    // Clear all pitch and at-bat data for game restart
    // Get all at-bats for this game
    const gameAtBats = await db
      .select({ id: atBats.id })
      .from(atBats)
      .where(eq(atBats.gameId, id));
    
    // Delete all pitches for each at-bat
    for (const atBat of gameAtBats) {
      await db.delete(pitches).where(eq(pitches.atBatId, atBat.id));
    }
    
    // Delete all at-bats for this game
    await db.delete(atBats).where(eq(atBats.gameId, id));
  }

  async deleteGame(id: string): Promise<void> {
    // Delete in correct order due to foreign key constraints
    // First delete pitches, then at-bats, then the game
    
    // Clear the game data first
    await this.clearGameData(id);
    
    // Finally delete the game
    await db.delete(games).where(eq(games.id, id));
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

  async getAtBatById(id: string): Promise<AtBat | undefined> {
    const [atBat] = await db.select().from(atBats).where(eq(atBats.id, id));
    return atBat;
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

  async getPitchesByGame(gameId: string): Promise<any[]> {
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
        atBat: {
          id: atBats.id,
          batterName: atBats.batterName,
          pitcherName: atBats.pitcherName,
          inning: atBats.inning,
          halfInning: atBats.halfInning,
          outs: atBats.outs,
          result: atBats.result
        }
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

    const pitchTypeBreakdown = await db
      .select({
        pitchType: pitches.pitchType,
        count: count(),
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .innerJoin(games, eq(atBats.gameId, games.id))
      .where(eq(games.teamId, teamId))
      .groupBy(pitches.pitchType);

    const strikePercentage = await db
      .select({
        strikes: sum(sql`CASE 
          WHEN ${pitches.umpireCall} IN ('called_strike', 'strike', 'foul', 'in_play') THEN 1
          ELSE 0
        END`),
        total: count(),
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .innerJoin(games, eq(atBats.gameId, games.id))
      .where(eq(games.teamId, teamId));

    const firstPitchStrikes = await db
      .select({
        strikes: sum(sql`CASE 
          WHEN ${pitches.umpireCall} IN ('called_strike', 'strike', 'foul', 'in_play') THEN 1
          ELSE 0
        END`),
        total: count(),
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .innerJoin(games, eq(atBats.gameId, games.id))
      .where(and(eq(games.teamId, teamId), eq(pitches.pitchNumber, 1)));

    // Get strike zone data for heatmap
    const strikeZoneData = await db
      .select({
        zone: pitches.location,
        count: count(),
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .innerJoin(games, eq(atBats.gameId, games.id))
      .where(and(eq(games.teamId, teamId), sql`${pitches.location} IS NOT NULL`))
      .groupBy(pitches.location);

    // Calculate pitch type percentages
    const totalPitchCount = Number(totalPitches[0]?.count || 0);
    const pitchTypePercentages = pitchTypeBreakdown.reduce((acc, item) => {
      const percentage = totalPitchCount > 0 ? (Number(item.count) / totalPitchCount) * 100 : 0;
      acc[item.pitchType] = Math.round(percentage);
      return acc;
    }, {} as Record<string, number>);

    return {
      gamesPlayed: gamesPlayed[0]?.count || 0,
      totalPitches: totalPitchCount,
      pitchTypeBreakdown: pitchTypePercentages,
      strikePercentage: strikePercentage[0]
        ? (Number(strikePercentage[0].strikes) / Number(strikePercentage[0].total)) * 100
        : 0,
      firstPitchStrikePercentage: firstPitchStrikes[0]
        ? (Number(firstPitchStrikes[0].strikes) / Number(firstPitchStrikes[0].total)) * 100
        : 0,
      strikeZoneData: strikeZoneData,
    };
  }

  async getSeasonStats(teamId: string, perspective: 'team' | 'opponent' = 'team'): Promise<any> {
    // Get all team players for roster comparison
    const teamRoster = await db
      .select({
        playerId: teamPlayers.playerId,
        playerName: teamPlayers.playerName
      })
      .from(teamPlayers)
      .where(eq(teamPlayers.teamId, teamId));
    
    // Create a set of team player names for efficient lookup
    const teamPlayerNames = new Set<string>();
    for (const player of teamRoster) {
      if (player.playerName) {
        teamPlayerNames.add(player.playerName.toLowerCase());
      }
      // Also add user names if linked to registered users
      if (player.playerId) {
        const user = await db.select({ firstName: users.firstName, lastName: users.lastName })
          .from(users)
          .where(eq(users.id, player.playerId))
          .limit(1);
        if (user[0]) {
          const fullName = `${user[0].firstName || ''} ${user[0].lastName || ''}`.trim();
          if (fullName) {
            teamPlayerNames.add(fullName.toLowerCase());
          }
        }
      }
    }

    // Get all completed games for the season
    const completedGames = await db
      .select({
        id: games.id,
        opponent: games.opponent,
        gameDate: games.gameDate,
        teamScore: games.teamScore,
        opponentScore: games.opponentScore,
        status: games.status
      })
      .from(games)
      .where(and(eq(games.teamId, teamId), eq(games.status, "completed")))
      .orderBy(desc(games.gameDate));

    // Calculate wins and losses
    let wins = 0;
    let losses = 0;
    for (const game of completedGames) {
      if (game.teamScore !== null && game.opponentScore !== null) {
        if (game.teamScore > game.opponentScore) {
          wins++;
        } else {
          losses++;
        }
      }
    }

    // Get season pitching stats based on perspective and roster
    let seasonPitchStats;
    const teamPlayerNamesArray = Array.from(teamPlayerNames);
    
    if (perspective === 'team') {
      // Team pitching: when team players (from roster) are pitching
      if (teamPlayerNamesArray.length > 0) {
        const placeholders = teamPlayerNamesArray.map(() => '?').join(',');
        seasonPitchStats = await db
          .select({
            totalPitches: count(),
            strikeCount: sum(sql`CASE 
              WHEN ${pitches.umpireCall} IN ('strike', 'called_strike', 'foul', 'in_play') THEN 1
              ELSE 0
            END`),
          })
          .from(pitches)
          .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
          .innerJoin(games, eq(atBats.gameId, games.id))
          .where(and(
            eq(games.teamId, teamId), 
            eq(games.status, "completed"),
            sql`LOWER(${atBats.pitcherName}) = ANY(${sql.raw(`ARRAY[${teamPlayerNamesArray.map(name => `'${name.replace(/'/g, "''")}'`).join(',')}]`)})`
          ));
      } else {
        // No team players, return empty stats
        seasonPitchStats = [{ totalPitches: 0, strikeCount: 0 }];
      }
    } else {
      // Opponent pitching: when pitchers are NOT in team roster
      if (teamPlayerNamesArray.length > 0) {
        seasonPitchStats = await db
          .select({
            totalPitches: count(),
            strikeCount: sum(sql`CASE 
              WHEN ${pitches.umpireCall} IN ('strike', 'called_strike', 'foul', 'in_play') THEN 1
              ELSE 0
            END`),
          })
          .from(pitches)
          .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
          .innerJoin(games, eq(atBats.gameId, games.id))
          .where(and(
            eq(games.teamId, teamId), 
            eq(games.status, "completed"),
            sql`${atBats.pitcherName} IS NOT NULL`,
            sql`LOWER(${atBats.pitcherName}) != ALL(${sql.raw(`ARRAY[${teamPlayerNamesArray.map(name => `'${name.replace(/'/g, "''")}'`).join(',')}]`)})`
          ));
      } else {
        // No team players defined, consider all as opponents
        seasonPitchStats = await db
          .select({
            totalPitches: count(),
            strikeCount: sum(sql`CASE 
              WHEN ${pitches.umpireCall} IN ('strike', 'called_strike', 'foul', 'in_play') THEN 1
              ELSE 0
            END`),
          })
          .from(pitches)
          .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
          .innerJoin(games, eq(atBats.gameId, games.id))
          .where(and(
            eq(games.teamId, teamId), 
            eq(games.status, "completed"),
            sql`${atBats.pitcherName} IS NOT NULL`
          ));
      }
    }

    // Get season batting outcomes based on perspective and roster
    let seasonOutcomes;
    if (perspective === 'team') {
      // Team batting: when team players (from roster) are batting
      if (teamPlayerNamesArray.length > 0) {
        seasonOutcomes = await db
          .select({
            outcome: atBats.result,
            count: count()
          })
          .from(atBats)
          .innerJoin(games, eq(atBats.gameId, games.id))
          .where(and(
            eq(games.teamId, teamId), 
            eq(games.status, "completed"), 
            sql`${atBats.result} IS NOT NULL`,
            sql`LOWER(${atBats.batterName}) = ANY(${sql.raw(`ARRAY[${teamPlayerNamesArray.map(name => `'${name.replace(/'/g, "''")}'`).join(',')}]`)})`
          ))
          .groupBy(atBats.result);
      } else {
        seasonOutcomes = [] as Array<{outcome: string | null; count: number}>;
      }
    } else {
      // Opponent batting: when batters are NOT in team roster
      if (teamPlayerNamesArray.length > 0) {
        seasonOutcomes = await db
          .select({
            outcome: atBats.result,
            count: count()
          })
          .from(atBats)
          .innerJoin(games, eq(atBats.gameId, games.id))
          .where(and(
            eq(games.teamId, teamId), 
            eq(games.status, "completed"), 
            sql`${atBats.result} IS NOT NULL`,
            sql`${atBats.batterName} IS NOT NULL`,
            sql`LOWER(${atBats.batterName}) != ALL(${sql.raw(`ARRAY[${teamPlayerNamesArray.map(name => `'${name.replace(/'/g, "''")}'`).join(',')}]`)})`
          ))
          .groupBy(atBats.result);
      } else {
        // No team players defined, consider all as opponents
        seasonOutcomes = await db
          .select({
            outcome: atBats.result,
            count: count()
          })
          .from(atBats)
          .innerJoin(games, eq(atBats.gameId, games.id))
          .where(and(
            eq(games.teamId, teamId), 
            eq(games.status, "completed"), 
            sql`${atBats.result} IS NOT NULL`,
            sql`${atBats.batterName} IS NOT NULL`
          ))
          .groupBy(atBats.result);
      }
    }

    // Get player stats based on perspective and roster
    let playerBattingStats;
    if (perspective === 'team') {
      // Team player batting stats: when team players (from roster) are batting
      if (teamPlayerNamesArray.length > 0) {
        playerBattingStats = await db
          .select({
            playerName: atBats.batterName,
            atBats: count(),
            hits: count(sql`CASE 
              WHEN ${atBats.result} IN ('single', 'double', 'triple', 'homerun') THEN 1 
              ELSE 0 
            END`),
            walks: count(sql`CASE WHEN ${atBats.result} = 'walk' THEN 1 ELSE 0 END`),
            strikeouts: count(sql`CASE WHEN ${atBats.result} = 'strikeout' THEN 1 ELSE 0 END`)
          })
          .from(atBats)
          .innerJoin(games, eq(atBats.gameId, games.id))
          .where(and(
            eq(games.teamId, teamId), 
            eq(games.status, "completed"),
            sql`LOWER(${atBats.batterName}) = ANY(${sql.raw(`ARRAY[${teamPlayerNamesArray.map(name => `'${name.replace(/'/g, "''")}'`).join(',')}]`)})`
          ))
          .groupBy(atBats.batterName);
      } else {
        playerBattingStats = [] as Array<{playerName: string | null; atBats: number; hits: number; walks: number; strikeouts: number}>;
      }
    } else {
      // Opponent player batting stats: when opponents are batting (not in team roster)
      if (teamPlayerNamesArray.length > 0) {
        playerBattingStats = await db
          .select({
            playerName: atBats.batterName,
            atBats: count(),
            hits: count(sql`CASE 
              WHEN ${atBats.result} IN ('single', 'double', 'triple', 'homerun') THEN 1 
              ELSE 0 
            END`),
            walks: count(sql`CASE WHEN ${atBats.result} = 'walk' THEN 1 ELSE 0 END`),
            strikeouts: count(sql`CASE WHEN ${atBats.result} = 'strikeout' THEN 1 ELSE 0 END`)
          })
          .from(atBats)
          .innerJoin(games, eq(atBats.gameId, games.id))
          .where(and(
            eq(games.teamId, teamId), 
            eq(games.status, "completed"),
            sql`${atBats.batterName} IS NOT NULL`,
            sql`LOWER(${atBats.batterName}) != ALL(${sql.raw(`ARRAY[${teamPlayerNamesArray.map(name => `'${name.replace(/'/g, "''")}'`).join(',')}]`)})`
          ))
          .groupBy(atBats.batterName);
      } else {
        // No team players defined, consider all as opponents
        playerBattingStats = await db
          .select({
            playerName: atBats.batterName,
            atBats: count(),
            hits: count(sql`CASE 
              WHEN ${atBats.result} IN ('single', 'double', 'triple', 'homerun') THEN 1 
              ELSE 0 
            END`),
            walks: count(sql`CASE WHEN ${atBats.result} = 'walk' THEN 1 ELSE 0 END`),
            strikeouts: count(sql`CASE WHEN ${atBats.result} = 'strikeout' THEN 1 ELSE 0 END`)
          })
          .from(atBats)
          .innerJoin(games, eq(atBats.gameId, games.id))
          .where(and(
            eq(games.teamId, teamId), 
            eq(games.status, "completed"),
            sql`${atBats.batterName} IS NOT NULL`
          ))
          .groupBy(atBats.batterName);
      }
    }

    // Calculate batting averages for players
    const playerBattingAverages = playerBattingStats.map(player => ({
      ...player,
      battingAverage: Number(player.atBats) > 0 ? Number(player.hits) / Number(player.atBats) : 0,
      onBasePercentage: Number(player.atBats) > 0 
        ? (Number(player.hits) + Number(player.walks)) / Number(player.atBats) 
        : 0
    }));

    // Get pitch type breakdown based on perspective and roster
    let seasonPitchTypes;
    if (perspective === 'team') {
      // Team pitch types: when team players (from roster) are pitching
      if (teamPlayerNamesArray.length > 0) {
        seasonPitchTypes = await db
          .select({
            pitchType: pitches.pitchType,
            count: count()
          })
          .from(pitches)
          .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
          .innerJoin(games, eq(atBats.gameId, games.id))
          .where(and(
            eq(games.teamId, teamId), 
            eq(games.status, "completed"),
            sql`LOWER(${atBats.pitcherName}) = ANY(${sql.raw(`ARRAY[${teamPlayerNamesArray.map(name => `'${name.replace(/'/g, "''")}'`).join(',')}]`)})`
          ))
          .groupBy(pitches.pitchType);
      } else {
        seasonPitchTypes = [] as Array<{pitchType: string; count: number}>;
      }
    } else {
      // Opponent pitch types: when opponents (not in team roster) are pitching
      if (teamPlayerNamesArray.length > 0) {
        seasonPitchTypes = await db
          .select({
            pitchType: pitches.pitchType,
            count: count()
          })
          .from(pitches)
          .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
          .innerJoin(games, eq(atBats.gameId, games.id))
          .where(and(
            eq(games.teamId, teamId), 
            eq(games.status, "completed"),
            sql`${atBats.pitcherName} IS NOT NULL`,
            sql`LOWER(${atBats.pitcherName}) != ALL(${sql.raw(`ARRAY[${teamPlayerNamesArray.map(name => `'${name.replace(/'/g, "''")}'`).join(',')}]`)})`
          ))
          .groupBy(pitches.pitchType);
      } else {
        // No team players defined, consider all as opponents
        seasonPitchTypes = await db
          .select({
            pitchType: pitches.pitchType,
            count: count()
          })
          .from(pitches)
          .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
          .innerJoin(games, eq(atBats.gameId, games.id))
          .where(and(
            eq(games.teamId, teamId), 
            eq(games.status, "completed"),
            sql`${atBats.pitcherName} IS NOT NULL`
          ))
          .groupBy(pitches.pitchType);
      }
    }

    // Calculate percentages
    const totalPitches = Number(seasonPitchStats[0]?.totalPitches || 0);
    const totalStrikes = Number(seasonPitchStats[0]?.strikeCount || 0);
    const strikePercentage = totalPitches > 0 ? (totalStrikes / totalPitches) * 100 : 0;

    // Format outcome statistics
    const outcomeStats = seasonOutcomes.reduce((acc, outcome) => {
      if (outcome.outcome) {
        acc[outcome.outcome] = Number(outcome.count);
      }
      return acc;
    }, {} as Record<string, number>);

    return {
      // Season summary
      totalGames: completedGames.length,
      wins,
      losses,
      winPercentage: completedGames.length > 0 ? (wins / completedGames.length) * 100 : 0,
      
      // Game results
      gameResults: completedGames,
      
      // Pitching stats
      seasonPitching: {
        totalPitches,
        strikePercentage: Math.round(strikePercentage * 10) / 10,
        pitchTypeBreakdown: seasonPitchTypes.reduce((acc, pitch) => {
          acc[pitch.pitchType] = Number(pitch.count);
          return acc;
        }, {} as Record<string, number>)
      },
      
      // Batting stats
      seasonBatting: {
        outcomeStats,
        playerStats: playerBattingAverages
      }
    };
  }

  async getLiveGameStats(gameId: string): Promise<any> {
    const totalPitches = await db
      .select({ count: count() })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .where(eq(atBats.gameId, gameId));

    const pitchTypeBreakdown = await db
      .select({
        pitchType: pitches.pitchType,
        count: count(),
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .where(eq(atBats.gameId, gameId))
      .groupBy(pitches.pitchType);

    const strikePercentage = await db
      .select({
        strikes: sum(sql`CASE 
          WHEN ${pitches.umpireCall} IN ('called_strike', 'strike', 'foul') THEN 1
          ELSE 0
        END`),
        total: count(),
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .where(eq(atBats.gameId, gameId));

    const firstPitchStrikes = await db
      .select({
        strikes: sum(sql`CASE 
          WHEN ${pitches.umpireCall} IN ('called_strike', 'strike', 'foul') THEN 1
          ELSE 0
        END`),
        total: count(),
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .where(and(eq(atBats.gameId, gameId), eq(pitches.pitchNumber, 1)));

    // Get strike zone data for heatmap
    const strikeZoneData = await db
      .select({
        zone: pitches.location,
        count: count(),
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .where(eq(atBats.gameId, gameId))
      .groupBy(pitches.location);

    // Calculate pitch type percentages
    const totalPitchCount = Number(totalPitches[0]?.count || 0);
    const pitchTypePercentages = pitchTypeBreakdown.reduce((acc, item) => {
      const percentage = totalPitchCount > 0 ? (Number(item.count) / totalPitchCount) * 100 : 0;
      acc[item.pitchType] = Math.round(percentage);
      return acc;
    }, {} as Record<string, number>);

    // Get swing & miss breakdown by pitch type
    const swingMissBreakdown = await db
      .select({
        pitchType: pitches.pitchType,
        count: count(),
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .where(and(eq(atBats.gameId, gameId), eq(pitches.umpireCall, 'strike')))
      .groupBy(pitches.pitchType);

    // Calculate swing & miss percentages
    const totalSwingMiss = swingMissBreakdown.reduce((sum, item) => sum + Number(item.count), 0);
    const swingMissPercentages = swingMissBreakdown.reduce((acc, item) => {
      const percentage = totalSwingMiss > 0 ? (Number(item.count) / totalSwingMiss) * 100 : 0;
      acc[item.pitchType] = Math.round(percentage);
      return acc;
    }, {} as Record<string, number>);

    // Calculate strike percentage by pitch type for individual pitch effectiveness
    const pitchTypeEffectiveness = await db
      .select({
        pitchType: pitches.pitchType,
        totalCount: count(),
        strikes: sum(sql`CASE 
          WHEN ${pitches.umpireCall} IN ('called_strike', 'strike', 'foul', 'in_play') THEN 1
          ELSE 0
        END`),
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .where(eq(atBats.gameId, gameId))
      .groupBy(pitches.pitchType);

    // Calculate BAA (Batting Average Against) by final pitch type of each at-bat
    const batResults = await db
      .select({
        finalPitchType: sql`(
          SELECT ${pitches.pitchType} 
          FROM ${pitches} 
          WHERE ${pitches.atBatId} = ${atBats.id} 
          ORDER BY ${pitches.pitchNumber} DESC 
          LIMIT 1
        )`,
        result: atBats.result,
      })
      .from(atBats)
      .where(and(
        eq(atBats.gameId, gameId),
        sql`${atBats.result} IS NOT NULL`
      ));

    // Calculate BAA for each pitch type
    const pitchTypeBAAStats = batResults.reduce((acc, bat) => {
      const pitchType = bat.finalPitchType as string;
      const result = bat.result as string;
      
      if (!pitchType) return acc;
      
      if (!acc[pitchType]) {
        acc[pitchType] = { hits: 0, validAtBats: 0 };
      }
      
      // Define what counts as hits and what excludes from BA (using abbreviated codes)
      const hitResults = ['1B', '2B', '3B', 'HR'];
      const excludeFromBA = ['BB', 'HBP', 'SF', 'SH'];
      
      // Only count valid at-bats (exclude walks, HBP, sacrifices)
      if (!excludeFromBA.includes(result)) {
        acc[pitchType].validAtBats += 1;
        
        // Count hits
        if (hitResults.includes(result)) {
          acc[pitchType].hits += 1;
        }
      }
      
      return acc;
    }, {} as Record<string, { hits: number; validAtBats: number }>);

    // Calculate effectiveness percentages by pitch type
    const pitchTypeStrikeRates = pitchTypeEffectiveness.reduce((acc, item) => {
      const strikePercentage = Number(item.totalCount) > 0 ? 
        (Number(item.strikes) / Number(item.totalCount)) * 100 : 0;
      
      // Calculate BAA for this pitch type
      const baaStats = pitchTypeBAAStats[item.pitchType] || { hits: 0, validAtBats: 0 };
      const battingAvgAgainst = baaStats.validAtBats > 0 ? 
        baaStats.hits / baaStats.validAtBats : 0;
      
      acc[item.pitchType] = {
        strikePercentage: Math.round(strikePercentage * 10) / 10, // Round to 1 decimal place
        battingAvgAgainst: Math.round(battingAvgAgainst * 1000) / 1000 // Round to 3 decimal places
      };
      return acc;
    }, {} as Record<string, any>);

    // Get hitter vs pitcher matchups
    const hitterVsPitcherStats = await this.getHitterVsPitcherStats(gameId);
    
    // Get pitch sequences
    const pitchSequences = await this.getPitchSequences(gameId);

    return {
      gamesPlayed: 1, // Current live game
      totalPitches: totalPitchCount,
      pitchTypeBreakdown: pitchTypePercentages,
      swingMissBreakdown: swingMissPercentages,
      pitchTypeEffectiveness: pitchTypeStrikeRates, // Add individual pitch type effectiveness
      strikePercentage: strikePercentage[0]
        ? (Number(strikePercentage[0].strikes) / Number(strikePercentage[0].total)) * 100
        : 0,
      firstPitchStrikePercentage: firstPitchStrikes[0]
        ? (Number(firstPitchStrikes[0].strikes) / Number(firstPitchStrikes[0].total)) * 100
        : 0,
      strikeZoneData: strikeZoneData,
      hitterVsPitcherStats: hitterVsPitcherStats,
      pitchSequences: pitchSequences,
    };
  }

  async getHitterVsPitcherStats(gameId: string): Promise<any[]> {
    const matchups = await db
      .select({
        batterId: atBats.batterId,
        batterName: atBats.batterName,
        pitcherId: atBats.pitcherId,
        pitcherName: atBats.pitcherName,
        result: atBats.result,
        totalPitches: count(pitches.id),
        strikes: sum(sql`CASE WHEN ${pitches.umpireCall} IN ('strike', 'called_strike', 'foul') THEN 1 ELSE 0 END`),
        balls: count(sql`CASE WHEN ${pitches.umpireCall} = 'ball' THEN 1 END`),
        fouls: count(sql`CASE WHEN ${pitches.umpireCall} = 'foul' THEN 1 END`),
      })
      .from(atBats)
      .leftJoin(pitches, eq(pitches.atBatId, atBats.id))
      .where(eq(atBats.gameId, gameId))
      .groupBy(
        atBats.batterId,
        atBats.batterName,
        atBats.pitcherId,
        atBats.pitcherName,
        atBats.result
      )
      .orderBy(atBats.batterName, atBats.pitcherName);

    // Group by batter-pitcher combinations
    const grouped = matchups.reduce((acc, matchup) => {
      const batterKey = matchup.batterName || `Batter ${matchup.batterId}`;
      const pitcherKey = matchup.pitcherName || `Pitcher ${matchup.pitcherId}`;
      const key = `${batterKey} vs ${pitcherKey}`;
      
      if (!acc[key]) {
        acc[key] = {
          batter: batterKey,
          pitcher: pitcherKey,
          atBats: 0,
          hits: 0,
          strikeouts: 0,
          walks: 0,
          totalPitches: 0,
          strikes: 0,
          balls: 0,
          fouls: 0,
        };
      }
      
      acc[key].atBats += 1;
      acc[key].totalPitches += Number(matchup.totalPitches);
      acc[key].strikes += Number(matchup.strikes);
      acc[key].balls += Number(matchup.balls);
      acc[key].fouls += Number(matchup.fouls);
      
      // Count results
      if (matchup.result?.includes('single') || matchup.result?.includes('double') || 
          matchup.result?.includes('triple') || matchup.result?.includes('home_run')) {
        acc[key].hits += 1;
      }
      if (matchup.result === 'strikeout') {
        acc[key].strikeouts += 1;
      }
      if (matchup.result === 'walk') {
        acc[key].walks += 1;
      }
      
      return acc;
    }, {} as Record<string, any>);

    return Object.values(grouped);
  }

  async getPitchSequences(gameId: string): Promise<any> {
    const atBatsWithPitches = await db
      .select({
        atBatId: atBats.id,
        batterId: atBats.batterId,
        batterName: atBats.batterName,
        pitcherId: atBats.pitcherId,
        pitcherName: atBats.pitcherName,
        inning: atBats.inning,
        halfInning: atBats.halfInning,
        result: atBats.result,
        pitchNumber: pitches.pitchNumber,
        pitchType: pitches.pitchType,
        velocity: pitches.velocity,
        location: pitches.location,
        umpireCall: pitches.umpireCall,
        pitchResult: pitches.result,
      })
      .from(atBats)
      .leftJoin(pitches, eq(pitches.atBatId, atBats.id))
      .where(eq(atBats.gameId, gameId))
      .orderBy(atBats.createdAt, pitches.pitchNumber);

    // Group by at-bat
    const atBatGroups = atBatsWithPitches.reduce((acc, row) => {
      if (!acc[row.atBatId]) {
        acc[row.atBatId] = {
          atBatId: row.atBatId,
          batter: row.batterName || `Batter ${row.batterId}`,
          pitcher: row.pitcherName || `Pitcher ${row.pitcherId}`,
          inning: row.inning,
          halfInning: row.halfInning,
          result: row.result,
          pitches: [],
        };
      }
      
      if (row.pitchNumber) {
        acc[row.atBatId].pitches.push({
          pitchNumber: row.pitchNumber,
          pitchType: row.pitchType,
          velocity: row.velocity ? Number(row.velocity) : null,
          location: row.location,
          umpireCall: row.umpireCall,
          result: row.pitchResult,
        });
      }
      
      return acc;
    }, {} as Record<string, any>);

    const sequences = Object.values(atBatGroups);
    
    // Separate into team hitters vs opponent pitchers and team pitchers vs opponent hitters
    // Assuming team players have batterId/pitcherId and opponents have names only
    const teamHitterSequences = sequences.filter(seq => 
      seq.halfInning === 'bottom' // Team batting
    );
    
    const teamPitcherSequences = sequences.filter(seq => 
      seq.halfInning === 'top' // Team pitching
    );

    // Group ALL pitcher sequences by individual pitcher for scouting (both team and opponent pitchers)
    const pitcherStats: Record<string, any> = {};
    
    // Analyze both team pitchers and opponent pitchers
    [...teamPitcherSequences, ...teamHitterSequences].forEach(seq => {
      const pitcherName = seq.pitcher;
      if (!pitcherStats[pitcherName]) {
        pitcherStats[pitcherName] = {
          pitcherName: pitcherName,
          atBats: [],
          totalPitches: 0,
          strikes: 0,
          balls: 0,
          firstPitchStrikes: 0,
          totalFirstPitches: 0,
          pitchTypes: {} as Record<string, number>,
          zones: {} as Record<string, number>,
          countStrategies: {
            '0-0': {} as Record<string, number>,
            '0-1': {} as Record<string, number>, 
            '0-2': {} as Record<string, number>,
            '1-0': {} as Record<string, number>,
            '1-1': {} as Record<string, number>,
            '1-2': {} as Record<string, number>,
            '2-0': {} as Record<string, number>,
            '2-1': {} as Record<string, number>,
            '2-2': {} as Record<string, number>,
            '3-0': {} as Record<string, number>,
            '3-1': {} as Record<string, number>,
            '3-2': {} as Record<string, number>
          }
        };
      }

      const pitcher = pitcherStats[pitcherName];
      pitcher.atBats.push(seq);
      
      // Analyze each at-bat for this pitcher
      let balls = 0, strikes = 0;
      seq.pitches.forEach((pitch: any, index: number) => {
        pitcher.totalPitches++;
        
        // Track pitch types
        pitcher.pitchTypes[pitch.pitchType] = (pitcher.pitchTypes[pitch.pitchType] || 0) + 1;
        
        // Track zones
        if (pitch.location) {
          pitcher.zones[pitch.location] = (pitcher.zones[pitch.location] || 0) + 1;
        }
        
        // Track count strategies (before the pitch changes the count)
        const count = `${balls}-${strikes}`;
        if (pitcher.countStrategies[count]) {
          pitcher.countStrategies[count][pitch.pitchType] = (pitcher.countStrategies[count][pitch.pitchType] || 0) + 1;
        }
        
        // Count strikes/balls
        if (pitch.umpireCall === 'ball') {
          pitcher.balls++;
          balls++;
        } else if (pitch.umpireCall === 'called_strike' || pitch.umpireCall === 'strike' || pitch.umpireCall === 'foul' || pitch.umpireCall === 'in_play') {
          pitcher.strikes++;
          if (pitch.umpireCall !== 'foul' || strikes < 2) {
            strikes++;
          }
        }
        
        // First pitch analysis
        if (index === 0) {
          pitcher.totalFirstPitches++;
          if (pitch.umpireCall === 'called_strike' || pitch.umpireCall === 'strike' || pitch.umpireCall === 'foul' || pitch.umpireCall === 'in_play') {
            pitcher.firstPitchStrikes++;
          }
        }
      });
    });

    return {
      teamHitters: teamHitterSequences,
      teamPitchers: teamPitcherSequences,
      pitcherStats: Object.values(pitcherStats),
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

  // Practice Session operations
  async createPracticeSession(practiceSession: InsertPracticeSession): Promise<PracticeSession> {
    const [newPracticeSession] = await db.insert(practiceSessions).values(practiceSession).returning();
    return newPracticeSession;
  }

  async getPracticeSessionsByTeam(teamId: string): Promise<PracticeSession[]> {
    return await db.select().from(practiceSessions).where(eq(practiceSessions.teamId, teamId)).orderBy(desc(practiceSessions.sessionDate));
  }

  async getPracticeSession(id: string): Promise<PracticeSession | undefined> {
    const [practiceSession] = await db.select().from(practiceSessions).where(eq(practiceSessions.id, id));
    return practiceSession;
  }

  async updatePracticeSession(id: string, updates: Partial<PracticeSession>): Promise<PracticeSession> {
    const [updatedPracticeSession] = await db
      .update(practiceSessions)
      .set(updates)
      .where(eq(practiceSessions.id, id))
      .returning();
    return updatedPracticeSession;
  }

  async deletePracticeSession(id: string): Promise<void> {
    await db.delete(practiceSessions).where(eq(practiceSessions.id, id));
  }

  async getActivePracticeSessions(teamId: string): Promise<PracticeSession[]> {
    return await db.select().from(practiceSessions).where(
      and(eq(practiceSessions.teamId, teamId), eq(practiceSessions.status, "active"))
    ).orderBy(desc(practiceSessions.sessionDate));
  }

  // Practice At-Bat operations
  async createPracticeAtBat(practiceAtBat: InsertPracticeAtBat): Promise<PracticeAtBat> {
    const [newPracticeAtBat] = await db.insert(practiceAtBats).values(practiceAtBat).returning();
    return newPracticeAtBat;
  }

  async getPracticeAtBatsBySession(practiceSessionId: string): Promise<PracticeAtBat[]> {
    return await db.select().from(practiceAtBats).where(eq(practiceAtBats.practiceSessionId, practiceSessionId)).orderBy(desc(practiceAtBats.createdAt));
  }

  async updatePracticeAtBat(id: string, updates: Partial<PracticeAtBat>): Promise<PracticeAtBat> {
    const [updatedPracticeAtBat] = await db
      .update(practiceAtBats)
      .set(updates)
      .where(eq(practiceAtBats.id, id))
      .returning();
    return updatedPracticeAtBat;
  }

  // Practice Pitch operations
  async createPracticePitch(practicePitch: InsertPracticePitch): Promise<PracticePitch> {
    const [newPracticePitch] = await db.insert(practicePitches).values(practicePitch).returning();
    return newPracticePitch;
  }

  async getPracticePitchesByAtBat(practiceAtBatId: string): Promise<PracticePitch[]> {
    return await db.select().from(practicePitches).where(eq(practicePitches.practiceAtBatId, practiceAtBatId)).orderBy(practicePitches.pitchNumber);
  }

  async getPracticePitchesBySession(practiceSessionId: string): Promise<PracticePitch[]> {
    return await db
      .select({
        id: practicePitches.id,
        practiceAtBatId: practicePitches.practiceAtBatId,
        pitchNumber: practicePitches.pitchNumber,
        pitchType: practicePitches.pitchType,
        velocity: practicePitches.velocity,
        location: practicePitches.location,
        umpireCall: practicePitches.umpireCall,
        result: practicePitches.result,
        quality: practicePitches.quality,
        notes: practicePitches.notes,
        createdAt: practicePitches.createdAt,
      })
      .from(practicePitches)
      .innerJoin(practiceAtBats, eq(practicePitches.practiceAtBatId, practiceAtBats.id))
      .where(eq(practiceAtBats.practiceSessionId, practiceSessionId))
      .orderBy(practiceAtBats.createdAt, practicePitches.pitchNumber);
  }

  // Pitch Effectiveness Analysis
  async getPitchEffectivenessAnalysis(teamId: string, playerId?: string, perspective: 'team' | 'opponent' = 'team'): Promise<any> {
    // Get all team players for roster comparison
    const teamRoster = await db
      .select({
        playerId: teamPlayers.playerId,
        playerName: teamPlayers.playerName
      })
      .from(teamPlayers)
      .where(eq(teamPlayers.teamId, teamId));
    
    // Create a set of team player names for efficient lookup
    const teamPlayerNames = new Set<string>();
    for (const player of teamRoster) {
      if (player.playerName) {
        teamPlayerNames.add(player.playerName.toLowerCase());
      }
      // Also add user names if linked to registered users
      if (player.playerId) {
        const user = await db.select({ firstName: users.firstName, lastName: users.lastName })
          .from(users)
          .where(eq(users.id, player.playerId))
          .limit(1);
        if (user[0]) {
          const fullName = `${user[0].firstName || ''} ${user[0].lastName || ''}`.trim();
          if (fullName) {
            teamPlayerNames.add(fullName.toLowerCase());
          }
        }
      }
    }
    
    const teamPlayerNamesArray = Array.from(teamPlayerNames);

    // Get practice data based on perspective
    let practiceWhereConditions = [eq(practiceSessions.teamId, teamId)];
    if (playerId) {
      practiceWhereConditions.push(eq(practiceAtBats.pitcherId, playerId));
    }
    // For opponent perspective, we don't include practice data as it's only for team players
    if (perspective === 'opponent') {
      practiceWhereConditions.push(sql`false`); // Skip practice data for opponents
    }

    const practiceData = await db
      .select({
        pitchType: practicePitches.pitchType,
        umpireCall: practicePitches.umpireCall,
        quality: practicePitches.quality,
        velocity: practicePitches.velocity,
        location: practicePitches.location,
        pitcherId: practiceAtBats.pitcherId,
        pitcherName: practiceAtBats.pitcherName,
        source: sql<string>`'practice'`.as('source'),
      })
      .from(practicePitches)
      .innerJoin(practiceAtBats, eq(practicePitches.practiceAtBatId, practiceAtBats.id))
      .innerJoin(practiceSessions, eq(practiceAtBats.practiceSessionId, practiceSessions.id))
      .where(and(...practiceWhereConditions));

    // Get game data for BAA calculation based on perspective and roster
    let gameWhereConditions = [eq(games.teamId, teamId)];
    if (playerId) {
      gameWhereConditions.push(eq(atBats.pitcherId, playerId));
    }
    
    // Filter based on perspective using roster
    if (perspective === 'team') {
      // Team perspective: when team players (from roster) are pitching
      if (teamPlayerNamesArray.length > 0) {
        gameWhereConditions.push(
          sql`LOWER(${atBats.pitcherName}) = ANY(${sql.raw(`ARRAY[${teamPlayerNamesArray.map(name => `'${name.replace(/'/g, "''")}'`).join(',')}]`)})`
        );
      } else {
        // No team players, skip game data
        gameWhereConditions.push(sql`false`);
      }
    } else {
      // Opponent perspective: when opponents (not in roster) are batting against our pitching
      if (teamPlayerNamesArray.length > 0) {
        gameWhereConditions.push(
          sql`${atBats.batterName} IS NOT NULL`,
          sql`LOWER(${atBats.batterName}) != ALL(${sql.raw(`ARRAY[${teamPlayerNamesArray.map(name => `'${name.replace(/'/g, "''")}'`).join(',')}]`)})`
        );
      } else {
        // No team players defined, consider all as opponents
        gameWhereConditions.push(sql`${atBats.batterName} IS NOT NULL`);
      }
    }

    const gameData = await db
      .select({
        pitchType: pitches.pitchType,
        umpireCall: pitches.umpireCall,
        quality: sql<string>`null`.as('quality'),
        velocity: pitches.velocity,
        location: pitches.location,
        pitcherId: atBats.pitcherId,
        pitcherName: atBats.pitcherName,
        source: sql<string>`'game'`.as('source'),
        atBatResult: atBats.result,
      })
      .from(pitches)
      .innerJoin(atBats, eq(pitches.atBatId, atBats.id))
      .innerJoin(games, eq(atBats.gameId, games.id))
      .where(and(...gameWhereConditions));

    // Combine practice and game data
    const allPitches = [...practiceData, ...gameData];

    // Group and analyze the data
    const analysis: any = {};
    
    allPitches.forEach((pitch: any) => {
      const playerKey = pitch.pitcherId || pitch.pitcherName || 'Unknown';
      
      if (!analysis[playerKey]) {
        analysis[playerKey] = {
          playerId: pitch.pitcherId,
          playerName: pitch.pitcherName,
          totalPitches: 0,
          pitchTypes: {},
          overallStats: {
            strikePercentage: 0,
            averageVelocity: 0,
            qualityDistribution: { excellent: 0, good: 0, average: 0, needs_work: 0 },
          },
          gameAtBats: [], // Store at-bat results for BAA calculation
        };
      }

      const playerAnalysis = analysis[playerKey];
      playerAnalysis.totalPitches++;

      // Track by pitch type
      const pitchType = pitch.pitchType;
      if (!playerAnalysis.pitchTypes[pitchType]) {
        playerAnalysis.pitchTypes[pitchType] = {
          count: 0,
          strikes: 0,
          balls: 0,
          fouls: 0,
          inPlay: 0,
          strikePercentage: 0,
          averageVelocity: 0,
          velocities: [],
          qualityDistribution: { excellent: 0, good: 0, average: 0, needs_work: 0 },
          effectivenessScore: 0,
          gameAtBats: [], // Track at-bat results for this pitch type
          battingAvgAgainst: 0
        };
      }

      const pitchAnalysis = playerAnalysis.pitchTypes[pitchType];
      pitchAnalysis.count++;

      // Track calls
      switch (pitch.umpireCall) {
        case 'strike':
        case 'called_strike':
          pitchAnalysis.strikes++;
          break;
        case 'ball':
          pitchAnalysis.balls++;
          break;
        case 'foul':
          pitchAnalysis.fouls++;
          break;
        case 'in_play':
          pitchAnalysis.inPlay++;
          break;
      }

      // Track velocity
      if (pitch.velocity) {
        pitchAnalysis.velocities.push(parseFloat(pitch.velocity));
      }

      // Track quality (only for practice pitches)
      if (pitch.quality) {
        pitchAnalysis.qualityDistribution[pitch.quality]++;
        playerAnalysis.overallStats.qualityDistribution[pitch.quality]++;
      }

      // Track at-bat results for BAA calculation (only for game pitches)
      if (pitch.source === 'game' && pitch.atBatResult) {
        pitchAnalysis.gameAtBats.push(pitch.atBatResult);
        playerAnalysis.gameAtBats.push(pitch.atBatResult);
      }
    });

    // Calculate final stats for each player and pitch type
    Object.values(analysis).forEach((playerData: any) => {
      let totalStrikes = 0;
      let totalPitches = 0;
      let totalVelocity = 0;
      let velocityCount = 0;

      Object.entries(playerData.pitchTypes).forEach(([pitchType, pitchData]: [string, any]) => {
        // Calculate strike percentage (strikes + fouls are considered effective)
        const effectivePitches = pitchData.strikes + pitchData.fouls + pitchData.inPlay;
        pitchData.strikePercentage = Math.round((effectivePitches / pitchData.count) * 100);
        
        // Calculate average velocity
        if (pitchData.velocities.length > 0) {
          pitchData.averageVelocity = Math.round(
            pitchData.velocities.reduce((a: number, b: number) => a + b, 0) / pitchData.velocities.length
          );
        }

        // Calculate effectiveness score (strike % + quality bonus)
        const qualityBonus = (
          pitchData.qualityDistribution.excellent * 3 +
          pitchData.qualityDistribution.good * 2 +
          pitchData.qualityDistribution.average * 1
        ) / pitchData.count;
        
        pitchData.effectivenessScore = Math.round(pitchData.strikePercentage + qualityBonus);

        // Calculate batting average against for this pitch type
        const hitResults = ['single', 'double', 'triple', 'homerun']; // Fixed: 'homerun' not 'home_run'
        const excludeFromBA = ['walk', 'hit_by_pitch', 'sacrifice_fly', 'sacrifice_bunt'];
        
        const validAtBats = pitchData.gameAtBats.filter((result: string) => 
          result && !excludeFromBA.includes(result)
        );
        const hits = pitchData.gameAtBats.filter((result: string) => 
          result && hitResults.includes(result)
        );
        
        pitchData.battingAvgAgainst = validAtBats.length > 0 ? 
          hits.length / validAtBats.length : 0;


        // Aggregate for overall stats
        totalStrikes += effectivePitches;
        totalPitches += pitchData.count;
        if (pitchData.velocities.length > 0) {
          totalVelocity += pitchData.averageVelocity * pitchData.velocities.length;
          velocityCount += pitchData.velocities.length;
        }
      });

      // Calculate overall player stats
      playerData.overallStats.strikePercentage = Math.round((totalStrikes / totalPitches) * 100);
      playerData.overallStats.averageVelocity = velocityCount > 0 ? Math.round(totalVelocity / velocityCount) : 0;
    });

    return analysis;
  }

  async getPlayerPitchEffectiveness(teamId: string, playerId: string): Promise<any> {
    return this.getPitchEffectivenessAnalysis(teamId, playerId);
  }

  async getPracticeSessionStats(practiceSessionId: string): Promise<any> {
    const totalPitches = await db
      .select({ count: count() })
      .from(practicePitches)
      .innerJoin(practiceAtBats, eq(practicePitches.practiceAtBatId, practiceAtBats.id))
      .where(eq(practiceAtBats.practiceSessionId, practiceSessionId));

    const pitchTypeBreakdown = await db
      .select({
        pitchType: practicePitches.pitchType,
        count: count(),
      })
      .from(practicePitches)
      .innerJoin(practiceAtBats, eq(practicePitches.practiceAtBatId, practiceAtBats.id))
      .where(eq(practiceAtBats.practiceSessionId, practiceSessionId))
      .groupBy(practicePitches.pitchType);

    const strikePercentage = await db
      .select({
        strikes: sum(sql`CASE 
          WHEN ${practicePitches.umpireCall} IN ('strike', 'called_strike', 'foul') THEN 1
          ELSE 0
        END`),
        total: count(),
      })
      .from(practicePitches)
      .innerJoin(practiceAtBats, eq(practicePitches.practiceAtBatId, practiceAtBats.id))
      .where(eq(practiceAtBats.practiceSessionId, practiceSessionId));

    const qualityBreakdown = await db
      .select({
        quality: practicePitches.quality,
        count: count(),
      })
      .from(practicePitches)
      .innerJoin(practiceAtBats, eq(practicePitches.practiceAtBatId, practiceAtBats.id))
      .where(and(
        eq(practiceAtBats.practiceSessionId, practiceSessionId),
        sql`${practicePitches.quality} IS NOT NULL`
      ))
      .groupBy(practicePitches.quality);

    // Get pitcher stats
    const pitcherStats = await db
      .select({
        pitcher: practiceAtBats.pitcherName,
        pitches: count(),
        strikes: sum(sql`CASE 
          WHEN ${practicePitches.umpireCall} IN ('strike', 'called_strike', 'foul') THEN 1
          ELSE 0
        END`),
        avgVelocity: avg(practicePitches.velocity),
      })
      .from(practicePitches)
      .innerJoin(practiceAtBats, eq(practicePitches.practiceAtBatId, practiceAtBats.id))
      .where(eq(practiceAtBats.practiceSessionId, practiceSessionId))
      .groupBy(practiceAtBats.pitcherName);

    const totalPitchCount = Number(totalPitches[0]?.count || 0);
    const pitchTypePercentages = pitchTypeBreakdown.reduce((acc, item) => {
      const percentage = totalPitchCount > 0 ? (Number(item.count) / totalPitchCount) * 100 : 0;
      acc[item.pitchType] = Number(item.count);
      return acc;
    }, {} as Record<string, number>);

    // Process pitcher stats
    const processedPitcherStats = pitcherStats.reduce((acc, pitcher) => {
      const pitchCount = Number(pitcher.pitches);
      const strikeCount = Number(pitcher.strikes);
      const strikePercentage = pitchCount > 0 ? (strikeCount / pitchCount) * 100 : 0;
      
      acc[pitcher.pitcher || 'Unknown'] = {
        pitches: pitchCount,
        strikes: strikeCount,
        strikePercentage: strikePercentage,
        avgVelocity: pitcher.avgVelocity ? Number(pitcher.avgVelocity) : null,
      };
      return acc;
    }, {} as Record<string, any>);

    return {
      totalPitches: totalPitchCount,
      pitchTypeBreakdown: pitchTypePercentages,
      strikePercentage: strikePercentage[0]
        ? (Number(strikePercentage[0].strikes) / Number(strikePercentage[0].total)) * 100
        : 0,
      avgVelocity: pitcherStats.length > 0 ? 
        pitcherStats.reduce((sum, p) => sum + (Number(p.avgVelocity) || 0), 0) / pitcherStats.filter(p => p.avgVelocity).length : null,
      pitcherStats: processedPitcherStats,
      qualityBreakdown: qualityBreakdown.reduce((acc, item) => {
        acc[item.quality || 'unrated'] = Number(item.count);
        return acc;
      }, {} as Record<string, number>),
    };
  }

  // Password reset operations
  async createPasswordResetToken(data: InsertPasswordResetToken): Promise<PasswordResetToken> {
    const [token] = await db
      .insert(passwordResetTokens)
      .values(data)
      .returning();
    return token;
  }

  async getPasswordResetToken(token: string): Promise<PasswordResetToken | undefined> {
    const [resetToken] = await db
      .select()
      .from(passwordResetTokens)
      .where(eq(passwordResetTokens.token, token));
    return resetToken;
  }

  async markPasswordResetTokenAsUsed(tokenId: string): Promise<void> {
    await db
      .update(passwordResetTokens)
      .set({ usedAt: new Date() })
      .where(eq(passwordResetTokens.id, tokenId));
  }

  async cleanExpiredPasswordResetTokens(): Promise<void> {
    await db
      .delete(passwordResetTokens)
      .where(sql`${passwordResetTokens.expiresAt} < NOW()`);
  }

  async updateUserPassword(userId: string, passwordHash: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({
        passwordHash,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  // URL shortener operations
  async createShortUrl(data: InsertShortUrl): Promise<ShortUrl> {
    const [shortUrl] = await db
      .insert(shortUrls)
      .values(data)
      .returning();
    return shortUrl;
  }

  async getShortUrl(shortCode: string): Promise<ShortUrl | undefined> {
    const [shortUrl] = await db
      .select()
      .from(shortUrls)
      .where(eq(shortUrls.shortCode, shortCode));
    return shortUrl;
  }

  // Team join code operations
  async createTeamJoinCode(data: InsertTeamJoinCode): Promise<TeamJoinCode> {
    const [joinCode] = await db
      .insert(teamJoinCodes)
      .values(data)
      .returning();
    return joinCode;
  }

  async getTeamJoinCode(joinCode: string): Promise<TeamJoinCode | undefined> {
    const [teamJoinCode] = await db
      .select()
      .from(teamJoinCodes)
      .where(and(
        eq(teamJoinCodes.joinCode, joinCode),
        eq(teamJoinCodes.isActive, true)
      ));
    return teamJoinCode;
  }

  async getTeamJoinCodes(teamId: string): Promise<TeamJoinCode[]> {
    return await db
      .select()
      .from(teamJoinCodes)
      .where(eq(teamJoinCodes.teamId, teamId));
  }

  async updateTeamJoinCode(id: string, updates: Partial<TeamJoinCode>): Promise<TeamJoinCode> {
    const [updated] = await db
      .update(teamJoinCodes)
      .set({
        ...updates,
        updatedAt: new Date(),
      })
      .where(eq(teamJoinCodes.id, id))
      .returning();
    return updated;
  }

  async deleteTeamJoinCode(id: string): Promise<void> {
    await db
      .delete(teamJoinCodes)
      .where(eq(teamJoinCodes.id, id));
  }
}

export const storage = new DatabaseStorage();
