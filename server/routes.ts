import type { Express } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertTeamSchema, insertGameSchema, insertAtBatSchema, insertPitchSchema, insertTeamPlayerSchema, insertPracticeSessionSchema, insertPracticeAtBatSchema, insertPracticePitchSchema } from "@shared/schema";
import { z } from "zod";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import { sendStaffInvitationEmail, sendPasswordResetEmail } from "./emailService";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  inviteToken: z.string().optional(),
});

const addPasswordSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

const forgotPasswordSchema = z.object({
  email: z.string().email(),
});

const resetPasswordSchema = z.object({
  token: z.string(),
  password: z.string().min(6),
});

// Store WebSocket connections by team ID for real-time updates
const teamConnections = new Map<string, Set<WebSocket>>();

// Store WebSocket connections by user ID for direct notifications
const userConnections = new Map<string, Set<WebSocket>>();

// Function to broadcast updates to all team members
function broadcastToTeam(teamId: string, message: any) {
  const connections = teamConnections.get(teamId);
  if (!connections || connections.size === 0) return;

  const messageStr = JSON.stringify(message);
  const closedConnections: WebSocket[] = [];

  connections.forEach(ws => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(messageStr);
    } else {
      closedConnections.push(ws);
    }
  });

  // Clean up closed connections
  closedConnections.forEach(ws => connections.delete(ws));
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Health check endpoints for deployment
  app.get('/api/health', (req, res) => {
    res.status(200).json({ status: 'ok', message: 'PitchTrak API is running' });
  });
  
  app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', message: 'PitchTrak API is running' });
  });
  
  app.get('/healthz', (req, res) => {
    res.status(200).json({ status: 'ok', message: 'PitchTrak API is running' });
  });

  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims?.sub || req.user.id;
      const user = await storage.getUser(userId);
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Practice Session routes
  app.post('/api/practice-sessions', isAuthenticated, async (req: any, res) => {
    try {
      console.log("Received practice session data:", req.body);
      
      // Convert sessionDate to Date object directly
      const practiceSessionData = {
        ...req.body,
        sessionDate: new Date(req.body.sessionDate)
      };
      
      console.log("Processed practice session data:", practiceSessionData);
      
      const practiceSession = await storage.createPracticeSession(practiceSessionData);
      
      broadcastToTeam(practiceSession.teamId, {
        type: 'practice_session_created',
        data: practiceSession
      });
      
      res.json(practiceSession);
    } catch (error) {
      console.error("Error creating practice session:", error);
      res.status(500).json({ message: "Failed to create practice session" });
    }
  });

  app.get('/api/teams/:teamId/practice-sessions', isAuthenticated, async (req: any, res) => {
    try {
      const { teamId } = req.params;
      const practiceSessions = await storage.getPracticeSessionsByTeam(teamId);
      res.json(practiceSessions);
    } catch (error) {
      console.error("Error fetching practice sessions:", error);
      res.status(500).json({ message: "Failed to fetch practice sessions" });
    }
  });

  app.get('/api/teams/:teamId/practice-sessions/active', isAuthenticated, async (req: any, res) => {
    try {
      const { teamId } = req.params;
      const activePracticeSessions = await storage.getActivePracticeSessions(teamId);
      res.json(activePracticeSessions);
    } catch (error) {
      console.error("Error fetching active practice sessions:", error);
      res.status(500).json({ message: "Failed to fetch active practice sessions" });
    }
  });

  app.get('/api/practice-sessions/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const practiceSession = await storage.getPracticeSession(id);
      if (!practiceSession) {
        return res.status(404).json({ message: "Practice session not found" });
      }
      res.json(practiceSession);
    } catch (error) {
      console.error("Error fetching practice session:", error);
      res.status(500).json({ message: "Failed to fetch practice session" });
    }
  });

  app.patch('/api/practice-sessions/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const updates = req.body;
      const updatedPracticeSession = await storage.updatePracticeSession(id, updates);
      
      broadcastToTeam(updatedPracticeSession.teamId, {
        type: 'practice_session_updated',
        data: updatedPracticeSession
      });
      
      res.json(updatedPracticeSession);
    } catch (error) {
      console.error("Error updating practice session:", error);
      res.status(500).json({ message: "Failed to update practice session" });
    }
  });

  app.delete('/api/practice-sessions/:id', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      await storage.deletePracticeSession(id);
      res.json({ message: "Practice session deleted successfully" });
    } catch (error) {
      console.error("Error deleting practice session:", error);
      res.status(500).json({ message: "Failed to delete practice session" });
    }
  });

  // Practice At-Bat routes
  app.post('/api/practice-sessions/:practiceSessionId/at-bats', isAuthenticated, async (req: any, res) => {
    try {
      const { practiceSessionId } = req.params;
      const practiceAtBatData = {
        ...req.body,
        practiceSessionId
      };
      
      const practiceAtBat = await storage.createPracticeAtBat(practiceAtBatData);
      res.json(practiceAtBat);
    } catch (error) {
      console.error("Error creating practice at-bat:", error);
      res.status(500).json({ message: "Failed to create practice at-bat" });
    }
  });

  // Practice Pitch routes  
  app.post('/api/practice-at-bats/:practiceAtBatId/pitches', isAuthenticated, async (req: any, res) => {
    try {
      const { practiceAtBatId } = req.params;
      const practicePitchData = {
        ...req.body,
        practiceAtBatId
      };
      
      const practicePitch = await storage.createPracticePitch(practicePitchData);
      res.json(practicePitch);
    } catch (error) {
      console.error("Error creating practice pitch:", error);
      res.status(500).json({ message: "Failed to create practice pitch" });
    }
  });

  app.get('/api/practice-sessions/:id/stats', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const stats = await storage.getPracticeSessionStats(id);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching practice session stats:", error);
      res.status(500).json({ message: "Failed to fetch practice session stats" });
    }
  });

  // Practice At-Bat routes
  app.post('/api/practice-at-bats', isAuthenticated, async (req: any, res) => {
    try {
      const practiceAtBatData = insertPracticeAtBatSchema.parse(req.body);
      const practiceAtBat = await storage.createPracticeAtBat(practiceAtBatData);
      res.json(practiceAtBat);
    } catch (error) {
      console.error("Error creating practice at-bat:", error);
      res.status(500).json({ message: "Failed to create practice at-bat" });
    }
  });

  app.get('/api/practice-sessions/:id/at-bats', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const practiceAtBats = await storage.getPracticeAtBatsBySession(id);
      res.json(practiceAtBats);
    } catch (error) {
      console.error("Error fetching practice at-bats:", error);
      res.status(500).json({ message: "Failed to fetch practice at-bats" });
    }
  });

  // Practice Pitch routes
  app.post('/api/practice-pitches', isAuthenticated, async (req: any, res) => {
    try {
      const practicePitchData = insertPracticePitchSchema.parse(req.body);
      const practicePitch = await storage.createPracticePitch(practicePitchData);
      res.json(practicePitch);
    } catch (error) {
      console.error("Error creating practice pitch:", error);
      res.status(500).json({ message: "Failed to create practice pitch" });
    }
  });

  app.get('/api/practice-sessions/:id/pitches', isAuthenticated, async (req: any, res) => {
    try {
      const { id } = req.params;
      const practicePitches = await storage.getPracticePitchesBySession(id);
      res.json(practicePitches);
    } catch (error) {
      console.error("Error fetching practice pitches:", error);
      res.status(500).json({ message: "Failed to fetch practice pitches" });
    }
  });

  // Pitch Effectiveness Analysis routes
  app.get('/api/teams/:teamId/pitch-effectiveness', isAuthenticated, async (req: any, res) => {
    try {
      const { teamId } = req.params;
      const analysis = await storage.getPitchEffectivenessAnalysis(teamId);
      res.json(analysis);
    } catch (error) {
      console.error("Error fetching pitch effectiveness analysis:", error);
      res.status(500).json({ message: "Failed to fetch pitch effectiveness analysis" });
    }
  });

  app.get('/api/teams/:teamId/players/:playerId/pitch-effectiveness', isAuthenticated, async (req: any, res) => {
    try {
      const { teamId, playerId } = req.params;
      const analysis = await storage.getPlayerPitchEffectiveness(teamId, playerId);
      res.json(analysis);
    } catch (error) {
      console.error("Error fetching player pitch effectiveness:", error);
      res.status(500).json({ message: "Failed to fetch player pitch effectiveness" });
    }
  });

  // Local authentication routes
  app.post('/api/auth/login', async (req, res) => {
    try {
      const { email, password } = loginSchema.parse(req.body);
      const user = await storage.getUserByEmail(email);
      
      if (!user || !user.passwordHash || user.authMethod !== 'local') {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      const isValidPassword = await bcrypt.compare(password, user.passwordHash);
      if (!isValidPassword) {
        return res.status(401).json({ message: "Invalid credentials" });
      }

      // Set up session for local user
      req.login({ id: user.id, authMethod: 'local' }, (err) => {
        if (err) {
          return res.status(500).json({ message: "Login failed" });
        }
        res.json({ message: "Login successful", user: { id: user.id, email: user.email } });
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  app.post('/api/auth/register', async (req, res) => {
    try {
      const { email, password, firstName, lastName } = registerSchema.parse(req.body);
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        // If it's a Replit user without password, offer to add password
        if (existingUser.authMethod === 'replit' && !existingUser.passwordHash) {
          return res.status(409).json({ 
            message: "Email exists with Replit account. Add password instead?", 
            canAddPassword: true 
          });
        }
        return res.status(400).json({ message: "Email already in use" });
      }

      // Hash password
      const saltRounds = 12;
      const passwordHash = await bcrypt.hash(password, saltRounds);

      // Create user
      const user = await storage.createLocalUser({
        email,
        passwordHash,
        firstName,
        lastName,
      });

      // Check for pending invitations and auto-accept them
      const pendingInvitations = await storage.getPendingInvitationsForEmail(email);
      for (const invitation of pendingInvitations) {
        await storage.acceptStaffInvitation(invitation.id, user.id);
        // Broadcast staff update to team members
        broadcastToTeam(invitation.teamId, {
          type: 'staff-updated',
          teamId: invitation.teamId
        });
      }

      // Check for invite token and auto-accept if provided
      const inviteToken = req.body.inviteToken;
      let teamIdToInvalidate = null;
      if (inviteToken) {
        try {
          const invitation = await storage.getStaffInvitationById(inviteToken);
          if (invitation && invitation.status === 'pending') {
            await storage.acceptStaffInvitation(invitation.id, user.id);
            pendingInvitations.push(invitation); // Add to count
            teamIdToInvalidate = invitation.teamId; // Store for cache invalidation
            
            // Broadcast staff update to team members
            broadcastToTeam(invitation.teamId, {
              type: 'staff-updated',
              teamId: invitation.teamId
            });
          }
        } catch (error) {
          console.error('Error processing invite token:', error);
          // Don't fail registration if invite token is invalid
        }
      }

      // Set up session
      req.login({ id: user.id, authMethod: 'local' }, (err) => {
        if (err) {
          return res.status(500).json({ message: "Registration failed" });
        }
        res.json({ 
          message: "Registration successful", 
          user: { id: user.id, email: user.email },
          teamsJoined: pendingInvitations.length 
        });
      });
    } catch (error) {
      console.error("Registration error:", error);
      res.status(500).json({ message: "Registration failed" });
    }
  });

  app.post('/api/auth/add-password', async (req, res) => {
    try {
      const { email, password } = addPasswordSchema.parse(req.body);
      
      // Check if user exists and is a Replit user without password
      const existingUser = await storage.getUserByEmail(email);
      if (!existingUser) {
        return res.status(404).json({ message: "User not found" });
      }
      
      if (existingUser.authMethod !== 'replit' || existingUser.passwordHash) {
        return res.status(400).json({ message: "Cannot add password to this account" });
      }

      // Hash password and update user
      const saltRounds = 12;
      const passwordHash = await bcrypt.hash(password, saltRounds);
      
      const updatedUser = await storage.addPasswordToReplitUser(existingUser.id, passwordHash);

      // Set up session
      req.login({ id: updatedUser.id, authMethod: 'local' }, (err) => {
        if (err) {
          return res.status(500).json({ message: "Failed to login" });
        }
        res.json({ message: "Password added successfully", user: { id: updatedUser.id, email: updatedUser.email } });
      });
    } catch (error) {
      console.error("Add password error:", error);
      res.status(500).json({ message: "Failed to add password" });
    }
  });


  // Forgot password route
  app.post('/api/auth/forgot-password', async (req, res) => {
    try {
      const { email } = forgotPasswordSchema.parse(req.body);
      
      // Check if user exists with local auth
      const user = await storage.getUserByEmail(email);
      if (!user || user.authMethod !== 'local') {
        // Don't reveal if user exists for security
        return res.json({ message: "If an account with that email exists, you will receive a password reset link." });
      }

      // Clean up expired tokens first
      await storage.cleanExpiredPasswordResetTokens();

      // Generate secure random token
      const resetToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 1); // Token expires in 1 hour

      // Store token in database
      await storage.createPasswordResetToken({
        userId: user.id,
        token: resetToken,
        expiresAt,
      });

      // Send reset email
      await sendPasswordResetEmail({ to: email, resetToken });

      res.json({ message: "If an account with that email exists, you will receive a password reset link." });
    } catch (error) {
      console.error("Forgot password error:", error);
      res.status(500).json({ message: "Failed to process password reset request" });
    }
  });

  // Reset password route
  app.post('/api/auth/reset-password', async (req, res) => {
    try {
      const { token, password } = resetPasswordSchema.parse(req.body);

      // Find valid token
      const resetToken = await storage.getPasswordResetToken(token);
      if (!resetToken || resetToken.usedAt || resetToken.expiresAt < new Date()) {
        return res.status(400).json({ message: "Invalid or expired reset token" });
      }

      // Hash new password
      const saltRounds = 12;
      const passwordHash = await bcrypt.hash(password, saltRounds);

      // Update user password
      await storage.updateUserPassword(resetToken.userId, passwordHash);

      // Mark token as used
      await storage.markPasswordResetTokenAsUsed(resetToken.id);

      res.json({ message: "Password reset successfully" });
    } catch (error) {
      console.error("Reset password error:", error);
      res.status(500).json({ message: "Failed to reset password" });
    }
  });

  // Team routes
  app.post('/api/teams', isAuthenticated, async (req: any, res) => {
    try {
      // Handle both Replit auth (claims.sub) and local auth (id)
      const userId = req.user.claims?.sub || req.user.id;
      const teamData = insertTeamSchema.parse({ ...req.body, coachId: userId });
      const team = await storage.createTeam(teamData);
      res.json(team);
    } catch (error) {
      console.error("Error creating team:", error);
      res.status(500).json({ message: "Failed to create team" });
    }
  });

  app.get('/api/teams', isAuthenticated, async (req: any, res) => {
    try {
      // Handle both Replit auth (claims.sub) and local auth (id)
      const userId = req.user.claims?.sub || req.user.id;
      const teams = await storage.getTeamsByUser(userId);
      res.json(teams);
    } catch (error) {
      console.error("Error fetching teams:", error);
      res.status(500).json({ message: "Failed to fetch teams" });
    }
  });

  app.get('/api/teams/:id', isAuthenticated, async (req, res) => {
    try {
      const team = await storage.getTeam(req.params.id);
      if (!team) {
        return res.status(404).json({ message: "Team not found" });
      }
      res.json(team);
    } catch (error) {
      console.error("Error fetching team:", error);
      res.status(500).json({ message: "Failed to fetch team" });
    }
  });

  app.put('/api/teams/:id', isAuthenticated, async (req, res) => {
    try {
      const updates = {
        name: req.body.name,
        description: req.body.description,
      };
      const updatedTeam = await storage.updateTeam(req.params.id, updates);
      res.json(updatedTeam);
    } catch (error) {
      console.error("Error updating team:", error);
      res.status(500).json({ message: "Failed to update team" });
    }
  });

  app.delete('/api/teams/:id', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims?.sub || req.user.id;
      const teamId = req.params.id;
      
      // Check if team exists first
      const team = await storage.getTeam(teamId);
      if (!team) {
        return res.status(404).json({ message: "Team not found" });
      }

      // Check if user has permission to delete this team
      // User can delete if they are the coach or have admin staff role
      const userTeams = await storage.getTeamsByUser(userId);
      const userTeam = userTeams.find(t => t.id === teamId);
      
      if (!userTeam) {
        return res.status(403).json({ 
          message: "You don't have permission to delete this team" 
        });
      }
      
      // Additional check: verify if user is coach or has admin permissions
      const isCoach = team.coachId === userId;
      let hasAdminPermission = false;
      
      if (!isCoach) {
        const teamStaffList = await storage.getTeamStaff(teamId);
        const userStaffRole = teamStaffList.find(staff => staff.userId === userId);
        hasAdminPermission = userStaffRole?.permissions === 'admin';
      }
      
      if (!isCoach && !hasAdminPermission) {
        return res.status(403).json({ 
          message: "Only team coaches or admins can delete teams" 
        });
      }

      console.log(`User ${userId} attempting to delete team: ${teamId} (${team.name})`);
      console.log(`User permission: ${isCoach ? 'coach' : 'admin staff'}`);
      
      await storage.deleteTeam(teamId);
      console.log(`Successfully deleted team: ${teamId}`);
      
      res.json({ message: "Team deleted successfully" });
    } catch (error: any) {
      console.error("Error deleting team:", error);
      console.error("Error details:", {
        message: error?.message,
        code: error?.code,
        detail: error?.detail,
        stack: error?.stack
      });
      res.status(500).json({ 
        message: "Failed to delete team",
        error: error?.message || "Unknown error"
      });
    }
  });

  // Diagnostic endpoint to check database connectivity
  app.get('/api/debug/db-status', isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims?.sub || req.user.id;
      if (!userId) {
        return res.status(401).json({ status: "error", error: "User not authenticated" });
      }
      
      const teams = await storage.getTeamsByUser(userId);
      res.json({ 
        status: "connected",
        teamCount: teams.length,
        environment: process.env.NODE_ENV || "unknown",
        dbUrl: process.env.DATABASE_URL ? "configured" : "missing"
      });
    } catch (error: any) {
      console.error("Database status check failed:", error);
      res.status(500).json({ 
        status: "error",
        error: error?.message
      });
    }
  });

  app.get('/api/teams/:id/players', isAuthenticated, async (req, res) => {
    try {
      const players = await storage.getTeamPlayers(req.params.id);
      res.json(players);
    } catch (error) {
      console.error("Error fetching team players:", error);
      res.status(500).json({ message: "Failed to fetch team players" });
    }
  });

  app.post('/api/teams/:id/players', isAuthenticated, async (req, res) => {
    try {
      const teamPlayerData = insertTeamPlayerSchema.parse({
        ...req.body,
        teamId: req.params.id,
        playerId: null, // For manually entered players
      });
      const teamPlayer = await storage.addPlayerToTeam(teamPlayerData);
      res.json(teamPlayer);
    } catch (error) {
      console.error("Error adding player to team:", error);
      res.status(500).json({ message: "Failed to add player to team" });
    }
  });

  app.put('/api/players/:id', isAuthenticated, async (req, res) => {
    try {
      const updates = {
        playerName: req.body.playerName,
        position: req.body.position,
        jerseyNumber: req.body.jerseyNumber,
      };
      const updatedPlayer = await storage.updateTeamPlayer(req.params.id, updates);
      res.json(updatedPlayer);
    } catch (error) {
      console.error("Error updating player:", error);
      res.status(500).json({ message: "Failed to update player" });
    }
  });

  app.delete('/api/players/:id', isAuthenticated, async (req, res) => {
    try {
      await storage.removePlayerFromTeam(req.params.id);
      res.json({ message: "Player removed successfully" });
    } catch (error) {
      console.error("Error removing player:", error);
      res.status(500).json({ message: "Failed to remove player" });
    }
  });

  // User search route
  app.get('/api/users/search', isAuthenticated, async (req: any, res) => {
    try {
      const { q: query } = req.query;
      if (!query || query.length < 2) {
        return res.json([]);
      }
      
      const users = await storage.searchUsers(query);
      // Return basic user info only
      const safeUsers = users.map(user => ({
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        fullName: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email
      }));
      
      res.json(safeUsers);
    } catch (error) {
      console.error("Error searching users:", error);
      res.status(500).json({ message: "Failed to search users" });
    }
  });

  // Direct user invitation route (new in-app invitation system)
  app.post('/api/teams/:teamId/invite-user', isAuthenticated, async (req: any, res) => {
    try {
      const { userId, role = "staff", permissions = "read" } = req.body;
      
      // Get user details
      const invitedUser = await storage.getUser(userId);
      if (!invitedUser) {
        return res.status(404).json({ message: "User not found" });
      }

      // Check if user is already on this team
      const existingStaff = await storage.getTeamStaff(req.params.teamId);
      const isAlreadyMember = existingStaff.some(staff => staff.userId === userId);
      
      if (isAlreadyMember) {
        return res.status(400).json({ message: "User is already a member of this team" });
      }

      // Create invitation
      const invitationData = {
        teamId: req.params.teamId,
        email: invitedUser.email,
        role,
        permissions,
        invitedBy: req.user.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
      };

      const invitation = await storage.createStaffInvitation(invitationData);
      
      // Get team and inviter details for notification
      const team = await storage.getTeam(req.params.teamId);
      const inviter = await storage.getUser(req.user.id);
      
      // Send real-time notification via WebSocket
      const connections = userConnections.get(userId);
      if (connections && connections.size > 0) {
        const notificationMessage = {
          type: 'team-invitation',
          data: {
            invitationId: invitation.id,
            teamId: req.params.teamId,
            teamName: team?.name || 'Unknown Team',
            role: role,
            inviterName: inviter ? `${inviter.firstName} ${inviter.lastName}` : 'Unknown',
            expiresAt: invitationData.expiresAt,
          }
        };
        
        connections.forEach(ws => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify(notificationMessage));
          }
        });
        
        console.log(`Real-time invitation sent to user ${userId} for team ${team?.name}`);
      }
      
      res.json({ 
        message: "Invitation sent successfully", 
        invitation: {
          id: invitation.id,
          email: invitation.email,
          role: invitation.role,
          status: invitation.status
        },
        sentViaRealTime: !!(connections && connections.size > 0)
      });
    } catch (error) {
      console.error("Error sending user invitation:", error);
      res.status(500).json({ message: "Failed to send invitation" });
    }
  });

  // Team Staff routes (existing email-based system)
  app.post('/api/teams/:teamId/staff', isAuthenticated, async (req: any, res) => {
    try {
      const { email, role = "staff", permissions = "read" } = req.body;
      
      // Check if user already exists
      const existingUser = await storage.getUserByEmail(email);
      if (existingUser) {
        // User exists, add them directly to team
        const staffData = {
          teamId: req.params.teamId,
          userId: existingUser.id,
          role,
          permissions,
        };
        const newStaff = await storage.addStaffToTeam(staffData);
        
        // Broadcast staff update to team members
        broadcastToTeam(req.params.teamId, {
          type: 'staff-updated',
          teamId: req.params.teamId
        });
        
        return res.json(newStaff);
      }

      // User doesn't exist, create invitation
      const invitationData = {
        teamId: req.params.teamId,
        email,
        role,
        permissions,
        invitedBy: req.user.id,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days from now
      };

      const invitation = await storage.createStaffInvitation(invitationData);
      
      // Send invitation email
      try {
        const team = await storage.getTeam(req.params.teamId);
        const inviter = await storage.getUser(req.user.id);
        
        const emailSent = await sendStaffInvitationEmail({
          to: email,
          teamName: team?.name || 'Unknown Team',
          role,
          inviterName: inviter ? `${inviter.firstName} ${inviter.lastName}` : undefined,
          expiresAt: invitationData.expiresAt,
          invitationId: invitation.id,
        });
        
        console.log(`Email invitation ${emailSent ? 'sent' : 'failed'} to ${email} for team ${team?.name}`);
      } catch (emailError) {
        console.error('Failed to send invitation email:', emailError);
        // Don't fail the invitation creation if email fails
      }
      
      res.json({ 
        message: "Invitation sent successfully", 
        invitation: {
          id: invitation.id,
          email: invitation.email,
          role: invitation.role,
          status: invitation.status
        }
      });
    } catch (error) {
      console.error("Error adding staff:", error);
      res.status(500).json({ message: "Failed to add staff member" });
    }
  });

  app.get('/api/teams/:teamId/staff', isAuthenticated, async (req, res) => {
    try {
      const staff = await storage.getTeamStaff(req.params.teamId);
      res.json(staff);
    } catch (error) {
      console.error("Error fetching team staff:", error);
      res.status(500).json({ message: "Failed to fetch team staff" });
    }
  });

  app.put('/api/staff/:id', isAuthenticated, async (req, res) => {
    try {
      const updates = {
        role: req.body.role,
        permissions: req.body.permissions,
      };
      const updatedStaff = await storage.updateTeamStaff(req.params.id, updates);
      res.json(updatedStaff);
    } catch (error) {
      console.error("Error updating staff:", error);
      res.status(500).json({ message: "Failed to update staff member" });
    }
  });

  app.delete('/api/staff/:id', isAuthenticated, async (req, res) => {
    try {
      await storage.removeStaffFromTeam(req.params.id);
      res.json({ message: "Staff member removed successfully" });
    } catch (error) {
      console.error("Error removing staff:", error);
      res.status(500).json({ message: "Failed to remove staff member" });
    }
  });

  // Get pending invitations for current user
  app.get('/api/user/invitations', isAuthenticated, async (req: any, res) => {
    try {
      const user = await storage.getUser(req.user.id);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      const invitations = await storage.getPendingInvitationsForEmail(user.email);
      const invitationsWithTeamDetails = await Promise.all(
        invitations.map(async (invitation) => {
          const team = await storage.getTeam(invitation.teamId);
          const inviter = await storage.getUser(invitation.invitedBy);
          return {
            ...invitation,
            teamName: team?.name || 'Unknown Team',
            inviterName: inviter ? `${inviter.firstName} ${inviter.lastName}` : 'Unknown'
          };
        })
      );
      
      res.json(invitationsWithTeamDetails);
    } catch (error) {
      console.error("Error fetching user invitations:", error);
      res.status(500).json({ message: "Failed to fetch invitations" });
    }
  });

  // Accept invitation route
  app.post('/api/invitations/:invitationId/accept', isAuthenticated, async (req: any, res) => {
    try {
      const staffRecord = await storage.acceptStaffInvitation(req.params.invitationId, req.user.id);
      
      // Broadcast staff update to team members
      broadcastToTeam(staffRecord.teamId, {
        type: 'staff-updated',
        teamId: staffRecord.teamId
      });
      
      res.json({ message: "Invitation accepted successfully", staff: staffRecord });
    } catch (error) {
      console.error("Error accepting invitation:", error);
      res.status(500).json({ message: "Failed to accept invitation" });
    }
  });

  // Staff Invitation routes
  app.get('/api/teams/:teamId/staff/invitations', isAuthenticated, async (req, res) => {
    try {
      const invitations = await storage.getTeamStaffInvitations(req.params.teamId);
      res.json(invitations);
    } catch (error) {
      console.error("Error fetching staff invitations:", error);
      res.status(500).json({ message: "Failed to fetch staff invitations" });
    }
  });

  app.delete('/api/staff/invitations/:id', isAuthenticated, async (req, res) => {
    try {
      await storage.deleteStaffInvitation(req.params.id);
      res.json({ message: "Invitation cancelled successfully" });
    } catch (error) {
      console.error("Error deleting invitation:", error);
      res.status(500).json({ message: "Failed to cancel invitation" });
    }
  });

  app.get('/api/teams/:id/stats', isAuthenticated, async (req, res) => {
    try {
      const stats = await storage.getTeamStats(req.params.id);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching team stats:", error);
      res.status(500).json({ message: "Failed to fetch team stats" });
    }
  });

  // Live game stats endpoint
  app.get('/api/games/:gameId/stats', isAuthenticated, async (req, res) => {
    try {
      const stats = await storage.getLiveGameStats(req.params.gameId);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching live game stats:", error);
      res.status(500).json({ message: "Failed to fetch live game stats" });
    }
  });

  // Game routes
  app.post('/api/games', isAuthenticated, async (req, res) => {
    try {
      // Create a validation schema that accepts gameDate as string and converts to Date
      const apiGameSchema = insertGameSchema.omit({ gameDate: true }).extend({
        gameDate: z.union([z.string(), z.date()]).transform(val => 
          typeof val === 'string' ? new Date(val) : val
        )
      });
      
      const gameData = apiGameSchema.parse(req.body);
      const game = await storage.createGame(gameData);
      res.json(game);
    } catch (error) {
      console.error("Error creating game:", error);
      res.status(500).json({ message: "Failed to create game" });
    }
  });

  app.get('/api/teams/:teamId/games', isAuthenticated, async (req, res) => {
    try {
      const games = await storage.getGamesByTeam(req.params.teamId);
      res.json(games);
    } catch (error) {
      console.error("Error fetching games:", error);
      res.status(500).json({ message: "Failed to fetch games" });
    }
  });

  app.get('/api/games/:id', isAuthenticated, async (req, res) => {
    try {
      const game = await storage.getGame(req.params.id);
      if (!game) {
        return res.status(404).json({ message: "Game not found" });
      }
      res.json(game);
    } catch (error) {
      console.error("Error fetching game:", error);
      res.status(500).json({ message: "Failed to fetch game" });
    }
  });

  app.patch('/api/games/:id', isAuthenticated, async (req, res) => {
    try {
      const updates = req.body;
      const game = await storage.updateGame(req.params.id, updates);
      res.json(game);
    } catch (error) {
      console.error("Error updating game:", error);
      res.status(500).json({ message: "Failed to update game" });
    }
  });

  app.delete('/api/games/:id', isAuthenticated, async (req, res) => {
    try {
      await storage.deleteGame(req.params.id);
      res.json({ message: "Game deleted successfully" });
    } catch (error) {
      console.error("Error deleting game:", error);
      res.status(500).json({ message: "Failed to delete game" });
    }
  });

  app.patch('/api/games/:id/end', isAuthenticated, async (req, res) => {
    try {
      const game = await storage.updateGame(req.params.id, { 
        status: "completed",
        finalScore: req.body.finalScore || "0-0"
      });
      res.json(game);
    } catch (error) {
      console.error("Error ending game:", error);
      res.status(500).json({ message: "Failed to end game" });
    }
  });

  app.patch('/api/games/:id/restart', isAuthenticated, async (req, res) => {
    try {
      // First clear all existing pitch and at-bat data
      await storage.clearGameData(req.params.id);
      
      // Then reset the game state while preserving lineup
      const game = await storage.updateGame(req.params.id, {
        status: "live",
        inning: 1,
        halfInning: "top",
        outs: 0,
        finalScore: null,
        firstBase: null,
        secondBase: null,
        thirdBase: null,
        teamScore: 0,
        opponentScore: 0
      });
      res.json(game);
    } catch (error) {
      console.error("Error restarting game:", error);
      res.status(500).json({ message: "Failed to restart game" });
    }
  });

  app.get('/api/teams/:teamId/games/live', isAuthenticated, async (req, res) => {
    try {
      const liveGames = await storage.getLiveGames(req.params.teamId);
      res.json(liveGames);
    } catch (error) {
      console.error("Error fetching live games:", error);
      res.status(500).json({ message: "Failed to fetch live games" });
    }
  });

  // At-bat routes
  app.post('/api/at-bats', isAuthenticated, async (req, res) => {
    try {
      const atBatData = insertAtBatSchema.parse(req.body);
      const atBat = await storage.createAtBat(atBatData);
      res.json(atBat);
    } catch (error) {
      console.error("Error creating at-bat:", error);
      res.status(500).json({ message: "Failed to create at-bat" });
    }
  });

  app.get('/api/games/:gameId/at-bats', isAuthenticated, async (req, res) => {
    try {
      const atBats = await storage.getAtBatsByGame(req.params.gameId);
      res.json(atBats);
    } catch (error) {
      console.error("Error fetching at-bats:", error);
      res.status(500).json({ message: "Failed to fetch at-bats" });
    }
  });

  // Get a single at-bat by ID
  app.get('/api/at-bats/:atBatId', isAuthenticated, async (req, res) => {
    try {
      const atBat = await storage.getAtBatById(req.params.atBatId);
      if (!atBat) {
        return res.status(404).json({ message: "At-bat not found" });
      }
      res.json(atBat);
    } catch (error) {
      console.error("Error fetching at-bat:", error);
      res.status(500).json({ message: "Failed to fetch at-bat" });
    }
  });

  app.patch('/api/at-bats/:id', isAuthenticated, async (req, res) => {
    try {
      const updates = req.body;
      const atBat = await storage.updateAtBat(req.params.id, updates);
      res.json(atBat);
    } catch (error) {
      console.error("Error updating at-bat:", error);
      res.status(500).json({ message: "Failed to update at-bat" });
    }
  });

  // Pitch routes
  app.post('/api/pitches', isAuthenticated, async (req, res) => {
    try {
      const pitchData = insertPitchSchema.parse(req.body);
      const pitch = await storage.createPitch(pitchData);
      res.json(pitch);
    } catch (error) {
      console.error("Error creating pitch:", error);
      res.status(500).json({ message: "Failed to create pitch" });
    }
  });

  // New comprehensive pitch logging endpoint with game logic
  app.post('/api/games/:gameId/log-pitch', isAuthenticated, async (req, res) => {
    try {
      const { gameId } = req.params;
      const {
        pitchType,
        velocity,
        location,
        umpireCall,
        result,
        batterName,
        pitcherName,
        currentBatterIndex
      } = req.body;

      console.log(`Logging pitch for game ${gameId}: ${pitchType}, ${umpireCall}, result: ${result}`);

      // Get current game state
      const game = await storage.getGame(gameId);
      if (!game) {
        return res.status(404).json({ message: "Game not found" });
      }

      // Find or create at-bat
      const atBatData = {
        gameId,
        batterId: null,
        batterName,
        pitcherId: null,
        pitcherName,
        inning: game.inning || 1,
        halfInning: game.halfInning || "top",
        outs: game.outs || 0,
      };

      // Check for existing at-bat
      const existingAtBats = await storage.getAtBatsByGame(gameId);
      let atBat = existingAtBats.find((ab: any) => 
        ab.batterName === batterName &&
        ab.pitcherName === pitcherName &&
        ab.inning === (game.inning || 1) &&
        ab.halfInning === (game.halfInning || "top") &&
        ab.outs === (game.outs || 0) &&
        (!ab.result || ab.result === "")
      );

      if (!atBat) {
        atBat = await storage.createAtBat(atBatData);
      }

      // Get pitch count for numbering
      const atBatPitches = await storage.getPitchesByAtBat(atBat.id);
      const pitchNumber = atBatPitches.length + 1;

      // Create the pitch
      const pitchData = {
        atBatId: atBat.id,
        pitchNumber,
        pitchType,
        velocity: velocity ? velocity.toString() : null,
        umpireCall,
        result: result || null,
        location,
      };

      const pitch = await storage.createPitch(pitchData);

      // **GAME LOGIC**: Update counts and determine auto-results
      let currentBalls = atBat.balls || 0;
      let currentStrikes = atBat.strikes || 0;
      let autoResult = result;

      // Update ball/strike counts if no manual result
      if (!autoResult || autoResult === "") {
        if (umpireCall === "ball") {
          currentBalls += 1;
          if (currentBalls >= 4) {
            autoResult = "walk";
          }
        } else if (umpireCall === "strike" || umpireCall === "called_strike") {
          currentStrikes += 1;
          if (currentStrikes >= 3) {
            autoResult = "strikeout";
          }
        } else if (umpireCall === "foul") {
          if (currentStrikes < 2) {
            currentStrikes += 1;
          }
        }
      }

      // Update at-bat with new counts and result
      const atBatUpdates: any = {
        balls: currentBalls,
        strikes: currentStrikes
      };
      if (autoResult && autoResult !== "") {
        atBatUpdates.result = autoResult;
      }

      await storage.updateAtBat(atBat.id, atBatUpdates);

      // **OUTS AND INNING LOGIC**
      const outResults = ["strikeout", "strikeout_looking", "groundout", "flyout", "sac_fly", "doubleplay"];
      let gameUpdates: any = {};

      if (autoResult && outResults.includes(autoResult)) {
        const outsToAdd = autoResult === "doubleplay" ? 2 : 1;
        let newOuts = (game.outs || 0) + outsToAdd;
        let newHalfInning = game.halfInning || "top";
        let newInning = game.inning || 1;

        console.log(`Out recorded! Current outs: ${game.outs || 0}, Adding: ${outsToAdd}, New total: ${newOuts}`);

        // Check for inning change (3 outs)
        if (newOuts >= 3) {
          newOuts = 0;
          if (newHalfInning === "top") {
            newHalfInning = "bottom";
          } else {
            newHalfInning = "top";
            newInning += 1;
          }
          console.log(`3 outs reached! New state - Inning: ${newInning}, Half: ${newHalfInning}, Outs: ${newOuts}`);
          
          // Clear bases on inning change
          gameUpdates.firstBase = null;
          gameUpdates.secondBase = null;
          gameUpdates.thirdBase = null;
        }

        gameUpdates.outs = newOuts;
        gameUpdates.halfInning = newHalfInning;
        gameUpdates.inning = newInning;
      }

      // Update game state if needed
      if (Object.keys(gameUpdates).length > 0) {
        await storage.updateGame(gameId, gameUpdates);
        console.log(`Game updated:`, gameUpdates);
      }

      res.json({
        pitch,
        atBat: { ...atBat, ...atBatUpdates },
        gameState: { ...game, ...gameUpdates },
        autoResult
      });

    } catch (error) {
      console.error("Error in comprehensive pitch logging:", error);
      res.status(500).json({ message: "Failed to log pitch with game logic" });
    }
  });

  app.get('/api/at-bats/:atBatId/pitches', isAuthenticated, async (req, res) => {
    try {
      const pitches = await storage.getPitchesByAtBat(req.params.atBatId);
      res.json(pitches);
    } catch (error) {
      console.error("Error fetching pitches:", error);
      res.status(500).json({ message: "Failed to fetch pitches" });
    }
  });

  app.get('/api/games/:gameId/pitches', isAuthenticated, async (req, res) => {
    try {
      const pitches = await storage.getPitchesByGame(req.params.gameId);
      let filteredPitches = pitches;
      
      // Filter by pitcher if pitcher parameter is provided
      if (req.query.pitcher) {
        const pitcherName = decodeURIComponent(req.query.pitcher as string);
        filteredPitches = filteredPitches.filter(pitch => pitch.atBat?.pitcherName === pitcherName);
      }
      
      // Filter by batter if batter parameter is provided
      if (req.query.batter) {
        const batterName = decodeURIComponent(req.query.batter as string);
        filteredPitches = filteredPitches.filter(pitch => pitch.atBat?.batterName === batterName);
      }
      
      res.json(filteredPitches);
    } catch (error) {
      console.error("Error fetching game pitches:", error);
      res.status(500).json({ message: "Failed to fetch game pitches" });
    }
  });


  // Player stats
  app.get('/api/players/:id/stats', isAuthenticated, async (req, res) => {
    try {
      const stats = await storage.getPlayerStats(req.params.id);
      res.json(stats);
    } catch (error) {
      console.error("Error fetching player stats:", error);
      res.status(500).json({ message: "Failed to fetch player stats" });
    }
  });

  const httpServer = createServer(app);
  
  // Set up WebSocket server for real-time updates
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  
  wss.on('connection', (ws, req) => {
    console.log('WebSocket connection established');
    
    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());
        
        if (data.type === 'join-team' && data.teamId) {
          // Add this connection to the team's connection set
          if (!teamConnections.has(data.teamId)) {
            teamConnections.set(data.teamId, new Set());
          }
          teamConnections.get(data.teamId)!.add(ws);
          
          // Store teamId on the connection for cleanup
          (ws as any).teamId = data.teamId;
          
          console.log(`Client joined team: ${data.teamId}`);
        }
        
        if (data.type === 'join-user' && data.userId) {
          // Add this connection to the user's connection set
          if (!userConnections.has(data.userId)) {
            userConnections.set(data.userId, new Set());
          }
          userConnections.get(data.userId)!.add(ws);
          
          // Store userId on the connection for cleanup
          (ws as any).userId = data.userId;
          
          console.log(`Client joined user channel: ${data.userId}`);
        }
      } catch (error) {
        console.error('Error processing WebSocket message:', error);
      }
    });
    
    ws.on('close', () => {
      // Clean up connection from team sets
      const teamId = (ws as any).teamId;
      if (teamId && teamConnections.has(teamId)) {
        teamConnections.get(teamId)!.delete(ws);
        if (teamConnections.get(teamId)!.size === 0) {
          teamConnections.delete(teamId);
        }
      }
      
      // Clean up connection from user sets
      const userId = (ws as any).userId;
      if (userId && userConnections.has(userId)) {
        userConnections.get(userId)!.delete(ws);
        if (userConnections.get(userId)!.size === 0) {
          userConnections.delete(userId);
        }
      }
      
      console.log('WebSocket connection closed');
    });
    
    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  return httpServer;
}
