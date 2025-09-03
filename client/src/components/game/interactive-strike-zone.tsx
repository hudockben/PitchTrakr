import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { isUnauthorizedError } from "@/lib/authUtils";
import type { TeamPlayer, Game } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getNextBatterIndex } from "@/utils/gameLogic";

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

// Helper function to get intensity-based background colors
const getIntensityColor = (intensity: "very-low" | "low" | "medium" | "high" | "very-high") => {
  switch (intensity) {
    case "very-high": return "bg-red-500";
    case "high": return "bg-red-300";
    case "medium": return "bg-yellow-300";
    case "low": return "bg-green-300";
    case "very-low": return "bg-white";
    default: return "bg-white";
  }
};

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
  
  // Manual batter input state
  const [manualBatterName, setManualBatterName] = useState<string>("");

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
    // If manual batter name is set, use it
    if (manualBatterName.trim()) {
      return manualBatterName.trim();
    }
    
    if (!allPitches || !game) return "Unknown";
    
    // Find the most recent at-bat that's currently ongoing (no result)
    const currentAtBats = allPitches.filter((pitch: any) => 
      pitch.atBat?.inning === game.inning &&
      pitch.atBat?.halfInning === game.halfInning &&
      (!pitch.atBat?.result || pitch.atBat?.result === "")
    );
    
    if (currentAtBats.length > 0) {
      // Get the batter name from the most recent ongoing at-bat
      const recentAtBat = currentAtBats[currentAtBats.length - 1];
      return recentAtBat.atBat?.batterName || "Unknown";
    }
    
    // Fallback to lineup logic only if no current at-bats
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

    // Get current batter name (manual override or lineup)
    const currentBatterName = getCurrentBatter();
    
    // Filter pitches for this specific batter across all games
    const batterPitches = allPitches.filter((pitch: any) => 
      pitch.atBat?.batterName === currentBatterName
    );

    // Count pitches by zone for this batter
    const zoneCounts: Record<number, number> = {};
    batterPitches.forEach((pitch: any) => {
      const zone = parseInt(pitch.location);
      if (zone >= 1 && zone <= 9) {
        zoneCounts[zone] = (zoneCounts[zone] || 0) + 1;
      }
    });

    // Find max count to normalize intensity
    const maxCount = Math.max(...Object.values(zoneCounts), 1);

    // Generate heatmap data
    return Array.from({ length: 9 }, (_, i) => {
      const zone = i + 1;
      const count = zoneCounts[zone] || 0;
      
      let intensity: "very-low" | "low" | "medium" | "high" | "very-high" = "very-low";
      if (count > 0) {
        const ratio = count / maxCount;
        if (ratio >= 0.8) intensity = "very-high";
        else if (ratio >= 0.6) intensity = "high";
        else if (ratio >= 0.4) intensity = "medium";
        else if (ratio >= 0.2) intensity = "low";
        else intensity = "very-low";
      }

      return {
        zone,
        count,
        intensity
      };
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

      if (!selectedZone) {
        throw new Error("Please tap a strike zone location before logging the pitch");
      }

      // Get current batter info
      const currentLineup = getCurrentBattingLineup();
      const isTeamBatting = game.homeTeam ? game.halfInning === "bottom" : game.halfInning === "top";
      const batterIdOrName = currentLineup[currentBatterIndex];
      const batterName = isTeamBatting 
        ? (players?.find(p => p.id === batterIdOrName)?.playerName || batterIdOrName)
        : batterIdOrName;
      const pitcherName = isTeamBatting 
        ? currentPitcher
        : players?.find(p => p.id === currentPitcher)?.playerName;

      // Use the new comprehensive server endpoint
      const response = await apiRequest("POST", `/api/games/${gameId}/log-pitch`, {
        pitchType: selectedPitchType,
        velocity: velocity ? parseFloat(velocity) : null,
        location: selectedZone,
        umpireCall: selectedCall,
        result: selectedResult || null,
        batterName,
        pitcherName,
        currentBatterIndex
      });

      const data = await response.json();
      
      // Log for debugging
      console.log("Pitch logged:", `Zone ${selectedZone}, ${selectedPitchType}, ${selectedCall}${selectedResult ? ' - ' + selectedResult : ''}`);
      
      return data;
    },
    onSuccess: (data) => {
      // Check if the pitch resulted in an at-bat ending (and advance batter if needed)
      const { autoResult } = data;
      if (autoResult && ["strikeout", "walk", "single", "double", "triple", "home run", "groundout", "flyout", "lineout", "hit by pitch", "sac_fly", "doubleplay"].includes(autoResult)) {
        // Only advance batter if it's NOT an inning change (3 outs)
        // The inning change detection will handle resetting to 0
        if (!data.gameState || data.gameState.outs > 0) {
          const currentLineup = getCurrentBattingLineup();
          if (currentLineup && currentLineup.length > 0) {
            const nextIndex = (currentBatterIndex + 1) % currentLineup.length;
            console.log(`At-bat ended with ${autoResult}, advancing batter from ${currentBatterIndex} to ${nextIndex}`);
            
            if (onBatterAdvance) {
              onBatterAdvance(nextIndex);
            }
          }
        }
      }
      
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


  return (
    <div className="space-y-4">
      {/* Interactive Strike Zone - Same size as right side */}
      <div className="space-y-6">
        <div>
          <h4 className="font-semibold text-gray-900 mb-4">Tap Zone to Log Pitch</h4>
          <div className="bg-gradient-to-br from-blue-50 to-green-50 rounded-lg p-4">
            <div className="grid grid-cols-3 gap-2 w-48 mx-auto">
              {batterHeatmapData.map((zone) => (
                <button
                  key={`zone-${zone.zone}`}
                  onClick={() => {
                    setSelectedZone(zone.zone.toString());
                    setShowPitchModal(true);
                  }}
                  className={`w-14 h-14 rounded border-2 border-gray-400 ${getIntensityColor(zone.intensity as "very-low" | "low" | "medium" | "high" | "very-high")} hover:bg-blue-50 hover:border-blue-500 flex items-center justify-center text-lg font-bold transition-all duration-200 active:scale-95`}
                  data-testid={`zone-${zone.zone}`}
                  title={`Click to log pitch in zone ${zone.zone}`}
                >
                  {zone.zone}
                </button>
              ))}
            </div>
            {/* Manual Batter Input */}
            <div className="mt-3 px-2">
              <Label htmlFor="manual-batter" className="text-xs text-gray-600 block mb-1">
                Current Batter (manual override):
              </Label>
              <Input
                id="manual-batter"
                type="text"
                value={manualBatterName}
                onChange={(e) => setManualBatterName(e.target.value)}
                placeholder="Type batter name..."
                className="text-xs h-7"
                data-testid="input-manual-batter"
              />
            </div>

            <p className="text-center text-xs text-gray-600 mt-3">
              Click a zone to log a pitch
            </p>
          </div>
        </div>

        {/* Current Batter Stats */}
        <div className="bg-white rounded-lg border p-4">
          <h5 className="font-semibold text-gray-900 mb-3">Current Batter: {getCurrentBatter()}</h5>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">Total Pitches Seen:</span>
              <span className="ml-2 font-semibold">{batterHeatmapData.reduce((sum, zone) => sum + zone.count, 0)}</span>
            </div>
            <div>
              <span className="text-gray-600">Most Pitched Zone:</span>
              <span className="ml-2 font-semibold">
                {batterHeatmapData.find(zone => zone.count === Math.max(...batterHeatmapData.map(z => z.count)))?.zone || "None"}
              </span>
            </div>
          </div>
          <div className="mt-2 text-xs text-gray-500">
            Heatmap shows pitch frequency by zone for this batter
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
                  onChange={(e) => {
                    console.log("Result selected:", e.target.value);
                    setSelectedResult(e.target.value);
                  }}
                  className="w-full py-2 px-3 border-2 border-gray-300 rounded-lg"
                  data-testid="select-result-outcome"
                >
                  <option value="">Select outcome</option>
                  {RESULTS.map((result) => {
                    console.log("Rendering result option:", result.id, result.label);
                    return (
                      <option key={result.id} value={result.id} data-testid={`option-${result.id}`}>
                        {result.label}
                      </option>
                    );
                  })}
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