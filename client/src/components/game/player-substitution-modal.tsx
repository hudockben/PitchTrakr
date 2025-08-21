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

interface PlayerSubstitutionModalProps {
  isOpen: boolean;
  onClose: () => void;
  gameId: string;
  teamId: string;
  currentLineup: any;
  onLineupUpdate: (newLineup: any) => void;
}

type SubstitutionType = "batter" | "pitcher" | "fielder";

export default function PlayerSubstitutionModal({ 
  isOpen, 
  onClose, 
  gameId, 
  teamId, 
  currentLineup, 
  onLineupUpdate 
}: PlayerSubstitutionModalProps) {
  const { toast } = useToast();
  const [substitutionType, setSubstitutionType] = useState<SubstitutionType>("batter");
  const [replacingPlayer, setReplacingPlayer] = useState<string>("");
  const [newPlayer, setNewPlayer] = useState<string>("");
  const [battingPosition, setBattingPosition] = useState<number>(0);

  const { data: players } = useQuery<TeamPlayer[]>({
    queryKey: ["/api/teams", teamId, "players"],
    enabled: !!teamId && isOpen,
    retry: false,
  });

  const makeSubstitutionMutation = useMutation({
    mutationFn: async (substitutionData: any) => {
      await apiRequest("PATCH", `/api/games/${gameId}/substitution`, substitutionData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", teamId, "games", "live"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId] });
      toast({
        title: "Success",
        description: "Player substitution completed!",
      });
      onClose();
      resetForm();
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
        description: "Failed to make substitution",
        variant: "destructive",
      });
    },
  });

  const resetForm = () => {
    setSubstitutionType("batter");
    setReplacingPlayer("");
    setNewPlayer("");
    setBattingPosition(0);
  };

  const handleSubstitution = () => {
    if (!newPlayer) {
      toast({
        title: "Incomplete Substitution",
        description: "Please select a new player",
        variant: "destructive",
      });
      return;
    }

    if (substitutionType === "batter" && (!replacingPlayer || battingPosition === undefined)) {
      toast({
        title: "Incomplete Substitution", 
        description: "Please select batting position for batter substitution",
        variant: "destructive",
      });
      return;
    }

    const substitutionData = {
      type: substitutionType,
      replacingPlayer: substitutionType === "batter" ? replacingPlayer : currentLineup?.startingPitcher,
      newPlayer,
      battingPosition: substitutionType === "batter" ? battingPosition : undefined,
    };

    makeSubstitutionMutation.mutate(substitutionData);
  };

  const getPlayersInLineup = () => {
    if (!currentLineup?.battingOrder || !players) return [];
    return currentLineup.battingOrder.map((playerId: string, index: number) => {
      const player = players.find(p => p.id === playerId);
      return { player, position: index + 1 };
    }).filter((item: any) => item.player);
  };

  const getAvailablePlayers = () => {
    if (!players || !currentLineup) return [];
    const usedPlayerIds = [
      ...(currentLineup.battingOrder || []),
      currentLineup.startingPitcher
    ].filter(Boolean);
    return players.filter(player => !usedPlayerIds.includes(player.id!));
  };

  const getPlayerName = (playerId: string) => {
    const player = players?.find(p => p.id === playerId);
    return player ? `${player.playerName} (${player.position || "N/A"})` : "";
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center">
            <i className="fas fa-exchange-alt mr-2 text-blue-600"></i>
            Player Substitution
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6">
          {/* Substitution Type Selection */}
          <Card>
            <CardContent className="p-4">
              <h4 className="font-semibold mb-3">Substitution Type</h4>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant={substitutionType === "batter" ? "default" : "outline"}
                  onClick={() => setSubstitutionType("batter")}
                  className="w-full"
                  data-testid="button-sub-type-batter"
                >
                  <i className="fas fa-baseball-ball mr-2"></i>Batter
                </Button>
                <Button
                  variant={substitutionType === "pitcher" ? "default" : "outline"}
                  onClick={() => setSubstitutionType("pitcher")}
                  className="w-full"
                  data-testid="button-sub-type-pitcher"
                >
                  <i className="fas fa-hand-paper mr-2"></i>Pitcher
                </Button>
                <Button
                  variant={substitutionType === "fielder" ? "default" : "outline"}
                  onClick={() => setSubstitutionType("fielder")}
                  className="w-full"
                  data-testid="button-sub-type-fielder"
                >
                  <i className="fas fa-running mr-2"></i>Fielder
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Batter Substitution */}
          {substitutionType === "batter" && (
            <Card>
              <CardContent className="p-4">
                <h4 className="font-semibold mb-3">Batter Substitution</h4>
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Replace Batter At Position
                    </label>
                    <Select value={battingPosition.toString()} onValueChange={(value) => {
                      const pos = parseInt(value);
                      setBattingPosition(pos);
                      setReplacingPlayer(currentLineup?.battingOrder?.[pos] || "");
                    }}>
                      <SelectTrigger data-testid="select-batting-position">
                        <SelectValue placeholder="Select batting position" />
                      </SelectTrigger>
                      <SelectContent>
                        {getPlayersInLineup().map((item: any) => (
                          <SelectItem key={item.position - 1} value={(item.position - 1).toString()}>
                            {item.position}. {item.player.playerName} ({item.player.position || "N/A"})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {replacingPlayer && (
                    <div className="p-3 bg-red-50 rounded-lg">
                      <p className="text-sm text-red-800">
                        <strong>Removing:</strong> {getPlayerName(replacingPlayer)}
                      </p>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Pitcher Substitution */}
          {substitutionType === "pitcher" && (
            <Card>
              <CardContent className="p-4">
                <h4 className="font-semibold mb-3">Pitcher Substitution</h4>
                <div className="p-3 bg-red-50 rounded-lg">
                  <p className="text-sm text-red-800">
                    <strong>Removing Current Pitcher:</strong> {getPlayerName(currentLineup?.startingPitcher)}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* New Player Selection */}
          <Card>
            <CardContent className="p-4">
              <h4 className="font-semibold mb-3">Select New Player</h4>
              <Select value={newPlayer} onValueChange={setNewPlayer}>
                <SelectTrigger data-testid="select-new-player">
                  <SelectValue placeholder="Select replacement player" />
                </SelectTrigger>
                <SelectContent>
                  {getAvailablePlayers().map((player) => (
                    <SelectItem key={player.id} value={player.id!}>
                      {player.playerName} ({player.position || "N/A"})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {getAvailablePlayers().length === 0 && (
                <p className="text-sm text-gray-500 mt-2">
                  No available players for substitution
                </p>
              )}
            </CardContent>
          </Card>
        </div>

        <div className="flex justify-end space-x-4 mt-6">
          <Button variant="outline" onClick={onClose} data-testid="button-cancel-substitution">
            Cancel
          </Button>
          <Button
            onClick={handleSubstitution}
            disabled={makeSubstitutionMutation.isPending || !newPlayer}
            className="bg-blue-600 hover:bg-blue-700"
            data-testid="button-confirm-substitution"
          >
            {makeSubstitutionMutation.isPending ? "Making Substitution..." : "Confirm Substitution"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}