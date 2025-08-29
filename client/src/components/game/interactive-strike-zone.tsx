import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { TeamPlayer, Game } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

interface InteractiveStrikeZoneProps {
  gameId: string;
  currentBatterIndex: number;
  currentPitcher: string;
  teamId: string;
  onBatterAdvance: (newIndex: number) => void;
  getNextBatter?: () => string;
}

const PITCH_TYPES = [
  { id: "fastball", label: "FB", color: "bg-red-500" },
  { id: "slider", label: "SL", color: "bg-blue-500" },
  { id: "changeup", label: "CH", color: "bg-green-500" },
  { id: "curveball", label: "CB", color: "bg-purple-500" },
];

const UMPIRE_CALLS = [
  { id: "strike", label: "Swing & Miss", color: "bg-red-500" },
  { id: "called_strike", label: "Called Strike", color: "bg-red-600" },
  { id: "ball", label: "Ball", color: "bg-blue-500" },
  { id: "foul", label: "Foul", color: "bg-yellow-500" },
  { id: "in_play", label: "In Play", color: "bg-green-500" },
];

const RESULTS = [
  { id: "single", label: "1B" },
  { id: "double", label: "2B" },
  { id: "triple", label: "3B" },
  { id: "homerun", label: "HR" },
  { id: "walk", label: "BB" },
  { id: "strikeout", label: "K" },
  { id: "strikeout_looking", label: "K Looking" },
  { id: "groundout", label: "GO" },
  { id: "flyout", label: "FO" },
  { id: "sac_fly", label: "Sac Fly" },
  { id: "hit_by_pitch", label: "HBP" },
  { id: "doubleplay", label: "DP" },
  { id: "error", label: "E" },
];

