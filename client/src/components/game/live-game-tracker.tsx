import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { Game, TeamPlayer } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import PitchLoggingModal from "./pitch-logging-modal";
import PlayerSubstitutionModal from "./player-substitution-modal";
import InteractiveStrikeZone from "./interactive-strike-zone";

interface LiveGameTrackerProps {
  teamId: string;
}

export default function LiveGameTracker({ teamId }: LiveGameTrackerProps) {
  const { toast } = useToast();
  const [isPitchModalOpen, setIsPitchModalOpen] = useState(false);
  const [isSubstitutionModalOpen, setIsSubstitutionModalOpen] = useState(false);
  const [currentBatterIndex, setCurrentBatterIndex] = useState(0);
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
    refetchInterval: 5000, // Auto-refresh every 5 seconds for testing
  });
  
  // Reset pitcher if current selection is invalid
  useEffect(() => {
    if (currentPitcher && players) {
      const isValidPitcher = players.some(p => p.id === currentPitcher);
      if (!isValidPitcher) {
        setCurrentPitcher("");
      }
    }
  }, [currentPitcher, players]);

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

  // Get current batter name
  const getCurrentBatterName = () => {
    if (!currentGame || !gameLineup) return "Unknown";
    
    const teamBatting = isTeamBatting();
    
    if (teamBatting && gameLineup.team?.battingOrder) {
      const batterIdOrName = gameLineup.team.battingOrder[currentBatterIndex];
      const player = players?.find(p => p.id === batterIdOrName);
      return player?.playerName || batterIdOrName || "Unknown";
    } else if (!teamBatting && gameLineup.opponent?.battingOrder) {
      return gameLineup.opponent.battingOrder[currentBatterIndex] || "Unknown";
    }
    
    return "Unknown";
  };

  // Get pitch sequences by at-bat for current batter
  const getBatterPitchSequences = () => {
    if (!gamePitches) return [];
    
    const currentBatterName = getCurrentBatterName();
    console.log("Current batter name:", currentBatterName);
    console.log("All pitches:", gamePitches);
    
    const batterPitches = gamePitches.filter(pitch => pitch.atBat?.batterName === currentBatterName);
    console.log("Filtered batter pitches:", batterPitches);
    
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

    console.log("At-bat groups:", atBatGroups);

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
    
    console.log("Final sequences:", sequences);
    return sequences;
  };

  const pitchSequences = getBatterPitchSequences();

  // Initialize current pitcher from lineup when game loads or teams switch
  useEffect(() => {
    if (gameLineup && currentGame?.halfInning) {
      const teamBatting = isTeamBatting();
      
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

  // Get current batting lineup based on who's batting
  const getCurrentBattingLineup = () => {
    if (isTeamBatting()) {
      return gameLineup?.team?.battingOrder || [];
    } else {
      return gameLineup?.opponent?.battingOrder || [];
    }
  };

  // Auto-advance batter when half-inning changes (new side batting)
  useEffect(() => {
    if (currentGame?.halfInning) {
      // Reset to first batter when half-inning changes (teams switch)
      setCurrentBatterIndex(0);
      // Don't reset pitcher here - let the pitcher effect handle it
    }
  }, [currentGame?.halfInning]);
  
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
            onBatterAdvance={setCurrentBatterIndex}
          />

          {/* Game Status Info */}
          <div className="bg-gray-50 rounded-lg p-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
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
            </div>

            {/* Substitutions Button - Moved Below Outs */}
            <div className="flex justify-end mt-4">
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

          {/* Pitch Sequences Dropdown */}
          <div className="mt-4">
            <Select>
              <SelectTrigger className="w-full">
                <SelectValue 
                  placeholder={
                    pitchSequences.length > 0 
                      ? `${getCurrentBatterName()} - Pitch Sequences (${pitchSequences.length} AB${pitchSequences.length !== 1 ? 's' : ''})`
                      : `${getCurrentBatterName()} - No pitch sequences yet`
                  } 
                />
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
        </CardContent>
      </Card>

      <PitchLoggingModal
        isOpen={isPitchModalOpen}
        onClose={() => setIsPitchModalOpen(false)}
        gameId={currentGame.id}
        currentBatterIndex={currentBatterIndex}
        currentPitcher={currentPitcher}
        teamId={teamId}
        onBatterAdvance={setCurrentBatterIndex}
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
    </>
  );
}
