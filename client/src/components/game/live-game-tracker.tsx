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
  
  // Reset pitcher if current selection is invalid
  useEffect(() => {
    if (currentPitcher && players) {
      const isValidPitcher = players.some(p => p.id === currentPitcher);
      if (!isValidPitcher) {
        setCurrentPitcher("");
      }
    }
  }, [currentPitcher, players]);

  const currentGame = liveGames?.[0];
  const gameLineup = (currentGame as any)?.lineup;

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

  // Initialize current pitcher from lineup when game loads or teams switch (halfInning changes)
  useEffect(() => {
    if (gameLineup && currentGame?.halfInning) {
      const teamBatting = isTeamBatting();
      
      if (teamBatting && gameLineup.opponent?.startingPitcher && !currentPitcher) {
        // Team is batting, opponent is pitching - only set if not already set
        setCurrentPitcher(gameLineup.opponent.startingPitcher);
      } else if (!teamBatting && gameLineup.team?.startingPitcher && players && !currentPitcher) {
        // Opponent is batting, team is pitching - only set if not already set
        const startingPitcherExists = players.some(p => p.id === gameLineup.team.startingPitcher);
        if (startingPitcherExists) {
          setCurrentPitcher(gameLineup.team.startingPitcher);
        }
      }
    }
  }, [gameLineup, players, currentGame?.halfInning, currentPitcher]);

  // Force pitcher reset when teams actually switch sides
  useEffect(() => {
    if (gameLineup && currentGame?.halfInning) {
      const teamBatting = isTeamBatting();
      
      if (teamBatting && gameLineup.opponent?.startingPitcher) {
        // Team is batting, opponent is pitching - always set the opponent pitcher
        setCurrentPitcher(gameLineup.opponent.startingPitcher);
      } else if (!teamBatting && gameLineup.team?.startingPitcher && players) {
        // Opponent is batting, team is pitching - always set the team pitcher
        const startingPitcherExists = players.some(p => p.id === gameLineup.team.startingPitcher);
        if (startingPitcherExists) {
          setCurrentPitcher(gameLineup.team.startingPitcher);
        }
      }
    }
  }, [currentGame?.halfInning]); // Only when half-inning changes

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
        <CardContent className="p-6">
          {/* Game Header */}
          <div className="bg-gradient-to-r from-baseball-green-600 to-baseball-green-700 rounded-lg p-4 mb-6 text-white">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-bold text-lg" data-testid={`text-home-team-${currentGame.id}`}>
                  {currentGame.homeTeam ? "Home" : "Away"}
                </h3>
                <p className="text-green-100">
                  vs <span data-testid={`text-opponent-${currentGame.id}`}>{currentGame.opponent}</span>
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold font-mono" data-testid={`text-score-${currentGame.id}`}>
                  {currentGame.finalScore || "0-0"}
                </div>
                <div className="text-green-100 text-sm" data-testid={`text-inning-${currentGame.id}`}>
                  {currentGame.halfInning === "top" ? "Top" : "Bottom"} {currentGame.inning}
                </div>
              </div>
            </div>
          </div>

          {/* Current Players */}
          <div className="bg-white rounded-lg p-4 mb-4">
            <h4 className="font-semibold mb-3 flex items-center">
              <i className="fas fa-users mr-2 text-baseball-green-600"></i>
              Current Players
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Current Batter ({isTeamBatting() ? "Your Team" : "Opponent"})
                </label>
                <Select 
                  value={currentBatterIndex.toString()} 
                  onValueChange={(value) => setCurrentBatterIndex(parseInt(value))}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select batter" />
                  </SelectTrigger>
                  <SelectContent>
                    {getCurrentBattingLineup().map((playerIdOrName: string, i: number) => (
                      <SelectItem key={i} value={i.toString()}>
                        {i + 1}. {isTeamBatting() 
                          ? players?.find(p => p.id === playerIdOrName)?.playerName || "Not set"
                          : playerIdOrName || "Not set"
                        }
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Current Pitcher ({isTeamBatting() ? "Opponent" : "Your Team"})
                </label>
                {isTeamBatting() ? (
                  // When team is batting, opponent is pitching - use text input
                  <input
                    type="text"
                    placeholder="Enter opponent pitcher name"
                    value={currentPitcher || ""}
                    onChange={(e) => setCurrentPitcher(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                ) : (
                  // When opponent is batting, team is pitching - use dropdown
                  <Select 
                    value={currentPitcher || ""} 
                    onValueChange={setCurrentPitcher}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select pitcher" />
                    </SelectTrigger>
                    <SelectContent>
                      {players?.map((player) => (
                        <SelectItem key={player.id} value={player.id!}>
                          {player.playerName} ({player.position || "N/A"})
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>
            <div className="mt-4 flex justify-end">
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

          {/* Current At-Bat */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-gray-900">Current At-Bat</h4>
              <Button
                onClick={() => setIsPitchModalOpen(true)}
                className="bg-baseball-green-600 text-white hover:bg-baseball-green-700 transition-colors"
                data-testid="button-log-pitch"
              >
                <i className="fas fa-plus mr-1"></i>Log Pitch
              </Button>
            </div>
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
