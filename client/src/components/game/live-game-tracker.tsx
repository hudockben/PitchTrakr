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
import { isTeamBatting } from "@/utils/gameLogic";
import { useIsMobile } from "@/hooks/use-mobile";

// Session storage utilities for live game state persistence
const LIVE_GAME_STORAGE_KEY = "pitchtrak_live_game_state";

interface LiveGameState {
  teamBatterIndex: number;
  opponentBatterIndex: number;
  currentPitcher: string;
  gameInitialized: boolean;
  gameId: string;
}

const saveLiveGameState = (gameId: string, state: Omit<LiveGameState, 'gameId'>) => {
  try {
    const stateWithId = { ...state, gameId };
    sessionStorage.setItem(LIVE_GAME_STORAGE_KEY, JSON.stringify(stateWithId));
  } catch (error) {
    console.warn("Failed to save live game state:", error);
  }
};

const loadLiveGameState = (gameId: string): Omit<LiveGameState, 'gameId'> | null => {
  try {
    const stored = sessionStorage.getItem(LIVE_GAME_STORAGE_KEY);
    if (!stored) return null;
    
    const state: LiveGameState = JSON.parse(stored);
    // Only return state if it matches the current game
    if (state.gameId === gameId) {
      return {
        teamBatterIndex: state.teamBatterIndex,
        opponentBatterIndex: state.opponentBatterIndex,
        currentPitcher: state.currentPitcher,
        gameInitialized: state.gameInitialized,
      };
    }
    return null;
  } catch (error) {
    console.warn("Failed to load live game state:", error);
    return null;
  }
};

const clearLiveGameState = () => {
  try {
    sessionStorage.removeItem(LIVE_GAME_STORAGE_KEY);
  } catch (error) {
    console.warn("Failed to clear live game state:", error);
  }
};

interface LiveGameTrackerProps {
  teamId: string;
  externalPitcherState?: string;
  onPitcherStateChange?: (pitcher: string) => void;
}

