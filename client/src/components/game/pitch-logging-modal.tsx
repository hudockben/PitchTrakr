import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { TeamPlayer } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const pitchSchema = z.object({
  pitchType: z.string().min(1, "Please select a pitch type"),
  velocity: z.number().min(40).max(110).optional(),
  location: z.string().optional(),
  umpireCall: z.enum(["strike", "called_strike", "ball", "foul", "in_play"]),
  result: z.string().optional(),
});

type PitchFormData = z.infer<typeof pitchSchema>;

interface PitchLoggingModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameId: string;
  currentBatterIndex: number;
  currentPitcher: string;
  teamId: string;
  onBatterAdvance: (newIndex: number) => void;
}

const STRIKE_ZONES = [
  { id: "1", label: "1", position: "top-left" },
  { id: "2", label: "2", position: "top-center" },
  { id: "3", label: "3", position: "top-right" },
  { id: "4", label: "4", position: "middle-left" },
  { id: "5", label: "5", position: "middle-center" },
  { id: "6", label: "6", position: "middle-right" },
  { id: "7", label: "7", position: "bottom-left" },
  { id: "8", label: "8", position: "bottom-center" },
  { id: "9", label: "9", position: "bottom-right" },
];

export default function PitchLoggingModal({ 
  isOpen, 
  onClose, 
  gameId, 
  currentBatterIndex, 
  currentPitcher, 
  teamId,
  onBatterAdvance
}: PitchLoggingModalProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [selectedZone, setSelectedZone] = useState<string>("");
  const [selectedCall, setSelectedCall] = useState<string>("");

  const { data: players } = useQuery<TeamPlayer[]>({
    queryKey: ["/api/teams", teamId, "players"],
    enabled: !!teamId && isOpen,
    retry: false,
  });

  const { data: game } = useQuery({
    queryKey: ["/api/games", gameId],
    enabled: !!gameId && isOpen,
    retry: false,
  });

  const lineup = (game as any)?.lineup;

  // Query to get current at-bat data for displaying ball/strike count
  const { data: allPitches } = useQuery({
    queryKey: ["/api/games", gameId, "pitches"],
    enabled: !!gameId && isOpen,
    retry: false,
  });

  // Determine which team is batting based on home/away and inning half
  const isTeamBatting = () => {
    if (!game) return true;
    
    // If home team: bat in bottom half
    // If away team: bat in top half  
    if ((game as any).homeTeam) {
      return (game as any).halfInning === "bottom";
    } else {
      return (game as any).halfInning === "top";
    }
  };

  // Get current batting lineup based on who's batting
  const getCurrentBattingLineup = () => {
    if (isTeamBatting()) {
      return lineup?.team?.battingOrder || [];
    } else {
      return lineup?.opponent?.battingOrder || [];
    }
  };

  // Get current batter ID - for team batters use ID, for opponent create placeholder ID from name
  const getCurrentBatterId = () => {
    const currentLineup = getCurrentBattingLineup();
    const batterIdOrName = currentLineup[currentBatterIndex];
    
    if (isTeamBatting()) {
      return batterIdOrName; // Return actual player ID
    } else {
      // For opponent batters, create a consistent placeholder ID from the name
      return batterIdOrName ? `opponent-${batterIdOrName.replace(/\s+/g, '-').toLowerCase()}` : null;
    }
  };

  const currentBatterId = getCurrentBatterId();

  // Get current ball/strike count for display
  const getCurrentCount = () => {
    if (!allPitches || !game) return { balls: 0, strikes: 0 };

    const currentLineup = getCurrentBattingLineup();
    const batterIdOrName = currentLineup[currentBatterIndex];
    const batterName = isTeamBatting() 
      ? players?.find(p => p.id === batterIdOrName)?.playerName || batterIdOrName
      : batterIdOrName;

    const pitcherName = isTeamBatting() 
      ? currentPitcher // Opponent pitcher name
      : players?.find(p => p.id === currentPitcher)?.playerName; // Team pitcher name

    // Find the most recent at-bat for this batter/pitcher combo in current inning
    const recentPitches = Array.isArray(allPitches) ? allPitches
      .filter((pitch: any) => 
        pitch.atBat?.batterName === batterName && 
        pitch.atBat?.pitcherName === pitcherName &&
        pitch.atBat?.inning === ((game as any)?.inning || 1) &&
        pitch.atBat?.halfInning === ((game as any)?.halfInning || "top")
      )
      .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) : [];

    if (recentPitches.length > 0) {
      const currentAtBat = recentPitches[0].atBat;
      
      // If this at-bat has a result (walk, strikeout, etc.), start fresh count
      if (currentAtBat.result) {
        return { balls: 0, strikes: 0 };
      }
      
      return { 
        balls: currentAtBat.balls || 0, 
        strikes: currentAtBat.strikes || 0 
      };
    }

    return { balls: 0, strikes: 0 };
  };

  const currentCount = getCurrentCount();

  const form = useForm<PitchFormData>({
    resolver: zodResolver(pitchSchema),
    defaultValues: {
      pitchType: "",
      umpireCall: "strike",
    },
  });

  const logPitchMutation = useMutation({
    mutationFn: async (data: PitchFormData) => {
      // Get current game state to track outs correctly
      const gameResponse = await apiRequest("GET", `/api/games/${gameId}`);
      const game = await gameResponse.json();
      
      // Get current lineup from the game
      const lineup = (game as any)?.lineup;
      
      // Determine which team is batting based on home/away and inning half
      const isTeamBatting = () => {
        if (game.homeTeam) {
          return game.halfInning === "bottom";
        } else {
          return game.halfInning === "top";
        }
      };

      // Get current batting lineup based on who's batting
      const getCurrentBattingLineup = () => {
        if (isTeamBatting()) {
          return lineup?.team?.battingOrder || [];
        } else {
          return lineup?.opponent?.battingOrder || [];
        }
      };

      // Get current batter info - handle both team players and opponents
      const getCurrentBatterInfo = () => {
        const currentLineup = getCurrentBattingLineup();
        const batterIdOrName = currentLineup[currentBatterIndex];
        
        if (isTeamBatting()) {
          // For team batters, find the actual player record
          const selectedBatter = players?.find(p => p.id === batterIdOrName);
          if (!selectedBatter) {
            throw new Error("Invalid batter selection");
          }
          
          // Use playerId if it exists (real user), otherwise use name (manual entry)
          return selectedBatter.playerId 
            ? { batterId: selectedBatter.playerId, batterName: null }
            : { batterId: null, batterName: selectedBatter.playerName };
        } else {
          return {
            batterId: null, // No ID for opponent players
            batterName: batterIdOrName // Use the opponent name
          };
        }
      };

      const { batterId, batterName } = getCurrentBatterInfo();
      
      // Handle pitcher info - check if it's a team pitcher (ID) or opponent pitcher (name)
      let pitcherInfo;
      
      if (isTeamBatting()) {
        // Team is batting, opponent is pitching - use pitcher name
        if (!currentPitcher) {
          throw new Error("Please enter the opponent pitcher's name before logging pitches");
        }
        pitcherInfo = { pitcherId: null, pitcherName: currentPitcher };
      } else {
        // Opponent is batting, team is pitching - use pitcher ID
        const selectedPitcher = players?.find(p => p.id === currentPitcher);
        if (!selectedPitcher) {
          throw new Error("Please select a valid pitcher from your team roster before logging pitches");
        }
        
        pitcherInfo = selectedPitcher.playerId 
          ? { pitcherId: selectedPitcher.playerId, pitcherName: null }
          : { pitcherId: null, pitcherName: selectedPitcher.playerName };
      }
      
      if (!batterId && !batterName) {
        throw new Error("Please select a current batter before logging pitches");
      }
      if (!pitcherInfo.pitcherId && !pitcherInfo.pitcherName) {
        throw new Error("Please select a current pitcher before logging pitches");
      }

      // Check if there's an existing ongoing at-bat for this batter/pitcher combo
      // Use a simpler approach - check recent pitches to find ongoing at-bat
      let atBat: any;
      let pitchNumber = 1;
      
      try {
        // Get recent pitches for this game
        const pitchesResponse = await apiRequest("GET", `/api/games/${gameId}/pitches`);
        const allPitches = await pitchesResponse.json();
        
        // Look for the most recent pitch from the same batter that didn't end the at-bat
        const recentPitches = allPitches
          .filter((pitch: any) => 
            pitch.atBat?.batterName === batterName && 
            pitch.atBat?.pitcherName === pitcherInfo.pitcherName &&
            pitch.atBat?.inning === (game.inning || 1) &&
            pitch.atBat?.halfInning === (game.halfInning || "top") &&
            !pitch.result // No result means at-bat didn't end with this pitch
          )
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
          
        console.log("Debug at-bat detection:", {
          batterName,
          pitcherName: pitcherInfo.pitcherName,
          inning: game.inning || 1,
          halfInning: game.halfInning || "top",
          allPitchesCount: allPitches.length,
          recentPitchesCount: recentPitches.length,
          recentPitches: recentPitches.slice(0, 3) // Show first 3 for debugging
        });
          
        
        if (recentPitches.length > 0) {
          // Use the at-bat from the most recent pitch
          const mostRecentPitch = recentPitches[0];
          atBat = mostRecentPitch.atBat;
          
          // Count pitches in this at-bat to get the next pitch number
          const atBatPitches = allPitches.filter((pitch: any) => pitch.atBatId === atBat.id);
          pitchNumber = atBatPitches.length + 1;
          
        } else {
          // Create new at-bat
          const atBatData = {
            gameId,
            batterId: batterId,
            batterName: batterName,
            pitcherId: pitcherInfo.pitcherId,
            pitcherName: pitcherInfo.pitcherName,
            inning: game.inning || 1,
            halfInning: game.halfInning || "top",
            outs: game.outs || 0,
          };
          
          const atBatResponse = await apiRequest("POST", "/api/at-bats", atBatData);
          atBat = await atBatResponse.json();
        }
      } catch (error) {
        console.error("Error checking for ongoing at-bats:", error);
        // If we can't get pitches, create a new at-bat
        const atBatData = {
          gameId,
          batterId: batterId,
          batterName: batterName,
          pitcherId: pitcherInfo.pitcherId,
          pitcherName: pitcherInfo.pitcherName,
          inning: game.inning || 1,
          halfInning: game.halfInning || "top",
          outs: game.outs || 0,
        };
        
        const atBatResponse = await apiRequest("POST", "/api/at-bats", atBatData);
        atBat = await atBatResponse.json();
      }
      
      // Validate that a zone is selected for accurate stats
      if (!selectedZone) {
        throw new Error("Please select a strike zone location before logging the pitch");
      }

      // Create the pitch with the correct at-bat ID and pitch number
      const pitchData = {
        ...data,
        atBatId: atBat.id,
        pitchNumber: pitchNumber,
        location: selectedZone,
      };
      await apiRequest("POST", "/api/pitches", pitchData);
      
      // **AUTOMATIC GAME LOGIC - Update ball/strike counts and auto-determine results**
      let currentBalls = atBat.balls || 0;
      let currentStrikes = atBat.strikes || 0;
      let autoResult = data.result; // Start with manual result if provided
      
      // Update ball/strike counts based on umpire call (if no manual result)
      if (!autoResult || autoResult === "") {
        if (data.umpireCall === "ball") {
          currentBalls += 1;
          // Auto-walk on 4 balls
          if (currentBalls >= 4) {
            autoResult = "walk";
          }
        } else if (data.umpireCall === "strike" || data.umpireCall === "called_strike" || data.umpireCall === "foul" || data.umpireCall === "in_play") {
          // Strike, called strike, foul, and in_play count as strikes for the count
          if (data.umpireCall === "foul" && currentStrikes >= 2) {
            // Foul with 2 strikes doesn't advance count
          } else {
            currentStrikes += 1;
            // Auto-strikeout on 3 strikes
            if (currentStrikes >= 3) {
              autoResult = "strikeout";
            }
          }
          // Note: foul with 2 strikes does NOT add a strike or end at-bat
        }
        // "in_play" calls would typically have a manual result provided
      }
      
      // Update the at-bat with new counts and auto-determined result
      const atBatUpdates: any = {
        balls: currentBalls,
        strikes: currentStrikes
      };
      
      // If auto-result was determined, include it
      if (autoResult && autoResult !== "") {
        atBatUpdates.result = autoResult;
      }
      
      console.log("Updating at-bat with counts:", {
        atBatId: atBat.id,
        currentBalls,
        currentStrikes,
        autoResult,
        atBatUpdates
      });
      
      await apiRequest("PATCH", `/api/at-bats/${atBat.id}`, atBatUpdates);
      
      console.log("At-bat updated successfully with balls/strikes");
      
      // **END AUTOMATIC LOGIC**
      
      // Check if this pitch resulted in an at-bat ending result (using auto-determined result)
      const outResults = ["strikeout", "strikeout_looking", "groundout", "flyout", "sac_fly", "doubleplay"];
      const hitResults = ["single", "double", "triple", "homerun"];
      const atBatEndingResults = [...outResults, ...hitResults, "walk", "hit_by_pitch", "error"];
      
      let gameUpdates: any = {};
      let teamsSwitched = false;
      
      console.log("🔍 CHECKING BATTER ADVANCEMENT CONDITIONS:", {
        autoResult,
        atBatEndingResults,
        isAtBatEnding: autoResult && atBatEndingResults.includes(autoResult),
        teamsSwitched,
        shouldAdvance: autoResult && atBatEndingResults.includes(autoResult) && !teamsSwitched
      });
      
      // Handle outs - update outs count and potentially switch sides (use auto-determined result)
      if (autoResult && outResults.includes(autoResult)) {
        // Double play counts as 2 outs, others count as 1
        const outsToAdd = autoResult === "doubleplay" ? 2 : 1;
        let newOuts = (game.outs || 0) + outsToAdd;
        let newHalfInning = game.halfInning || "top";
        let newInning = game.inning || 1;
        
        // If 3 or more outs, switch sides
        if (newOuts >= 3) {
          newOuts = 0;
          teamsSwitched = true;
          if (newHalfInning === "top") {
            newHalfInning = "bottom";
          } else {
            newHalfInning = "top";
            newInning += 1; // Advance inning when both teams have batted
          }
        }
        
        gameUpdates = {
          outs: newOuts,
          halfInning: newHalfInning,
          inning: newInning
        };
      }
      
      // **BASE RUNNER LOGIC** - Handle base running for all at-bat ending results
      if (autoResult && atBatEndingResults.includes(autoResult)) {
        if (!teamsSwitched) {
          // Get current base state
          const currentFirst = game.firstBase || null;
          const currentSecond = game.secondBase || null;
          const currentThird = game.thirdBase || null;
          
          // Calculate new base state and runs scored based on result
          let newFirst = currentFirst, newSecond = currentSecond, newThird = currentThird; // Default: runners stay put
          let runsScored = 0;
          
          const currentBatterName = isTeamBatting()
            ? players?.find(p => p.id === currentBatterId)?.playerName || "Unknown"
            : getCurrentBattingLineup()[currentBatterIndex] || "Unknown";

          if (autoResult === "walk" || autoResult === "hit_by_pitch") {
            // Walk/HBP: Batter to first, force advance only if bases loaded
            newFirst = currentBatterName;
            newSecond = currentFirst || currentSecond;
            newThird = (currentFirst && currentSecond) ? currentSecond : currentThird;
            // If bases were loaded, runner from third scores
            if (currentFirst && currentSecond && currentThird) {
              runsScored = 1;
            }
          } else if (autoResult === "single") {
            // Single: More realistic base running
            newFirst = currentBatterName;
            
            // Runner from 1st usually goes to 2nd (conservative)
            if (currentFirst) {
              newSecond = currentFirst;
            }
            
            // Runner from 2nd has 75% chance to score, 25% to stay at 3rd
            if (currentSecond) {
              const runnersCore = Math.random() < 0.75;
              if (runnersCore) {
                runsScored++;
              } else {
                newThird = currentSecond;
              }
            }
            
            // Runner from 3rd almost always scores on a single (90% chance)
            if (currentThird) {
              const runnerScores = Math.random() < 0.9;
              if (runnerScores) {
                runsScored++;
              } else {
                // In rare cases, runner might hold at third
                if (!newThird) newThird = currentThird;
              }
            }
          } else if (autoResult === "double") {
            // Double: Batter to second, advance all runners two bases
            newSecond = currentBatterName;
            newThird = currentFirst;
            // Runners from second and third score
            if (currentSecond) runsScored++;
            if (currentThird) runsScored++;
          } else if (autoResult === "triple") {
            // Triple: Batter to third, all runners score
            newThird = currentBatterName;
            // All base runners score
            if (currentFirst) runsScored++;
            if (currentSecond) runsScored++;
            if (currentThird) runsScored++;
          } else if (autoResult === "homerun") {
            // Home run: Batter and all runners score, bases empty
            runsScored = 1; // Batter scores
            if (currentFirst) runsScored++;
            if (currentSecond) runsScored++;
            if (currentThird) runsScored++;
            // All bases clear
            newFirst = null;
            newSecond = null;
            newThird = null;
          } else if (outResults.includes(autoResult)) {
            // Outs: Batter is out, runners generally stay put
            // For flyouts, groundouts, strikeouts - runners normally stay on base
            
            // Special case: Sac Fly allows runner from third to score
            if (autoResult === "sac_fly" && currentThird) {
              runsScored = 1;
              newThird = null; // Runner scores from third
            }
            
            if (autoResult === "error") {
              // On errors, batter reaches first safely, runners may advance
              newFirst = currentBatterName;
              newSecond = currentFirst || currentSecond;
              newThird = (currentFirst && currentSecond) ? currentSecond : currentThird;
              // If bases were loaded, runner from third scores
              if (currentFirst && currentSecond && currentThird) {
                runsScored = 1;
              }
            }
            // For flyouts, groundouts, strikeouts, doubleplay: runners stay put (no changes needed)
          }
          
          // Add base updates to game updates
          gameUpdates.firstBase = newFirst;
          gameUpdates.secondBase = newSecond;
          gameUpdates.thirdBase = newThird;
          
          // **AUTOMATIC SCORING** - Add runs scored to appropriate team
          if (runsScored > 0) {
            const currentTeamScore = game.teamScore || 0;
            const currentOpponentScore = game.opponentScore || 0;
            
            if (isTeamBatting()) {
              // Team is batting - add to team score
              gameUpdates.teamScore = currentTeamScore + runsScored;
            } else {
              // Opponent is batting - add to opponent score  
              gameUpdates.opponentScore = currentOpponentScore + runsScored;
            }
          }
        }
      }
      
      // **CLEAR BASES ON INNING CHANGE** - When teams switch, clear all bases
      if (teamsSwitched) {
        gameUpdates.firstBase = null;
        gameUpdates.secondBase = null;
        gameUpdates.thirdBase = null;
      }
      
      // At-bat is already updated above with counts and result
      
      // **SIMPLIFIED BATTER ADVANCEMENT** - If user selected any at-bat ending result, advance batter
      const userSelectedResult = data.result; // Direct from form data
      const isAtBatEnding = userSelectedResult && userSelectedResult !== "";
      
      console.log("🏏 BATTER ADVANCEMENT CHECK:", {
        userSelectedResult,
        isAtBatEnding,
        teamsSwitched,
        currentBatterIndex
      });
      
      if (isAtBatEnding && !teamsSwitched) {
        // User manually selected an at-bat ending result - advance batter
        const currentLineup = getCurrentBattingLineup();
        const nextBatterIndex = (currentBatterIndex + 1) % currentLineup.length;
        
        console.log("🏏 ADVANCING BATTER:", {
          currentBatterIndex,
          nextBatterIndex,
          teamBatting: isTeamBatting(),
          lineupLength: currentLineup.length,
          selectedResult: userSelectedResult
        });
        
        // Update the batter index both in local state AND persist to database
        onBatterAdvance(nextBatterIndex);
        
        // Also persist the batter index to the database
        if (isTeamBatting()) {
          gameUpdates.teamBatterIndex = nextBatterIndex;
          console.log("💾 Setting teamBatterIndex to:", nextBatterIndex);
        } else {
          gameUpdates.opponentBatterIndex = nextBatterIndex;
          console.log("💾 Setting opponentBatterIndex to:", nextBatterIndex);
        }
      }
      
      // Update game state if there are changes
      if (Object.keys(gameUpdates).length > 0) {
        console.log("📤 Sending game updates:", gameUpdates);
        await apiRequest("PATCH", `/api/games/${gameId}`, gameUpdates);
        console.log("✅ Game updates sent successfully");
      }
    },
    onSuccess: () => {
      // Force invalidate all queries to ensure fresh data
      queryClient.invalidateQueries();
      
      // Specifically invalidate game pitches for immediate refresh
      queryClient.refetchQueries({ queryKey: ["/api/games", gameId, "pitches"] });
      toast({
        title: "Success",
        description: "Pitch logged successfully",
      });
      onClose();
      form.reset();
      setSelectedZone("");
      setSelectedCall("");
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
        return;
      }
      toast({
        title: "Error",
        description: "Failed to log pitch",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (data: PitchFormData) => {
    logPitchMutation.mutate(data);
  };

  const handleZoneSelect = (zoneId: string) => {
    setSelectedZone(zoneId);
  };

  const handleCallSelect = (call: string) => {
    setSelectedCall(call);
    form.setValue("umpireCall", call as "strike" | "called_strike" | "ball" | "foul" | "in_play");
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent 
        className="max-w-xl overflow-hidden flex flex-col"
        style={{ maxHeight: '85vh', height: 'auto' }}
      >
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="flex items-center justify-between">
            <span>Log Pitch</span>
            {/* Current Ball/Strike Count */}
            <div className="bg-gray-100 px-3 py-1 rounded-md">
              <span className="text-lg font-mono font-bold" data-testid="text-current-count">
                {currentCount.balls}-{currentCount.strikes}
              </span>
              <span className="text-xs text-gray-600 ml-2">B-S</span>
            </div>
          </DialogTitle>
          {/* Current Player Info */}
          <div className="text-sm text-gray-600 mt-2">
            <div className="flex justify-between">
              <span>
                <strong>Batter #{currentBatterIndex + 1}:</strong> {
                  isTeamBatting() 
                    ? players?.find(p => p.id === currentBatterId)?.playerName || "Not selected"
                    : getCurrentBattingLineup()[currentBatterIndex] || "Not selected"
                }
              </span>
              <span>
                <strong>Pitcher:</strong> {
                  isTeamBatting() 
                    ? currentPitcher || "Not selected" // Opponent pitcher (name string)
                    : players?.find(p => p.id === currentPitcher)?.playerName || "Not selected" // Team pitcher (ID lookup)
                }
              </span>
            </div>
          </div>
        </DialogHeader>
        <div 
          className="flex-1 overflow-y-auto p-4" 
          style={{ maxHeight: '60vh' }}
        >
          <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <FormField
                control={form.control}
                name="pitchType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Pitch Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger data-testid="select-pitch-type">
                          <SelectValue placeholder="Select pitch type..." />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="fastball">Fastball</SelectItem>
                        <SelectItem value="slider">Slider</SelectItem>
                        <SelectItem value="changeup">Changeup</SelectItem>
                        <SelectItem value="curveball">Curveball</SelectItem>
                        <SelectItem value="knuckleball">Knuckleball</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="velocity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Velocity (MPH)</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        placeholder="85"
                        min="40"
                        max="110"
                        data-testid="input-velocity"
                        {...field}
                        onChange={(e) => field.onChange(e.target.value ? Number(e.target.value) : undefined)}
                        value={field.value || ""}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <FormLabel>Umpire Call</FormLabel>
                <div className="grid grid-cols-2 gap-3 mt-2">
                  {["strike", "called_strike", "ball", "foul", "in_play"].map((call) => (
                    <Button
                      key={call}
                      type="button"
                      variant="outline"
                      className={`${
                        selectedCall === call
                          ? "bg-baseball-green-500 text-white border-baseball-green-500"
                          : "border-gray-300 hover:bg-gray-50"
                      }`}
                      onClick={() => handleCallSelect(call)}
                      data-testid={`button-call-${call}`}
                    >
                      {call === "strike" ? "Swing & Miss" : call === "called_strike" ? "Called Strike" : call.charAt(0).toUpperCase() + call.slice(1)}
                    </Button>
                  ))}
                </div>
              </div>
              <div>
                <FormLabel>Strike Zone Location</FormLabel>
                <div className="grid grid-cols-3 gap-1 w-32 mt-2">
                  {STRIKE_ZONES.map((zone) => (
                    <Button
                      key={zone.id}
                      type="button"
                      variant="outline"
                      className={`w-10 h-10 text-xs font-medium ${
                        selectedZone === zone.id
                          ? "bg-baseball-green-500 text-white border-baseball-green-500"
                          : "border-gray-300 hover:bg-baseball-green-100"
                      }`}
                      onClick={() => handleZoneSelect(zone.id)}
                      data-testid={`button-zone-${zone.id}`}
                    >
                      {zone.label}
                    </Button>
                  ))}
                </div>
              </div>
            </div>

            <FormField
              control={form.control}
              name="result"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Result (if applicable)</FormLabel>
                  <Select onValueChange={field.onChange} defaultValue={field.value}>
                    <FormControl>
                      <SelectTrigger data-testid="select-result">
                        <SelectValue placeholder="Select result..." />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="max-h-60 overflow-y-auto">
                      <SelectItem value="single">Single</SelectItem>
                      <SelectItem value="double">Double</SelectItem>
                      <SelectItem value="triple">Triple</SelectItem>
                      <SelectItem value="homerun">Home Run</SelectItem>
                      <SelectItem value="strikeout">Strikeout</SelectItem>
                      <SelectItem value="walk">Walk</SelectItem>
                      <SelectItem value="hit_by_pitch">Hit by Pitch</SelectItem>
                      <SelectItem value="groundout">Ground Out</SelectItem>
                      <SelectItem value="flyout">Fly Out</SelectItem>
                      <SelectItem value="doubleplay">Double Play</SelectItem>
                      <SelectItem value="error">Error</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end space-x-4 pt-4">
              <Button type="button" variant="outline" onClick={onClose} data-testid="button-cancel">
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={logPitchMutation.isPending}
                className="bg-baseball-green-600 hover:bg-baseball-green-700"
                data-testid="button-save-pitch"
              >
                <i className="fas fa-save mr-2"></i>
                {logPitchMutation.isPending ? "Saving..." : "Log Pitch"}
              </Button>
            </div>
          </form>
          </Form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
