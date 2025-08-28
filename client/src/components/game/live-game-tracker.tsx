import { useState, useEffect, useMemo } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { Game, TeamPlayer } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import PitchLoggingModal from "./pitch-logging-modal";
import PlayerSubstitutionModal from "./player-substitution-modal";
import InteractiveStrikeZone from "./interactive-strike-zone";

interface LiveGameTrackerProps {
  teamId: string;
  externalPitcherState?: string;
  onPitcherStateChange?: (pitcher: string) => void;
  onCurrentBatterChange?: (batterName: string) => void;
  onCurrentPitcherChange?: (pitcher: string) => void;
}

export default function LiveGameTracker({ 
  teamId, 
  externalPitcherState,
  onPitcherStateChange,
  onCurrentBatterChange,
  onCurrentPitcherChange
}: LiveGameTrackerProps) {
  const { toast } = useToast();
  const [isPitchModalOpen, setIsPitchModalOpen] = useState(false);
  const [isSubstitutionModalOpen, setIsSubstitutionModalOpen] = useState(false);
  const [isOpponentPitcherModalOpen, setIsOpponentPitcherModalOpen] = useState(false);
  const [newOpponentPitcherName, setNewOpponentPitcherName] = useState("");
  const [currentPitcher, setCurrentPitcher] = useState("");

  const { data: liveGames } = useQuery<Game[]>({
    queryKey: ["/api/teams", teamId, "games", "live"],
    retry: false,
  });

  const { data: players } = useQuery<TeamPlayer[]>({
    queryKey: ["/api/teams", teamId, "players"],
    enabled: !!teamId,
    retry: false,
  });

  const currentGame = liveGames?.[0];
  const gameLineup = (currentGame as any)?.lineup;

  const { data: gamePitches, refetch: refetchPitches } = useQuery<any[]>({
    queryKey: ["/api/games", currentGame?.id, "pitches"],
    enabled: !!currentGame?.id,
    retry: false,
    refetchInterval: 2000, // Auto-refresh every 2 seconds for testing
  });

  // Simple approach: Track batter indices for each team separately
  const [teamBatterIndex, setTeamBatterIndex] = useState(0);
  const [opponentBatterIndex, setOpponentBatterIndex] = useState(0);
  
  // Auto-detect current batter from recent game activity
  const detectCurrentBatterIndex = () => {
    if (!gamePitches || !gameLineup || gamePitches.length === 0) return 0;
    
    const teamBatting = isTeamBatting();
    const currentLineup = teamBatting ? gameLineup.team?.battingOrder : gameLineup.opponent?.battingOrder;
    
    if (!currentLineup || currentLineup.length === 0) return 0;
    
    // Find the most recent at-bat for the current batting team
    const recentAtBats = gamePitches
      .filter(pitch => {
        const atBat = pitch.atBat;
        if (!atBat || !atBat.batterName) return false;
        
        // Check if batter is from current batting team
        const batterName = atBat.batterName;
        if (teamBatting) {
          // Team batting: check if batter is a team player
          const isTeamBatter = players?.some(p => p.playerName === batterName);
          return isTeamBatter;
        } else {
          // Opponent batting: check if batter is NOT a team player (opponent)
          const isTeamBatter = players?.some(p => p.playerName === batterName);
          return !isTeamBatter;
        }
      })
      .sort((a, b) => b.pitchNumber - a.pitchNumber);
    
    if (recentAtBats.length === 0) return 0;
    
    // Get the most recent batter name
    const mostRecentBatterName = recentAtBats[0].atBat?.batterName;
    if (!mostRecentBatterName) return 0;
    
    // Find this batter in the current lineup
    let batterIndex = -1;
    if (teamBatting) {
      // For team batters, find by player name
      batterIndex = currentLineup.findIndex((playerId: string) => {
        const player = players?.find(p => p.id === playerId);
        return player?.playerName === mostRecentBatterName;
      });
    } else {
      // For opponent batters, find by name directly
      batterIndex = currentLineup.findIndex((batterName: string) => batterName === mostRecentBatterName);
    }
    
    // If found, return that batter's index. If not found, return 0 (first batter)
    return batterIndex >= 0 ? batterIndex : 0;
  };
  
  // Auto-detect and set batter index on page load/refresh
  useEffect(() => {
    const detectedIndex = detectCurrentBatterIndex();
    if (detectedIndex !== null) {
      const teamBatting = isTeamBatting();
      if (teamBatting) {
        setTeamBatterIndex(detectedIndex);
      } else {
        setOpponentBatterIndex(detectedIndex);
      }
    }
  }, [gamePitches, gameLineup, players, currentGame?.inning, currentGame?.halfInning]);
  
  // Reset pitcher if current selection is invalid (only for team pitchers)
  useEffect(() => {
    if (currentPitcher && players && currentGame?.halfInning) {
      const teamBatting = isTeamBatting();
      
      // Only validate team pitchers (when opponent is batting)
      if (!teamBatting) {
        const isValidPitcher = players.some(p => p.id === currentPitcher);
        if (!isValidPitcher) {
          setCurrentPitcher("");
        }
      }
      // For opponent pitchers (when team is batting), don't validate against team roster
    }
  }, [currentPitcher, players, currentGame?.halfInning]);

  // Determine which team is batting based on home/away and inning half
  const isTeamBatting = () => {
    if (!currentGame) return true;
    
    // If home team: bat in bottom half
    // If away team: bat in top half
    if (currentGame.homeTeam) {
      return currentGame.halfInning === "bottom";
    } else {
      return currentGame.halfInning === "top";
    }
  };

  // Get current batter index based on which team is batting
  const currentBatterIndex = isTeamBatting() ? teamBatterIndex : opponentBatterIndex;

  // Get current batter name
  const getCurrentBatterName = () => {
    if (!currentGame || !gameLineup) return "Unknown";
    
    const teamBatting = isTeamBatting();
    const currentIndex = teamBatting ? teamBatterIndex : opponentBatterIndex;
    
    if (teamBatting && gameLineup.team?.battingOrder) {
      const batterIdOrName = gameLineup.team.battingOrder[currentIndex];
      const player = players?.find(p => p.id === batterIdOrName);
      return player?.playerName || batterIdOrName || "Unknown";
    } else if (!teamBatting && gameLineup.opponent?.battingOrder) {
      return gameLineup.opponent.battingOrder[currentIndex] || "Unknown";
    }
    
    return "Unknown";
  };

  // Get next batter name
  const getNextBatterName = () => {
    if (!currentGame || !gameLineup) return "Unknown";
    
    const teamBatting = isTeamBatting();
    const currentIndex = teamBatting ? teamBatterIndex : opponentBatterIndex;
    
    if (teamBatting && gameLineup.team?.battingOrder) {
      const nextIndex = (currentIndex + 1) % gameLineup.team.battingOrder.length;
      const batterIdOrName = gameLineup.team.battingOrder[nextIndex];
      const player = players?.find(p => p.id === batterIdOrName);
      return player?.playerName || batterIdOrName || "Unknown";
    } else if (!teamBatting && gameLineup.opponent?.battingOrder) {
      const nextIndex = (currentIndex + 1) % gameLineup.opponent.battingOrder.length;
      return gameLineup.opponent.battingOrder[nextIndex] || "Unknown";
    }
    
    return "Unknown";
  };

  // Get all batters who have recorded at-bats
  const getBattersWithAtBats = () => {
    if (!gamePitches) return [];
    
    const battersMap = new Map();
    gamePitches.forEach(pitch => {
      if (pitch.atBat?.batterName) {
        battersMap.set(pitch.atBat.batterName, {
          name: pitch.atBat.batterName,
          atBatCount: 0
        });
      }
    });
    
    // Count at-bats for each batter
    const atBatGroups: Record<string, Set<string>> = {};
    gamePitches.forEach(pitch => {
      if (pitch.atBat?.batterName && pitch.atBatId) {
        if (!atBatGroups[pitch.atBat.batterName]) {
          atBatGroups[pitch.atBat.batterName] = new Set();
        }
        atBatGroups[pitch.atBat.batterName].add(pitch.atBatId);
      }
    });
    
    return Array.from(battersMap.values()).map(batter => ({
      ...batter,
      atBatCount: atBatGroups[batter.name]?.size || 0
    })).filter(batter => batter.atBatCount > 0);
  };

  // State for selected batter to view sequences
  const [selectedBatterForSequences, setSelectedBatterForSequences] = useState<string>("current");
  
  // Get pitch sequences by at-bat for selected or current batter
  const getBatterPitchSequences = (batterName?: string) => {
    if (!gamePitches) return [];
    
    const targetBatterName = batterName || getCurrentBatterName();
    
    const batterPitches = gamePitches.filter(pitch => pitch.atBat?.batterName === targetBatterName);
    
    
    // Group pitches by at-bat
    const atBatGroups: Record<string, any[]> = {};
    batterPitches.forEach(pitch => {
      if (pitch.atBatId) {
        if (!atBatGroups[pitch.atBatId]) {
          atBatGroups[pitch.atBatId] = [];
        }
        atBatGroups[pitch.atBatId].push(pitch);
      }
    });


    // Convert to array with sequences
    const sequences = Object.entries(atBatGroups).map(([atBatId, pitches], index) => {
      const sortedPitches = pitches.sort((a, b) => a.pitchNumber - b.pitchNumber);
      const pitchSequence = sortedPitches.map(p => p.pitchType || 'Unknown').join(' ');
      return {
        atBatNumber: index + 1,
        atBatId,
        sequence: pitchSequence,
        pitchCount: pitches.length
      };
    });
    
    return sequences;
  };

  const displayedBatterName = selectedBatterForSequences === "current" ? getCurrentBatterName() : selectedBatterForSequences;
  const pitchSequences = getBatterPitchSequences(selectedBatterForSequences === "current" ? "" : selectedBatterForSequences);
  const battersWithAtBats = getBattersWithAtBats();

  // Update batter index for the currently batting team
  const updateBatterIndex = (index: number) => {
    if (isTeamBatting()) {
      setTeamBatterIndex(index);
    } else {
      setOpponentBatterIndex(index);
    }
    refetchPitches();
  };

  // Track game changes to advance batter on inning switch
  const [lastGameUpdate, setLastGameUpdate] = useState<string>("");
  
  useEffect(() => {
    if (currentGame && gameLineup) {
      const gameKey = `${currentGame.inning}-${currentGame.halfInning}-${currentGame.outs}`;
      
      // Only advance batter if:
      // 1. This isn't the first game load (lastGameUpdate exists)
      // 2. The game state changed from previous 
      // 3. Outs reset to 0 (indicating inning change)
      // 4. This isn't the very first load of the game
      if (gameKey !== lastGameUpdate && 
          currentGame.outs === 0 && 
          lastGameUpdate !== "") {
        
        const teamBatting = isTeamBatting();
        
        
        // Advance to next batter for the team that's now batting
        // BUT: Don't increment if this is the start of bottom 1st (home team's first at-bats)
        const isBottomFirstStart = currentGame.inning === 1 && currentGame.halfInning === 'bottom';
        
        if (teamBatting && gameLineup.team?.battingOrder) {
          if (!isBottomFirstStart) {
            const nextIndex = (teamBatterIndex + 1) % gameLineup.team.battingOrder.length;
            setTeamBatterIndex(nextIndex);
          }
        } else if (!teamBatting && gameLineup.opponent?.battingOrder) {
          const nextIndex = (opponentBatterIndex + 1) % gameLineup.opponent.battingOrder.length;
          setOpponentBatterIndex(nextIndex);
        }
      }
      
      setLastGameUpdate(gameKey);
    }
  }, [currentGame?.inning, currentGame?.halfInning, currentGame?.outs, gameLineup]);

  // Initialize current pitcher from lineup when game loads or teams switch
  useEffect(() => {
    if (gameLineup && currentGame?.halfInning) {
      const teamBatting = isTeamBatting();
      let newPitcher = "";
      
      if (teamBatting && gameLineup.opponent?.startingPitcher) {
        // Team is batting, opponent is pitching - use opponent's starting pitcher name
        newPitcher = gameLineup.opponent.startingPitcher;
      } else if (!teamBatting && gameLineup.team?.startingPitcher && players) {
        // Opponent is batting, team is pitching - use team's starting pitcher ID
        const startingPitcherExists = players.some(p => p.id === gameLineup.team.startingPitcher);
        if (startingPitcherExists) {
          newPitcher = gameLineup.team.startingPitcher;
        }
      }
      
      if (newPitcher && newPitcher !== currentPitcher) {
        setCurrentPitcher(newPitcher);
        // Notify parent dashboard about pitcher change
        if (onCurrentPitcherChange) {
          onCurrentPitcherChange(newPitcher);
        }
      }
    }
  }, [gameLineup, players, currentGame?.halfInning, currentPitcher, onCurrentPitcherChange]);

  // Sync external pitcher state changes
  useEffect(() => {
    if (externalPitcherState && externalPitcherState !== currentPitcher) {
      setCurrentPitcher(externalPitcherState);
      // Notify parent dashboard about pitcher change
      if (onCurrentPitcherChange) {
        onCurrentPitcherChange(externalPitcherState);
      }
      toast({
        title: "Pitcher Updated",
        description: `Opponent pitcher changed to ${externalPitcherState}`,
      });
    }
  }, [externalPitcherState, currentPitcher, onCurrentPitcherChange, toast]);

  // Update current batter name when it changes
  useEffect(() => {
    if (onCurrentBatterChange) {
      const currentBatterName = getCurrentBatterName();
      onCurrentBatterChange(currentBatterName);
    }
  }, [teamBatterIndex, opponentBatterIndex, currentGame?.halfInning, currentGame?.inning, onCurrentBatterChange, players, gameLineup]);

  // Handle changing opponent pitcher name
  const handleOpponentPitcherChange = () => {
    if (!newOpponentPitcherName.trim()) {
      toast({
        title: "Invalid Name",
        description: "Please enter a pitcher name",
        variant: "destructive",
      });
      return;
    }

    const newPitcher = newOpponentPitcherName.trim();
    setCurrentPitcher(newPitcher);
    setIsOpponentPitcherModalOpen(false);
    setNewOpponentPitcherName("");
    
    // Sync with external state
    if (onPitcherStateChange) {
      onPitcherStateChange(newPitcher);
    }
    
    // Notify parent dashboard about pitcher change
    if (onCurrentPitcherChange) {
      onCurrentPitcherChange(newPitcher);
    }
    
    toast({
      title: "Pitcher Updated",
      description: `Opponent pitcher changed to ${newPitcher}`,
    });
  };

  // Get current batting lineup based on who's batting
  const getCurrentBattingLineup = () => {
    if (isTeamBatting()) {
      return gameLineup?.team?.battingOrder || [];
    } else {
      return gameLineup?.opponent?.battingOrder || [];
    }
  };

  
  const updateGameStateMutation = useMutation({
    mutationFn: async (updates: any) => {
      await apiRequest("PATCH", `/api/games/${currentGame?.id}`, updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", teamId, "games", "live"] });
    },
  });

  if (!currentGame) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Live Game Tracking
            <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-sm font-medium">
              <i className="fas fa-pause text-xs mr-1"></i>No Live Game
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <i className="fas fa-baseball-ball text-4xl text-gray-300 mb-4"></i>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Active Game</h3>
            <p className="text-gray-600">Start a game to begin live pitch tracking.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Live Game Tracking
            <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
              <i className="fas fa-circle text-xs mr-1"></i>Live
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {/* Interactive Strike Zone & Pitch Logging */}
          <InteractiveStrikeZone
            gameId={currentGame.id}
            currentBatterIndex={currentBatterIndex}
            currentPitcher={currentPitcher}
            teamId={teamId}
            onBatterAdvance={updateBatterIndex}
            getNextBatter={getNextBatterName}
          />

          {/* Game Status Info */}
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="grid grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-gray-600">Outs:</span>
                <span className="font-mono font-medium ml-2" data-testid={`text-outs-${currentGame.id}`}>
                  {currentGame.outs || 0}
                </span>
              </div>
              <div>
                <span className="text-gray-600">Status:</span>
                <span className="font-medium ml-2 capitalize" data-testid={`text-status-${currentGame.id}`}>
                  {currentGame.status}
                </span>
              </div>
              {/* Ball/Strike Count Display - Scoreboard Area */}
              <div>
                <span className="text-gray-600">Count:</span>
                {(() => {
                  // Calculate count dynamically from pitches in current at-bat
                  const getCurrentCount = () => {
                    if (!currentGame || !gamePitches || gamePitches.length === 0) return { balls: 0, strikes: 0 };
                    
                    // Find the most recent ongoing at-bat (no result yet AND in current inning/half)
                    const ongoingAtBats = gamePitches.filter((pitch: any) => 
                      (!pitch.atBat?.result || pitch.atBat?.result === "") &&
                      pitch.atBat?.inning === currentGame.inning &&
                      pitch.atBat?.halfInning === currentGame.halfInning
                    );
                    
                    if (ongoingAtBats.length === 0) {
                      return { balls: 0, strikes: 0 };
                    }
                    
                    // Group by at-bat ID to find the most recent one
                    const atBatGroups: Record<string, any[]> = {};
                    ongoingAtBats.forEach((pitch: any) => {
                      if (pitch.atBatId) {
                        if (!atBatGroups[pitch.atBatId]) {
                          atBatGroups[pitch.atBatId] = [];
                        }
                        atBatGroups[pitch.atBatId].push(pitch);
                      }
                    });
                    
                    // Get the most recent at-bat by creation time
                    let mostRecentAtBat: any[] = [];
                    let mostRecentTime = 0;
                    
                    Object.values(atBatGroups).forEach((pitches: any[]) => {
                      if (pitches.length > 0) {
                        const latestTime = Math.max(...pitches.map(p => new Date(p.createdAt).getTime()));
                        if (latestTime > mostRecentTime) {
                          mostRecentTime = latestTime;
                          mostRecentAtBat = pitches;
                        }
                      }
                    });
                    
                    if (mostRecentAtBat.length === 0) {
                      return { balls: 0, strikes: 0 };
                    }
                    
                    // Calculate count from umpire calls in this at-bat
                    let balls = 0;
                    let strikes = 0;
                    
                    mostRecentAtBat.forEach((pitch: any) => {
                      switch (pitch.umpireCall) {
                        case 'ball':
                          balls++;
                          break;
                        case 'strike':
                        case 'called_strike':
                          strikes++;
                          break;
                        case 'foul':
                          if (strikes < 2) strikes++; // Fouls don't count as third strike
                          break;
                      }
                    });
                    
                    return { balls, strikes };
                  };
                  
                  const { balls, strikes } = getCurrentCount();
                  
                  return (
                    <span className="font-mono font-bold text-lg ml-2" data-testid="text-current-count">
                      {balls}-{strikes}
                    </span>
                  );
                })()}
              </div>
            </div>

            {/* Action Buttons - Below Outs */}
            <div className="flex justify-end gap-2 mt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsSubstitutionModalOpen(true)}
                className="text-blue-600 border-blue-600 hover:bg-blue-50"
                data-testid="button-player-substitution"
              >
                <i className="fas fa-exchange-alt mr-1"></i>Substitutions
              </Button>
            </div>
          </div>

          {/* Pitch Sequences Section */}
          <div className="mt-4 space-y-3">
            <Label className="text-sm font-medium text-gray-700 dark:text-gray-300 block">
              View Pitch Sequences
            </Label>
            
            {/* Batter Selection Dropdown */}
            <div>
              <Label className="text-xs text-gray-600 dark:text-gray-400 mb-1 block">
                Select Batter
              </Label>
              <Select value={selectedBatterForSequences} onValueChange={setSelectedBatterForSequences}>
                <SelectTrigger className="w-full" data-testid="select-batter-for-sequences">
                  <SelectValue placeholder="Current batter" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="current">Current Batter ({getCurrentBatterName()})</SelectItem>
                  {battersWithAtBats.map((batter) => (
                    <SelectItem key={batter.name} value={batter.name} data-testid={`batter-${batter.name}`}>
                      {batter.name} ({batter.atBatCount} AB)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {/* Sequence Selection Dropdown */}
            <div>
              <Label className="text-xs text-gray-600 dark:text-gray-400 mb-1 block">
                At-Bat Sequences for {displayedBatterName}
              </Label>
              <Select>
                <SelectTrigger className="w-full" data-testid="select-batter-sequences">
                  <SelectValue placeholder="Select at-bat to view sequence" />
                </SelectTrigger>
                <SelectContent>
                  {pitchSequences.length > 0 ? (
                    pitchSequences.map((atBat) => (
                      <SelectItem key={atBat.atBatId} value={atBat.atBatId}>
                        <div className="flex items-center justify-between w-full">
                          <span className="font-medium">At Bat {atBat.atBatNumber}:</span>
                          <span className="ml-3 font-mono text-sm">{atBat.sequence}</span>
                        </div>
                      </SelectItem>
                    ))
                  ) : (
                    <SelectItem value="none" disabled>
                      No pitches logged for this batter yet
                    </SelectItem>
                  )}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <PitchLoggingModal
        isOpen={isPitchModalOpen}
        onClose={() => setIsPitchModalOpen(false)}
        gameId={currentGame.id}
        currentBatterIndex={currentBatterIndex}
        currentPitcher={currentPitcher}
        teamId={teamId}
        onBatterAdvance={updateBatterIndex}
      />

      <PlayerSubstitutionModal
        isOpen={isSubstitutionModalOpen}
        onClose={() => setIsSubstitutionModalOpen(false)}
        gameId={currentGame.id}
        teamId={teamId}
        currentLineup={(currentGame as any)?.lineup}
        onLineupUpdate={(newLineup) => {
          // This will be handled by cache invalidation from the mutation
          queryClient.invalidateQueries({ queryKey: ["/api/teams", teamId, "games", "live"] });
        }}
      />

      {/* Opponent Pitcher Change Modal */}
      <Dialog open={isOpponentPitcherModalOpen} onOpenChange={setIsOpponentPitcherModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center">
              <i className="fas fa-hand-paper mr-2 text-orange-600"></i>
              Change Opponent Pitcher
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="opponent-pitcher-name" className="text-sm font-medium">
                Enter New Pitcher Name
              </Label>
              <Input
                id="opponent-pitcher-name"
                type="text"
                value={newOpponentPitcherName}
                onChange={(e) => setNewOpponentPitcherName(e.target.value)}
                placeholder="Enter pitcher name"
                className="mt-1"
                data-testid="input-new-opponent-pitcher"
                onKeyPress={(e) => {
                  if (e.key === 'Enter') {
                    handleOpponentPitcherChange();
                  }
                }}
              />
              <p className="text-xs text-gray-500 mt-1">
                Current pitcher: {currentPitcher || "None selected"}
              </p>
            </div>
          </div>

          <div className="flex justify-end space-x-3 mt-6">
            <Button 
              variant="outline" 
              onClick={() => {
                setIsOpponentPitcherModalOpen(false);
                setNewOpponentPitcherName("");
              }}
              data-testid="button-cancel-pitcher-change"
            >
              Cancel
            </Button>
            <Button
              onClick={handleOpponentPitcherChange}
              disabled={!newOpponentPitcherName.trim()}
              className="bg-orange-600 hover:bg-orange-700"
              data-testid="button-confirm-pitcher-change"
            >
              Update Pitcher
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