export default function LiveGameTracker({ 
  teamId, 
  externalPitcherState,
  onPitcherStateChange
}: LiveGameTrackerProps) {
  const { toast } = useToast();
  const isMobile = useIsMobile();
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
    queryFn: async () => {
      // Add cache-busting parameter to force fresh data
      const response = await fetch(`/api/games/${currentGame?.id}/pitches?t=${Date.now()}`, {
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
        },
      });
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }
      return response.json();
    },
  });

  // Initialize state from session storage or defaults
  const [teamBatterIndex, setTeamBatterIndex] = useState(0);
  const [opponentBatterIndex, setOpponentBatterIndex] = useState(0);
  const [gameInitialized, setGameInitialized] = useState(false);
  const [lastGameState, setLastGameState] = useState<{inning?: number, halfInning?: string, outs?: number}>({});

  // Load saved state when game changes
  useEffect(() => {
    if (currentGame?.id) {
      const savedState = loadLiveGameState(currentGame.id);
      if (savedState) {
        setTeamBatterIndex(savedState.teamBatterIndex);
        setOpponentBatterIndex(savedState.opponentBatterIndex);
        setCurrentPitcher(savedState.currentPitcher);
        setGameInitialized(savedState.gameInitialized);
        console.log("Restored live game state from session storage:", savedState);
      }
    }
  }, [currentGame?.id]);

  // Save state whenever it changes
  useEffect(() => {
    if (currentGame?.id) {
      const state = {
        teamBatterIndex,
        opponentBatterIndex,
        currentPitcher,
        gameInitialized,
      };
      saveLiveGameState(currentGame.id, state);
    }
  }, [currentGame?.id, teamBatterIndex, opponentBatterIndex, currentPitcher, gameInitialized]);

  // Clear state when game ends or no live game
  useEffect(() => {
    if (!currentGame || currentGame?.status === 'completed') {
      clearLiveGameState();
    }
  }, [currentGame?.status, currentGame?.id]);
  
  
  // Reset pitcher if current selection is invalid (only for team pitchers)
  useEffect(() => {
    if (currentPitcher && players && currentGame?.halfInning) {
      const teamBatting = isTeamBatting(currentGame, teamId);
      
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

  // Detect inning/half-inning changes and reset batter indices
  useEffect(() => {
    if (!currentGame) return;
    
    const currentState = {
      inning: currentGame.inning || undefined,
      halfInning: currentGame.halfInning || undefined,
      outs: currentGame.outs || undefined
    };
    
    // Check if half inning changed (indicating 3 outs were reached)
    if (lastGameState.halfInning && lastGameState.halfInning !== currentState.halfInning) {
      console.log('Half inning changed! Resetting batter indices to 0');
      console.log(`Previous: ${lastGameState.halfInning}, Current: ${currentState.halfInning}`);
      
      // Reset both batter indices when innings change (new batting team starts from position 1)
      setTeamBatterIndex(0);
      setOpponentBatterIndex(0);
      
      toast({
        title: "Inning Change",
        description: `Now ${currentState.halfInning === "top" ? "Top" : "Bottom"} ${currentState.inning}`,
      });
    }
    
    // Update the last known game state
    setLastGameState(currentState);
  }, [currentGame?.inning, currentGame?.halfInning, currentGame?.outs, lastGameState.halfInning, toast]);

  // Use shared helper function for team batting check

  // Get current batter index based on which team is batting
  const teamBatting = isTeamBatting(currentGame, teamId);
  const currentBatterIndex = teamBatting ? teamBatterIndex : opponentBatterIndex;

  // REMOVED: Old batter name functions - now using manual input system in interactive strike zone

  // Simple next batter for "Next Up" display only  
  const getNextBatterName = () => {
    if (!currentGame || !gameLineup || !gameLineup.team?.battingOrder) return "Unknown";
    
    // Always show YOUR team's next batter (current + 1)
    const nextIndex = (teamBatterIndex + 1) % gameLineup.team.battingOrder.length;
    const batterIdOrName = gameLineup.team.battingOrder[nextIndex];
    const player = players?.find(p => p.id === batterIdOrName);
    return player?.playerName || batterIdOrName || "Unknown";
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
    
    const targetBatterName = batterName || "Unknown";
    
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

  const displayedBatterName = selectedBatterForSequences === "current" ? "Current Batter" : selectedBatterForSequences;
  const pitchSequences = getBatterPitchSequences(selectedBatterForSequences === "current" ? "" : selectedBatterForSequences);
  const battersWithAtBats = getBattersWithAtBats();

  // Update batter index for the currently batting team
  const updateBatterIndex = (index: number) => {
    if (isTeamBatting(currentGame, teamId)) {
      setTeamBatterIndex(index);
    } else {
      setOpponentBatterIndex(index);
    }
    refetchPitches();
  };

  // REMOVED: Complex lineup sync logic - now using manual input system

  // Initialize current pitcher from lineup when game loads or teams switch
  useEffect(() => {
    if (gameLineup && currentGame?.halfInning) {
      const teamBatting = isTeamBatting(currentGame, teamId);
      
      if (teamBatting && gameLineup.opponent?.startingPitcher) {
        // Team is batting, opponent is pitching - use opponent's starting pitcher name
        setCurrentPitcher(gameLineup.opponent.startingPitcher);
      } else if (!teamBatting && gameLineup.team?.startingPitcher && players) {
        // Opponent is batting, team is pitching - use team's starting pitcher ID
        const startingPitcherExists = players.some(p => p.id === gameLineup.team.startingPitcher);
        if (startingPitcherExists) {
          setCurrentPitcher(gameLineup.team.startingPitcher);
        }
      }
    }
  }, [gameLineup, players, currentGame?.halfInning]); // Removed currentPitcher from dependencies

  // Sync external pitcher state changes
  useEffect(() => {
    if (externalPitcherState && externalPitcherState !== currentPitcher) {
      setCurrentPitcher(externalPitcherState);
      toast({
        title: "Pitcher Updated",
        description: `Opponent pitcher changed to ${externalPitcherState}`,
      });
    }
  }, [externalPitcherState, currentPitcher, toast]);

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
    
    toast({
      title: "Pitcher Updated",
      description: `Opponent pitcher changed to ${newPitcher}`,
    });
  };

  // Get current batting lineup based on who's batting
  const getCurrentBattingLineup = () => {
    if (isTeamBatting(currentGame, teamId)) {
      return gameLineup?.team?.battingOrder || [];
    } else {
      return gameLineup?.opponent?.battingOrder || [];
    }
  };

  
  // Simple direct scoring function that bypasses React Query
  const updateScore = async (scoreUpdate: any) => {
    try {
      console.log("Direct score update:", scoreUpdate);
      if (!currentGame?.id) {
        alert("No game ID found!");
        return;
      }

      const response = await fetch(`/api/games/${currentGame.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(scoreUpdate),
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const result = await response.json();
      console.log("Score update successful:", result);
      
      // Force page refresh to show updated score
      window.location.reload();
      
    } catch (error) {
      console.error("Score update failed:", error);
      alert("Failed to update score: " + error);
    }
  };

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
            {/* Scoreboard */}
            <div className={`mb-4 bg-white rounded border ${isMobile ? 'p-2' : 'p-3'}`}>
              <h4 className={`font-semibold text-center ${isMobile ? 'mb-1 text-sm' : 'mb-2'}`}>Score</h4>
              <div className={`grid grid-cols-2 ${isMobile ? 'gap-1' : 'gap-4'}`}>
                <div className="text-center">
                  <div className={`text-gray-600 ${isMobile ? 'text-xs truncate' : 'text-sm'}`}>Your Team</div>
                  <div className={`font-bold ${isMobile ? 'text-xl' : 'text-2xl'}`} data-testid="text-team-score">
                    {currentGame.teamScore || 0}
                  </div>
                  {!isMobile && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-1 text-xs"
                      data-testid="button-add-team-run"
                      disabled
                    >
                      +1 Run (Disabled)
                    </Button>
                  )}
                </div>
                <div className="text-center">
                  <div className={`text-gray-600 ${isMobile ? 'text-xs truncate px-1' : 'text-sm'}`} title={currentGame.opponent}>
                    {currentGame.opponent}
                  </div>
                  <div className={`font-bold ${isMobile ? 'text-xl' : 'text-2xl'}`} data-testid="text-opponent-score">
                    {currentGame.opponentScore || 0}
                  </div>
                  {!isMobile && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-1 text-xs"
                      data-testid="button-add-opponent-run"
                      disabled
                    >
                      +1 Run (Disabled)
                    </Button>
                  )}
                </div>
              </div>
            </div>
            
            <div className={`grid grid-cols-3 gap-2 ${isMobile ? 'text-xs' : 'text-sm'}`}>
              <div>
                <span className="text-gray-600">Inning:</span>
                <span className="font-mono font-medium ml-1" data-testid={`text-inning-${currentGame.id}`}>
                  {currentGame.halfInning === "top" ? "T" : "B"}{currentGame.inning || 1}
                </span>
              </div>
              <div>
                <span className="text-gray-600">Outs:</span>
                <span className="font-mono font-medium ml-1" data-testid={`text-outs-${currentGame.id}`}>
                  {currentGame.outs || 0}
                </span>
              </div>
              <div>
                <span className="text-gray-600">Status:</span>
                <span className="font-medium ml-1 capitalize" data-testid={`text-status-${currentGame.id}`}>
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
                  <SelectItem value="current">Current Batter</SelectItem>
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