export default function InteractiveStrikeZone({
  gameId,
  currentBatterIndex,
  currentPitcher,
  teamId,
  onBatterAdvance,
  getNextBatter,
}: InteractiveStrikeZoneProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  
  const [selectedZone, setSelectedZone] = useState<string>("");
  const [selectedPitchType, setSelectedPitchType] = useState<string>("");
  const [selectedCall, setSelectedCall] = useState<string>("");
  const [selectedResult, setSelectedResult] = useState<string>("");
  const [velocity, setVelocity] = useState<string>("");
  const [showPitchModal, setShowPitchModal] = useState(false);

  const { data: players } = useQuery<TeamPlayer[]>({
    queryKey: ["/api/teams", teamId, "players"],
    enabled: !!teamId,
    retry: false,
  });

  const { data: game } = useQuery<Game>({
    queryKey: ["/api/games", gameId],
    enabled: !!gameId,
    retry: false,
  });

  const { data: stats } = useQuery<{
    strikeZoneData?: Array<{ zone: string; count: number }>;
  }>({
    queryKey: ["/api/games", gameId, "stats"],
    retry: false,
  });

  // Get all game pitches to create batter-specific heatmap
  const { data: allPitches } = useQuery<Array<{
    id: string;
    atBatId: string;
    pitchNumber: number;
    pitchType: string;
    velocity?: number;
    umpireCall: string;
    result?: string;
    location?: string;
    atBat: {
      batterName?: string;
      batterId?: string;
    };
  }>>({
    queryKey: ["/api/games", gameId, "pitches"],
    enabled: !!gameId,
    retry: false,
  });

  const lineup = (game as any)?.lineup;

  // Determine which team is batting based on home/away and inning half
  const isTeamBatting = () => {
    if (!game) return true;
    
    if ((game as any).homeTeam) {
      return (game as any).halfInning === "bottom";
    } else {
      return (game as any).halfInning === "top";
    }
  };

  // Get current batting lineup based on who's batting
  const getCurrentBattingLineup = () => {
    if (!game || !lineup) return [];
    
    const teamBatting = isTeamBatting();
    
    if (teamBatting) {
      return lineup?.team?.battingOrder || [];
    } else {
      return lineup?.opponent?.battingOrder || [];
    }
  };

  // Simple count calculation from pitches in current at-bat
  const getCurrentCount = () => {
    if (!Array.isArray(allPitches) || !game) return { balls: 0, strikes: 0 };

    // Use the same logic as getCurrentBatter to get the real current batter
    const ongoingAtBat = allPitches
      .filter((pitch: any) => 
        pitch.atBat?.inning === game.inning &&
        pitch.atBat?.halfInning === game.halfInning &&
        (!pitch.atBat?.result || pitch.atBat?.result === "")
      )
      .pop();
    
    const batterName = ongoingAtBat?.atBat?.batterName || 
      (() => {
        const currentLineup = getCurrentBattingLineup();
        const batterIdOrName = currentLineup[currentBatterIndex];
        return isTeamBatting() 
          ? players?.find(p => p.id === batterIdOrName)?.playerName || batterIdOrName
          : batterIdOrName;
      })();

    const pitcherName = isTeamBatting() 
      ? currentPitcher
      : players?.find(p => p.id === currentPitcher)?.playerName;

    // Find pitches for current batter in current inning without a result
    const currentAtBatPitches = allPitches.filter((pitch: any) => {
      const atBat = pitch.atBat;
      return (
        atBat?.batterName === batterName &&
        atBat?.pitcherName === pitcherName &&
        atBat?.inning === ((game as any)?.inning || 1) &&
        atBat?.halfInning === ((game as any)?.halfInning || "top") &&
        !atBat?.result // Only count pitches from ongoing at-bat
      );
    });

    // Count balls and strikes directly from the pitches
    let balls = 0;
    let strikes = 0;
    
    currentAtBatPitches.forEach((pitch: any) => {
      if (pitch.umpireCall === "ball") {
        balls++;
      } else if (pitch.umpireCall === "strike" || pitch.umpireCall === "called_strike") {
        strikes++;
      } else if (pitch.umpireCall === "foul" && strikes < 2) {
        strikes++; // Foul only counts as strike if less than 2 strikes
      }
    });
    return { balls, strikes };
  };

  const currentCount = getCurrentCount();

  // Generate heatmap data for zones - filtered by current pitching context
  const generateHeatmapData = () => {
    if (!allPitches || !game) {
      return Array.from({ length: 9 }, (_, i) => ({
        zone: i + 1,
        count: 0,
        intensity: "very-low"
      }));
    }

    // Determine who's currently pitching based on batting context
    const teamBatting = isTeamBatting();
    
    // Filter pitches based on pitching context:
    // When team is batting (opponent pitching): show opponent pitcher data
    // When opponent is batting (team pitching): show team pitcher data
    const contextualPitches = allPitches.filter(pitch => {
      if (!(pitch.atBat as any)?.pitcherName) return false;
      
      // Check if pitcher is from the team by seeing if they're in our players list
      const isTeamPitcher = players?.some(p => p.playerName === (pitch.atBat as any)?.pitcherName);
      
      if (teamBatting) {
        // Team is batting, show opponent pitcher data (non-team pitchers)
        return !isTeamPitcher;
      } else {
        // Opponent is batting, show team pitcher data (team pitchers)
        return isTeamPitcher;
      }
    });

    // Count pitches by zone
    const zoneCounts: Record<string, number> = {};
    contextualPitches.forEach(pitch => {
      if (pitch.location) {
        zoneCounts[pitch.location] = (zoneCounts[pitch.location] || 0) + 1;
      }
    });

    const maxCount = Math.max(...Object.values(zoneCounts), 1);
    
    return Array.from({ length: 9 }, (_, i) => {
      const zoneNumber = i + 1;
      const count = zoneCounts[zoneNumber.toString()] || 0;
      
      let intensity = "very-low";
      if (count > 0) {
        const ratio = count / maxCount;
        if (ratio >= 0.8) intensity = "very-high";
        else if (ratio >= 0.6) intensity = "high";
        else if (ratio >= 0.4) intensity = "medium";
        else if (ratio >= 0.2) intensity = "low";
      }
      
      return { zone: zoneNumber, count, intensity };
    });
  };

  const gameHeatmapData = generateHeatmapData();
  
  // Get current pitcher name for context-sensitive zone display
  const getCurrentPitcherName = () => {
    if (!game || !allPitches || allPitches.length === 0) return "Unknown Pitcher";
    
    const teamBatting = isTeamBatting();
    
    if (teamBatting) {
      // Team is batting, show opponent pitcher name
      return currentPitcher || "Opponent Pitcher";
    } else {
      // Opponent is batting, show team pitcher name
      const teamPitcher = players?.find(p => p.id === currentPitcher);
      return teamPitcher?.playerName || currentPitcher || "Team Pitcher";
    }
  };

  const getZoneColor = (intensity: string, isSelected: boolean) => {
    if (isSelected) return "border-4 border-blue-600 bg-blue-100";
    
    switch (intensity) {
      case "very-high": return "bg-red-500 text-white";
      case "high": return "bg-red-400 text-white";
      case "medium": return "bg-yellow-300 text-black";
      case "low": return "bg-green-200 text-black";
      default: return "bg-gray-100 text-black hover:bg-gray-200";
    }
  };

  const getCurrentBatter = () => {
    if (!allPitches || !game) return "Unknown";
    
    // First try to get the current batter from the most recent ongoing at-bat
    const currentAtBats = allPitches.filter((pitch: any) => 
      pitch.atBat?.inning === game.inning &&
      pitch.atBat?.halfInning === game.halfInning &&
      (!pitch.atBat?.result || pitch.atBat?.result === "")
    );
    
    if (currentAtBats.length > 0) {
      // Get the batter name from the most recent ongoing at-bat
      const recentAtBat = currentAtBats[currentAtBats.length - 1];
      const batterName = recentAtBat.atBat?.batterName;
      if (batterName && batterName !== "Unknown") {
        return batterName;
      }
    }
    
    // Fallback to lineup logic if no ongoing at-bats or no name found
    const currentLineup = getCurrentBattingLineup();
    const batterIdOrName = currentLineup[currentBatterIndex];
    
    if (!batterIdOrName) return "Unknown";

    const teamBatting = isTeamBatting();
    
    if (teamBatting) {
      const player = players?.find(p => p.id === batterIdOrName);
      return player?.playerName || batterIdOrName || "Unknown";
    } else {
      return batterIdOrName || "Unknown";
    }
  };

  // Generate batter-specific heatmap data for left side
  const generateBatterHeatmapData = () => {
    if (!allPitches || !game) {
      return Array.from({ length: 9 }, (_, i) => ({
        zone: i + 1,
        count: 0,
        intensity: "very-low"
      }));
    }

    const currentLineup = getCurrentBattingLineup();
    const batterIdOrName = currentLineup[currentBatterIndex];
    const isTeamBatting = game.homeTeam ? game.halfInning === "bottom" : game.halfInning === "top";
    
    // Get current batter name
    let currentBatterName = "";
    if (isTeamBatting) {
      const player = players?.find(p => p.id === batterIdOrName);
      currentBatterName = player?.playerName || batterIdOrName;
    } else {
      currentBatterName = batterIdOrName;
    }

    // Filter pitches for current batter
    const batterPitches = allPitches.filter(pitch => 
      pitch.atBat?.batterName === currentBatterName
    );

    // Count pitches by zone
    const zoneCounts: Record<string, number> = {};
    batterPitches.forEach(pitch => {
      if (pitch.location) {
        zoneCounts[pitch.location] = (zoneCounts[pitch.location] || 0) + 1;
      }
    });

    const maxCount = Math.max(...Object.values(zoneCounts), 1);
    
    return Array.from({ length: 9 }, (_, i) => {
      const zoneNumber = i + 1;
      const count = zoneCounts[zoneNumber.toString()] || 0;
      
      let intensity = "very-low";
      if (count > 0) {
        const ratio = count / maxCount;
        if (ratio >= 0.8) intensity = "very-high";
        else if (ratio >= 0.6) intensity = "high";
        else if (ratio >= 0.4) intensity = "medium";
        else if (ratio >= 0.2) intensity = "low";
      }
      
      return { zone: zoneNumber, count, intensity };
    });
  };

  const batterHeatmapData = generateBatterHeatmapData();

  const logPitchMutation = useMutation({
    mutationFn: async () => {
      if (!selectedPitchType || !selectedCall) {
        throw new Error("Please select pitch type and call");
      }

      if (!game) {
        throw new Error("Game data not available");
      }


      const currentLineup = getCurrentBattingLineup();
      const isTeamBatting = game.homeTeam ? game.halfInning === "bottom" : game.halfInning === "top";
      const batterIdOrName = currentLineup[currentBatterIndex];

      // At-bat detection logic - check if current at-bat exists
      const currentBatterName = isTeamBatting 
        ? (players?.find(p => p.id === batterIdOrName)?.playerName || batterIdOrName)
        : batterIdOrName;
      

      // Check if there's an existing at-bat in progress for this batter/pitcher/inning
      const existingAtBatResponse = await apiRequest("GET", `/api/games/${gameId}/pitches`);
      const allGamePitches = await existingAtBatResponse.json();
      
      // Find the most recent at-bat for this combination
      const currentAtBat = allGamePitches
        .filter((pitch: any) => 
          pitch.atBat?.batterName === currentBatterName &&
          pitch.atBat?.pitcherName === currentPitcher &&
          pitch.atBat?.inning === game.inning &&
          pitch.atBat?.halfInning === game.halfInning &&
          pitch.atBat?.outs === game.outs
        )
        .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];

      let atBat;
      
      if (currentAtBat?.atBat) {
        // Use existing at-bat
        atBat = currentAtBat.atBat;
      } else {
        // Create new at-bat
        const atBatData = {
          gameId,
          batterId: null, // Team players are manual entries, not linked user accounts
          batterName: currentBatterName,
          pitcherId: null, // Pitchers are also manual entries  
          pitcherName: currentPitcher,
          inning: game.inning || 1,
          halfInning: game.halfInning || "top",
          outs: game.outs || 0,
        };

        const atBatResponse = await apiRequest("POST", "/api/at-bats", atBatData);
        atBat = await atBatResponse.json();
      }

      // Get current pitch count for this at-bat
      const existingPitchesInAtBat = allGamePitches.filter((pitch: any) => pitch.atBatId === atBat.id);
      const pitchNumber = existingPitchesInAtBat.length + 1;

      // Validate that a zone is selected for accurate stats
      if (!selectedZone) {
        throw new Error("Please tap a strike zone location before logging the pitch");
      }
      
      // Create pitch
      const pitchData = {
        atBatId: atBat.id,
        pitchNumber,
        pitchType: selectedPitchType,
        velocity: velocity ? parseFloat(velocity) : null,
        umpireCall: selectedCall,
        result: selectedResult || null,
        location: selectedZone,
      };
      
      await apiRequest("POST", "/api/pitches", pitchData);

      // **AUTOMATIC GAME LOGIC - Update ball/strike counts and auto-determine results**
      // Get the LATEST at-bat data to ensure we have current balls/strikes
      const latestAtBatResponse = await apiRequest("GET", `/api/at-bats/${atBat.id}`);
      const latestAtBat = await latestAtBatResponse.json();
      
      let currentBalls = latestAtBat.balls || 0;
      let currentStrikes = latestAtBat.strikes || 0;
      let autoResult = selectedResult; // Start with manual result if provided
      
      
      // Update ball/strike counts based on umpire call (if no manual result)
      if (!autoResult || autoResult === "") {
        if (selectedCall === "ball") {
          currentBalls += 1;
          // Auto-walk on 4 balls
          if (currentBalls >= 4) {
            autoResult = "walk";
          }
        } else if (selectedCall === "strike" || selectedCall === "called_strike") {
          currentStrikes += 1;
          // Auto-strikeout on 3 strikes
          if (currentStrikes >= 3) {
            autoResult = "strikeout";
          }
        } else if (selectedCall === "foul") {
          // Foul ball logic: adds strike ONLY if less than 2 strikes
          if (currentStrikes < 2) {
            currentStrikes += 1;
          }
          // IMPORTANT: Foul with 2 strikes does NOT add a strike or end the at-bat
          // The batter remains alive with 2 strikes (can't strikeout on a foul)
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
      
      await apiRequest("PATCH", `/api/at-bats/${atBat.id}`, atBatUpdates);
      
      // **END AUTOMATIC LOGIC**

      // **GAME STATE AUTOMATION** - Handle outs, inning changes, and batter advancement
      const outResults = ["strikeout", "strikeout_looking", "groundout", "flyout", "sac_fly", "doubleplay"];
      const hitResults = ["single", "double", "triple", "homerun"];
      const atBatEndingResults = [...outResults, ...hitResults, "walk", "hit_by_pitch", "error"];

      let gameUpdates: any = {};
      let teamsSwitched = false;

      // Handle automatic outs from strikeouts (or other out results)
      if (autoResult && outResults.includes(autoResult)) {
        const outsToAdd = autoResult === "doubleplay" ? 2 : 1;
        let newOuts = (game.outs || 0) + outsToAdd;
        let newHalfInning = game.halfInning || "top";
        let newInning = game.inning || 1;


        // Check if side should change (3 outs)
        if (newOuts >= 3) {
          newOuts = 0;
          teamsSwitched = true;
          if (newHalfInning === "top") {
            newHalfInning = "bottom";
          } else {
            newHalfInning = "top";
            newInning += 1;
          }
          
        }

        gameUpdates = {
          outs: newOuts,
          halfInning: newHalfInning,
          inning: newInning
        };
      }

      // Advance to next batter for at-bat ending results
      if (autoResult && atBatEndingResults.includes(autoResult)) {
        if (!teamsSwitched) {
          const nextBatterIndex = (currentBatterIndex + 1) % currentLineup.length;
          onBatterAdvance(nextBatterIndex);
        }
      }

      // Update game state if needed
      if (Object.keys(gameUpdates).length > 0) {
        await apiRequest("PATCH", `/api/games/${gameId}`, gameUpdates);
      }
    },
    onSuccess: () => {
      // Force refresh all data immediately
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "pitches"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "stats"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams", teamId, "games", "live"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams", teamId, "stats"] });
      
      // Force immediate refetch of pitches data
      queryClient.refetchQueries({ queryKey: ["/api/games", gameId, "pitches"] });
      
      toast({
        title: "Success",
        description: "Pitch logged successfully",
      });

      // Reset form
      setSelectedZone("");
      setSelectedPitchType("");
      setSelectedCall("");
      setSelectedResult("");
      setVelocity("");
    },
    onError: (error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Please log in again.",
          variant: "destructive",
        });
      } else {
        toast({
          title: "Error",
          description: error.message || "Failed to log pitch",
          variant: "destructive",
        });
      }
    },
  });

  const canLogPitch = selectedPitchType && selectedCall;

  // Calculate batter-specific pitches for analytics
  const currentBatterName = getCurrentBatter();
  const batterPitches = allPitches?.filter((pitch: any) => pitch.atBat?.batterName === currentBatterName) || [];

  return (
    <div className="space-y-4">
      {/* Two-Grid Layout: Batter Analytics (Left) and Pitcher Analytics (Right) */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* LEFT SIDE - Batter Analytics */}
        <div className="space-y-4">
          <div>
            <h4 className="font-semibold text-gray-900 mb-4">Tap Zone to Log Pitch</h4>
            <div className="bg-gradient-to-br from-blue-50 to-green-50 rounded-lg p-4">
              <div className="grid grid-cols-3 gap-1 w-32 mx-auto">
                {batterHeatmapData.map((zone) => (
                  <button
                    key={`batter-${zone.zone}`}
                    onClick={() => {
                      setSelectedZone(zone.zone.toString());
                      setShowPitchModal(true);
                    }}
                    className={`
                      w-10 h-10 rounded border-2 border-gray-300 flex items-center justify-center text-xs font-bold
                      transition-all duration-200 active:scale-95 hover:border-blue-500
                      ${getZoneColor(zone.intensity, false)}
                    `}
                    data-testid={`batter-zone-${zone.zone}`}
                    title={`Zone ${zone.zone}: ${zone.count} pitches to ${getCurrentBatter()}`}
                  >
                    {zone.count}
                  </button>
                ))}
              </div>
              <p className="text-center text-xs text-gray-600 mt-2">
                Pitches to {getCurrentBatter()} this game
              </p>
              
              {/* Count Display */}
              <div className="text-center mt-3 pt-2 border-t border-gray-200">
                <p className="text-xs text-gray-500">Current Count</p>
                <p className="text-lg font-mono font-bold text-blue-600" data-testid="text-current-count">
                  {currentCount.balls}-{currentCount.strikes}
                </p>
              </div>

              {/* Next Batter Feature */}
              {getNextBatter && (
                <div className="text-center mt-2 pt-2 border-t border-gray-200">
                  <p className="text-xs text-gray-500">Next Up:</p>
                  <p className="text-sm font-medium text-blue-600" data-testid="text-next-batter">
                    {getNextBatter()}
                  </p>
                  <button
                    onClick={() => onBatterAdvance && onBatterAdvance()}
                    className="mt-2 px-3 py-1 bg-blue-600 text-white text-xs rounded hover:bg-blue-700 transition-colors"
                    data-testid="button-advance-batter"
                  >
                    Advance Batter
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT SIDE - Pitcher Analytics */}
        <div className="space-y-4">
          <div>
            <h4 className="font-semibold text-gray-900 mb-4">Pitcher Zone Data</h4>
            <div className="bg-gradient-to-br from-green-50 to-blue-50 rounded-lg p-4">
              <div className="grid grid-cols-3 gap-1 w-32 mx-auto">
                {gameHeatmapData.map((zone) => (
                  <div
                    key={`pitcher-${zone.zone}`}
                    className={`
                      w-10 h-10 rounded border-2 border-gray-300 flex items-center justify-center text-xs font-bold
                      ${getZoneColor(zone.intensity, false)}
                    `}
                    data-testid={`pitcher-zone-${zone.zone}`}
                    title={`Zone ${zone.zone}: ${zone.count} pitches from ${getCurrentPitcherName()}`}
                  >
                    {zone.count}
                  </div>
                ))}
              </div>
              <p className="text-center text-xs text-gray-600 mt-2">
                {getCurrentPitcherName()} location data
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Stats Row Below Both Grids */}
      <div className="grid md:grid-cols-2 gap-6">
        {/* LEFT SIDE - Batter Stats */}
        <div>
          <h4 className="font-semibold text-gray-900 mb-4">
            Key Stats ({getCurrentBatter()})
          </h4>
          <div className="grid grid-cols-2 gap-4">
            <div className="text-center">
              <div className="text-2xl font-bold font-mono text-baseball-green-600">
                {batterPitches.length > 0 
                  ? Math.round((batterPitches.filter((p: any) => 
                      p.umpireCall === 'strike' || 
                      p.umpireCall === 'called_strike' || 
                      p.umpireCall === 'foul'
                    ).length / batterPitches.length) * 100)
                  : 0
                }%
              </div>
              <div className="text-xs text-gray-600">Strike %</div>
            </div>
            <div className="text-center">
              <div className="text-xs font-bold font-mono text-blue-600">
                {batterPitches.length > 0 ? (
                  (() => {
                    const pitchTypes = batterPitches.reduce((acc: Record<string, number>, pitch: any) => {
                      acc[pitch.pitchType] = (acc[pitch.pitchType] || 0) + 1;
                      return acc;
                    }, {} as Record<string, number>);
                    
                    const total = batterPitches.length;
                    return Object.entries(pitchTypes)
                      .filter(([_, count]) => (count as number) > 0)
                      .map(([type, count]) => (
                        <div key={type} className="leading-tight">
                          {Math.round(((count as number) / total) * 100)}% {type.charAt(0).toUpperCase() + type.slice(1)}
                        </div>
                      ));
                  })()
                ) : (
                  <div className="text-gray-400">No Data</div>
                )}
              </div>
              <div className="text-xs text-gray-600">Pitch Mix</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold font-mono text-warning-amber">
                {(() => {
                  const firstPitches = batterPitches.filter((p: any) => p.pitchNumber === 1);
                  return firstPitches.length > 0 
                    ? Math.round((firstPitches.filter((p: any) => 
                        p.umpireCall === 'strike' || 
                        p.umpireCall === 'called_strike' || 
                        p.umpireCall === 'foul'
                      ).length / firstPitches.length) * 100)
                    : 0;
                })()}%
              </div>
              <div className="text-xs text-gray-600">First Pitch Strike %</div>
            </div>
            <div className="text-center">
              <div className="text-xs font-bold font-mono text-orange-600">
                {batterPitches.length > 0 ? (
                  (() => {
                    const firstPitches = batterPitches.filter((p: any) => p.pitchNumber === 1);
                    if (firstPitches.length === 0) return <div className="text-gray-400">No Data</div>;
                    
                    const pitchTypes = firstPitches.reduce((acc: Record<string, number>, pitch: any) => {
                      acc[pitch.pitchType] = (acc[pitch.pitchType] || 0) + 1;
                      return acc;
                    }, {} as Record<string, number>);
                    
                    const total = firstPitches.length;
                    return Object.entries(pitchTypes)
                      .filter(([_, count]) => (count as number) > 0)
                      .map(([type, count]) => (
                        <div key={type} className="leading-tight">
                          {Math.round(((count as number) / total) * 100)}% {type.charAt(0).toUpperCase() + type.slice(1)}
                        </div>
                      ));
                  })()
                ) : (
                  <div className="text-gray-400">No Data</div>
                )}
              </div>
              <div className="text-xs text-gray-600">First Pitch Type</div>
            </div>
            <div className="text-center">
              <div className="text-2xl font-bold font-mono text-purple-600">
                {batterPitches.length}
              </div>
              <div className="text-xs text-gray-600">Total Pitches</div>
            </div>
          </div>
        </div>

        {/* RIGHT SIDE - Pitcher Stats */}
        <div>
          <h4 className="font-semibold text-gray-900 mb-4">
            Pitcher Stats ({getCurrentPitcherName()})
          </h4>
          <div className="grid grid-cols-2 gap-4">
            {(() => {
              // Calculate pitcher-specific pitches for analytics
              const pitcherPitches = allPitches?.filter((pitch: any) => {
                const teamBatting = isTeamBatting();
                const pitcherName = (pitch.atBat as any)?.pitcherName;
                
                if (teamBatting) {
                  // Team is batting, show opponent pitcher data
                  return pitcherName && !players?.some(p => p.playerName === pitcherName);
                } else {
                  // Opponent is batting, show team pitcher data
                  return pitcherName && players?.some(p => p.playerName === pitcherName);
                }
              }) || [];

              return (
                <>
                  <div className="text-center">
                    <div className="text-2xl font-bold font-mono text-baseball-green-600">
                      {pitcherPitches.length > 0 
                        ? Math.round((pitcherPitches.filter((p: any) => 
                            p.umpireCall === 'strike' || 
                            p.umpireCall === 'called_strike' || 
                            p.umpireCall === 'foul'
                          ).length / pitcherPitches.length) * 100)
                        : 0
                      }%
                    </div>
                    <div className="text-xs text-gray-600">Strike %</div>
                  </div>
                  <div className="text-center">
                    <div className="text-xs font-bold font-mono text-blue-600">
                      {pitcherPitches.length > 0 ? (
                        (() => {
                          const pitchTypes = pitcherPitches.reduce((acc: Record<string, number>, pitch: any) => {
                            acc[pitch.pitchType] = (acc[pitch.pitchType] || 0) + 1;
                            return acc;
                          }, {} as Record<string, number>);
                          
                          const total = pitcherPitches.length;
                          return Object.entries(pitchTypes)
                            .filter(([_, count]) => (count as number) > 0)
                            .map(([type, count]) => (
                              <div key={type} className="leading-tight">
                                {Math.round(((count as number) / total) * 100)}% {type.charAt(0).toUpperCase() + type.slice(1)}
                              </div>
                            ));
                        })()
                      ) : (
                        <div className="text-gray-400">No Data</div>
                      )}
                    </div>
                    <div className="text-xs text-gray-600">Pitch Mix</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold font-mono text-warning-amber">
                      {(() => {
                        const firstPitches = pitcherPitches.filter((p: any) => p.pitchNumber === 1);
                        return firstPitches.length > 0 
                          ? Math.round((firstPitches.filter((p: any) => 
                              p.umpireCall === 'strike' || 
                              p.umpireCall === 'called_strike' || 
                              p.umpireCall === 'foul'
                            ).length / firstPitches.length) * 100)
                          : 0;
                      })()}%
                    </div>
                    <div className="text-xs text-gray-600">First Pitch Strike %</div>
                  </div>
                  <div className="text-center">
                    <div className="text-2xl font-bold font-mono text-purple-600">
                      {pitcherPitches.length}
                    </div>
                    <div className="text-xs text-gray-600">Total Pitches</div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      </div>



      {/* Pitch Logging Modal */}
      <Dialog open={showPitchModal} onOpenChange={setShowPitchModal}>
        <DialogContent className="w-[95vw] max-w-md mx-auto">
          <DialogHeader>
            <DialogTitle className="text-center">
              Zone {selectedZone} Pitch Details
            </DialogTitle>
            <DialogDescription className="text-center text-sm text-gray-600">
              Log pitch details for the selected strike zone location
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Pitch Type */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-2">Pitch Type</h4>
              <div className="grid grid-cols-2 gap-2">
                {PITCH_TYPES.map((pitch) => (
                  <button
                    key={pitch.id}
                    onClick={() => setSelectedPitchType(pitch.id)}
                    className={`
                      py-3 px-4 rounded-lg border-2 font-semibold transition-all
                      ${selectedPitchType === pitch.id
                        ? `${pitch.color} text-white border-gray-800`
                        : 'bg-gray-100 text-gray-700 border-gray-300 hover:bg-gray-200'
                      }
                    `}
                  >
                    {pitch.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Umpire Call */}
            <div>
              <h4 className="font-semibold text-gray-900 mb-2">Umpire Call</h4>
              <div className="grid grid-cols-2 gap-2">
                {UMPIRE_CALLS.map((call) => (
                  <button
                    key={call.id}
                    onClick={() => setSelectedCall(call.id)}
                    className={`
                      py-3 px-4 rounded-lg border-2 font-semibold transition-all
                      ${selectedCall === call.id
                        ? `${call.color} text-white border-gray-800`
                        : 'bg-gray-100 text-gray-700 border-gray-300 hover:bg-gray-200'
                      }
                    `}
                  >
                    {call.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Velocity & Result in same row */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">Velocity</h4>
                <input
                  type="number"
                  placeholder="MPH"
                  value={velocity}
                  onChange={(e) => setVelocity(e.target.value)}
                  className="w-full py-2 px-3 border-2 border-gray-300 rounded-lg"
                  min="40"
                  max="110"
                />
              </div>
              <div>
                <h4 className="font-semibold text-gray-900 mb-2">Result</h4>
                <select
                  value={selectedResult}
                  onChange={(e) => setSelectedResult(e.target.value)}
                  className="w-full py-2 px-3 border-2 border-gray-300 rounded-lg"
                >
                  <option value="">None</option>
                  {RESULTS.map((result) => (
                    <option key={result.id} value={result.id}>
                      {result.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowPitchModal(false);
                  setSelectedPitchType("");
                  setSelectedCall("");
                  setSelectedResult("");
                  setVelocity("");
                }}
                className="flex-1"
              >
                Cancel
              </Button>
              <Button
                onClick={() => {
                  logPitchMutation.mutate();
                  setShowPitchModal(false);
                }}
                disabled={!canLogPitch || logPitchMutation.isPending}
                className="flex-1 bg-green-600 hover:bg-green-700"
              >
                {logPitchMutation.isPending ? "Logging..." : "Log Pitch"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}