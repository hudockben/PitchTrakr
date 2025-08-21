import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import type { TeamPlayer } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface LineupSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameId: string;
  teamId: string;
}

interface LineupData {
  battingOrder: string[]; // Array of player IDs in batting order
  startingPitcher: string;
}

export default function LineupSetupModal({ isOpen, onClose, gameId, teamId }: LineupSetupModalProps) {
  const { toast } = useToast();
  const [battingOrder, setBattingOrder] = useState<string[]>(Array(9).fill(""));
  const [startingPitcher, setStartingPitcher] = useState<string>("");

  const { data: players } = useQuery<TeamPlayer[]>({
    queryKey: ["/api/teams", teamId, "players"],
    enabled: !!teamId && isOpen,
    retry: false,
  });

  const startGameMutation = useMutation({
    mutationFn: async (lineupData: LineupData) => {
      // Start the game with lineup data
      await apiRequest("PATCH", `/api/games/${gameId}`, { 
        status: "live",
        lineup: lineupData 
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", teamId, "games"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams", teamId, "games", "live"] });
      toast({
        title: "Success",
        description: "Game started with lineup!",
      });
      onClose();
      resetLineup();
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
        description: "Failed to start game",
        variant: "destructive",
      });
    },
  });

  const resetLineup = () => {
    setBattingOrder(Array(9).fill(""));
    setStartingPitcher("");
  };

  const updateBattingOrder = (position: number, playerId: string) => {
    const newOrder = [...battingOrder];
    newOrder[position] = playerId;
    setBattingOrder(newOrder);
  };

  const getAvailablePlayers = (currentPosition: number) => {
    if (!players) return [];
    const usedPlayers = battingOrder.filter((id, index) => id && index !== currentPosition);
    return players.filter(player => !usedPlayers.includes(player.id!));
  };

  const isLineupComplete = () => {
    return battingOrder.every(id => id !== "") && startingPitcher !== "";
  };

  const handleStartGame = () => {
    if (!isLineupComplete()) {
      toast({
        title: "Incomplete Lineup",
        description: "Please select all 9 batters and a starting pitcher",
        variant: "destructive",
      });
      return;
    }

    const lineupData: LineupData = {
      battingOrder,
      startingPitcher,
    };

    startGameMutation.mutate(lineupData);
  };

  const getPlayerName = (playerId: string) => {
    const player = players?.find(p => p.id === playerId);
    return player ? `${player.playerName} (${player.position || "N/A"})` : "";
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">Set Starting Lineup</DialogTitle>
        </DialogHeader>
        
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Batting Order */}
          <Card>
            <CardContent className="p-6">
              <h3 className="text-xl font-bold mb-4 flex items-center">
                <i className="fas fa-list-ol mr-2 text-baseball-green-600"></i>
                Batting Order
              </h3>
              <div className="space-y-3">
                {Array.from({ length: 9 }, (_, index) => (
                  <div key={index} className="flex items-center space-x-3">
                    <div className="w-8 h-8 bg-baseball-green-100 rounded-full flex items-center justify-center">
                      <span className="font-bold text-baseball-green-700">{index + 1}</span>
                    </div>
                    <div className="flex-1">
                      <Select
                        value={battingOrder[index]}
                        onValueChange={(value) => updateBattingOrder(index, value)}
                      >
                        <SelectTrigger data-testid={`select-batter-${index + 1}`}>
                          <SelectValue placeholder={`Select ${index + 1}${index === 0 ? 'st' : index === 1 ? 'nd' : index === 2 ? 'rd' : 'th'} batter`} />
                        </SelectTrigger>
                        <SelectContent>
                          {getAvailablePlayers(index).map((player) => (
                            <SelectItem key={player.id} value={player.id!}>
                              {player.playerName} ({player.position || "N/A"})
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Starting Pitcher & Summary */}
          <Card>
            <CardContent className="p-6">
              <h3 className="text-xl font-bold mb-4 flex items-center">
                <i className="fas fa-baseball-ball mr-2 text-blue-600"></i>
                Starting Pitcher
              </h3>
              
              <Select value={startingPitcher} onValueChange={setStartingPitcher}>
                <SelectTrigger className="mb-6" data-testid="select-starting-pitcher">
                  <SelectValue placeholder="Select starting pitcher" />
                </SelectTrigger>
                <SelectContent>
                  {players?.map((player) => (
                    <SelectItem key={player.id} value={player.id!}>
                      {player.playerName} ({player.position || "N/A"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Lineup Preview */}
              <div className="border-t pt-4">
                <h4 className="font-semibold mb-3">Lineup Summary</h4>
                <div className="space-y-2 text-sm">
                  {battingOrder.map((playerId, index) => (
                    <div key={index} className="flex justify-between">
                      <span>{index + 1}.</span>
                      <span className={!playerId ? "text-gray-400" : ""}>
                        {playerId ? getPlayerName(playerId) : "Not selected"}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t pt-2">
                    <span className="font-medium">Pitcher:</span>
                    <span className={!startingPitcher ? "text-gray-400" : ""}>
                      {startingPitcher ? getPlayerName(startingPitcher) : "Not selected"}
                    </span>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end space-x-4 mt-6">
          <Button variant="outline" onClick={onClose} data-testid="button-cancel-lineup">
            Cancel
          </Button>
          <Button
            onClick={handleStartGame}
            disabled={!isLineupComplete() || startGameMutation.isPending}
            className="bg-baseball-green-600 hover:bg-baseball-green-700"
            data-testid="button-start-with-lineup"
          >
            {startGameMutation.isPending ? "Starting Game..." : "Start Game"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}