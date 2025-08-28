import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { DragDropContext, Droppable, Draggable, DropResult } from "react-beautiful-dnd";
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
  team: {
    battingOrder: string[]; // Array of player IDs in batting order
    startingPitcher: string;
  };
  opponent: {
    battingOrder: string[]; // Array of player names in batting order
    startingPitcher: string;
  };
}

export default function LineupSetupModal({ isOpen, onClose, gameId, teamId }: LineupSetupModalProps) {
  const { toast } = useToast();
  const [teamBattingOrder, setTeamBattingOrder] = useState<string[]>(Array(9).fill(""));
  const [teamStartingPitcher, setTeamStartingPitcher] = useState<string>("");
  const [opponentBattingOrder, setOpponentBattingOrder] = useState<string[]>(Array(9).fill(""));
  const [opponentStartingPitcher, setOpponentStartingPitcher] = useState<string>("");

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
        description: "Game started with lineups!",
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
    setTeamBattingOrder(Array(9).fill(""));
    setTeamStartingPitcher("");
    setOpponentBattingOrder(Array(9).fill(""));
    setOpponentStartingPitcher("");
  };

  const updateTeamBattingOrder = (position: number, playerId: string) => {
    const newOrder = [...teamBattingOrder];
    newOrder[position] = playerId;
    setTeamBattingOrder(newOrder);
  };

  const updateOpponentBattingOrder = (position: number, playerName: string) => {
    const newOrder = [...opponentBattingOrder];
    newOrder[position] = playerName;
    setOpponentBattingOrder(newOrder);
  };

  const addTeamBatter = () => {
    setTeamBattingOrder([...teamBattingOrder, ""]);
  };

  const addOpponentBatter = () => {
    setOpponentBattingOrder([...opponentBattingOrder, ""]);
  };

  const getAvailableTeamPlayers = (currentPosition: number) => {
    if (!players) return [];
    const usedPlayers = teamBattingOrder.filter((id, index) => id && index !== currentPosition);
    return players.filter(player => !usedPlayers.includes(player.id!));
  };

  const isLineupComplete = () => {
    const teamComplete = teamBattingOrder.every(id => id !== "") && teamStartingPitcher !== "";
    const opponentComplete = opponentBattingOrder.every(name => name.trim() !== "") && opponentStartingPitcher.trim() !== "";
    return teamComplete && opponentComplete;
  };

  const handleStartGame = () => {
    if (!isLineupComplete()) {
      toast({
        title: "Incomplete Lineups",
        description: "Please complete both team and opponent lineups (9 batters and a starting pitcher each)",
        variant: "destructive",
      });
      return;
    }

    const lineupData: LineupData = {
      team: {
        battingOrder: teamBattingOrder,
        startingPitcher: teamStartingPitcher,
      },
      opponent: {
        battingOrder: opponentBattingOrder,
        startingPitcher: opponentStartingPitcher,
      },
    };

    startGameMutation.mutate(lineupData);
  };

  const getTeamPlayerName = (playerId: string) => {
    const player = players?.find(p => p.id === playerId);
    return player ? `${player.playerName} (${player.position || "N/A"})` : "";
  };

  // Handle drag and drop for team batting order
  const handleTeamDragEnd = (result: DropResult) => {
    if (!result.destination) return;

    const newOrder = Array.from(teamBattingOrder);
    const [reorderedItem] = newOrder.splice(result.source.index, 1);
    newOrder.splice(result.destination.index, 0, reorderedItem);

    setTeamBattingOrder(newOrder);
  };

  // Handle drag and drop for opponent batting order
  const handleOpponentDragEnd = (result: DropResult) => {
    if (!result.destination) return;

    const newOrder = Array.from(opponentBattingOrder);
    const [reorderedItem] = newOrder.splice(result.source.index, 1);
    newOrder.splice(result.destination.index, 0, reorderedItem);

    setOpponentBattingOrder(newOrder);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-2xl">Set Starting Lineup</DialogTitle>
        </DialogHeader>
        
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
          {/* Your Team Lineup */}
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-baseball-green-700 border-b pb-2">Your Team Lineup</h2>
            
            {/* Team Batting Order */}
            <Card>
              <CardContent className="p-6">
                <h3 className="text-xl font-bold mb-4 flex items-center">
                  <i className="fas fa-list-ol mr-2 text-baseball-green-600"></i>
                  Batting Order
                  <span className="text-sm text-gray-500 ml-2 font-normal">(Drag to reorder)</span>
                </h3>
                <DragDropContext onDragEnd={handleTeamDragEnd}>
                  <Droppable droppableId="team-batting-order">
                    {(provided) => (
                      <div 
                        {...provided.droppableProps} 
                        ref={provided.innerRef}
                        className="space-y-3"
                      >
                        {teamBattingOrder.map((playerId, index) => {
                          // Only make draggable if a player is selected
                          if (!playerId) {
                            // Regular non-draggable row for empty slots
                            return (
                              <div key={index} className="flex items-center space-x-3">
                                <div className="w-8 h-8 bg-baseball-green-100 rounded-full flex items-center justify-center">
                                  <span className="font-bold text-baseball-green-700">{index + 1}</span>
                                </div>
                                <div className="flex-1">
                                  <Select
                                    value={playerId}
                                    onValueChange={(value) => updateTeamBattingOrder(index, value)}
                                  >
                                    <SelectTrigger data-testid={`select-team-batter-${index + 1}`}>
                                      <SelectValue placeholder={`Select ${index + 1}${index === 0 ? 'st' : index === 1 ? 'nd' : index === 2 ? 'rd' : 'th'} batter`} />
                                    </SelectTrigger>
                                    <SelectContent>
                                      {getAvailableTeamPlayers(index).map((player) => (
                                        <SelectItem key={player.id} value={player.id!}>
                                          {player.playerName} ({player.position || "N/A"})
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                              </div>
                            );
                          }
                          
                          // Draggable row for players that are selected
                          return (
                            <Draggable 
                              key={`team-batter-${index}`} 
                              draggableId={`team-batter-${index}`} 
                              index={index}
                            >
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  className={`flex items-center space-x-3 p-3 rounded-lg border-2 transition-all ${
                                    snapshot.isDragging 
                                      ? 'bg-blue-50 border-blue-400 shadow-lg transform rotate-2' 
                                      : 'bg-white border-green-200 hover:border-green-300 hover:shadow-md'
                                  }`}
                                >
                                  <div 
                                    {...provided.dragHandleProps}
                                    className="w-8 h-8 bg-amber-600 text-white rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing hover:bg-amber-700 transform hover:scale-105 transition-transform"
                                    title="Drag to reorder"
                                  >
                                    <i className="fas fa-baseball-bat-ball text-xs rotate-45"></i>
                                  </div>
                                  <div className="w-8 h-8 bg-baseball-green-100 rounded-full flex items-center justify-center">
                                    <span className="font-bold text-baseball-green-700">{index + 1}</span>
                                  </div>
                                  <div className="flex-1">
                                    <Select
                                      value={playerId}
                                      onValueChange={(value) => updateTeamBattingOrder(index, value)}
                                    >
                                      <SelectTrigger data-testid={`select-team-batter-${index + 1}`}>
                                        <SelectValue placeholder={`Select ${index + 1}${index === 0 ? 'st' : index === 1 ? 'nd' : index === 2 ? 'rd' : 'th'} batter`} />
                                      </SelectTrigger>
                                      <SelectContent>
                                        {getAvailableTeamPlayers(index).map((player) => (
                                          <SelectItem key={player.id} value={player.id!}>
                                            {player.playerName} ({player.position || "N/A"})
                                          </SelectItem>
                                        ))}
                                      </SelectContent>
                                    </Select>
                                  </div>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => updateTeamBattingOrder(index, "")}
                                    className="w-8 h-8 p-0 text-red-600 border-red-300 hover:bg-red-50 rounded-full flex items-center justify-center"
                                    data-testid={`button-remove-team-batter-${index + 1}`}
                                  >
                                    <i className="fas fa-times text-sm"></i>
                                  </Button>
                                </div>
                              )}
                            </Draggable>
                          );
                        })}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </DragDropContext>
                <Button 
                  type="button"
                  variant="outline" 
                  onClick={addTeamBatter} 
                  className="w-full mt-3 text-baseball-green-600 border-baseball-green-600 hover:bg-baseball-green-50"
                  data-testid="button-add-team-batter"
                >
                  <i className="fas fa-plus mr-2"></i>
                  Add Batter
                </Button>
              </CardContent>
            </Card>

            {/* Team Starting Pitcher */}
            <Card>
              <CardContent className="p-6">
                <h3 className="text-xl font-bold mb-4 flex items-center">
                  <i className="fas fa-baseball-ball mr-2 text-blue-600"></i>
                  Starting Pitcher
                </h3>
                
                <Select value={teamStartingPitcher} onValueChange={setTeamStartingPitcher}>
                  <SelectTrigger data-testid="select-team-starting-pitcher">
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
              </CardContent>
            </Card>
          </div>

          {/* Opponent Lineup */}
          <div className="space-y-6">
            <h2 className="text-2xl font-bold text-red-700 border-b pb-2">Opponent Lineup</h2>
            
            {/* Opponent Batting Order */}
            <Card>
              <CardContent className="p-6">
                <h3 className="text-xl font-bold mb-4 flex items-center">
                  <i className="fas fa-list-ol mr-2 text-red-600"></i>
                  Batting Order
                  <span className="text-sm text-gray-500 ml-2 font-normal">(Drag to reorder)</span>
                </h3>
                <DragDropContext onDragEnd={handleOpponentDragEnd}>
                  <Droppable droppableId="opponent-batting-order">
                    {(provided) => (
                      <div 
                        {...provided.droppableProps} 
                        ref={provided.innerRef}
                        className="space-y-3"
                      >
                        {opponentBattingOrder.map((playerName, index) => {
                          // Only make draggable if a player name is entered
                          if (!playerName.trim()) {
                            // Regular non-draggable row for empty slots
                            return (
                              <div key={index} className="flex items-center space-x-3">
                                <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                                  <span className="font-bold text-red-700">{index + 1}</span>
                                </div>
                                <div className="flex-1">
                                  <input
                                    type="text"
                                    value={playerName}
                                    onChange={(e) => updateOpponentBattingOrder(index, e.target.value)}
                                    placeholder={`Enter ${index + 1}${index === 0 ? 'st' : index === 1 ? 'nd' : index === 2 ? 'rd' : 'th'} batter name`}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                                    data-testid={`input-opponent-batter-${index + 1}`}
                                  />
                                </div>
                              </div>
                            );
                          }
                          
                          // Draggable row for players that have names entered
                          return (
                            <Draggable 
                              key={`opponent-batter-${index}`} 
                              draggableId={`opponent-batter-${index}`} 
                              index={index}
                            >
                              {(provided, snapshot) => (
                                <div
                                  ref={provided.innerRef}
                                  {...provided.draggableProps}
                                  className={`flex items-center space-x-3 p-3 rounded-lg border-2 transition-all ${
                                    snapshot.isDragging 
                                      ? 'bg-blue-50 border-blue-400 shadow-lg transform rotate-2' 
                                      : 'bg-white border-red-200 hover:border-red-300 hover:shadow-md'
                                  }`}
                                >
                                  <div 
                                    {...provided.dragHandleProps}
                                    className="w-8 h-8 bg-amber-600 text-white rounded-full flex items-center justify-center cursor-grab active:cursor-grabbing hover:bg-amber-700 transform hover:scale-105 transition-transform"
                                    title="Drag to reorder"
                                  >
                                    <i className="fas fa-baseball-bat-ball text-xs rotate-45"></i>
                                  </div>
                                  <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                                    <span className="font-bold text-red-700">{index + 1}</span>
                                  </div>
                                  <div className="flex-1">
                                    <input
                                      type="text"
                                      value={playerName}
                                      onChange={(e) => updateOpponentBattingOrder(index, e.target.value)}
                                      placeholder={`Enter ${index + 1}${index === 0 ? 'st' : index === 1 ? 'nd' : index === 2 ? 'rd' : 'th'} batter name`}
                                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                                      data-testid={`input-opponent-batter-${index + 1}`}
                                    />
                                  </div>
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => updateOpponentBattingOrder(index, "")}
                                    className="w-8 h-8 p-0 text-red-600 border-red-300 hover:bg-red-50 rounded-full flex items-center justify-center"
                                    data-testid={`button-remove-opponent-batter-${index + 1}`}
                                  >
                                    <i className="fas fa-times text-sm"></i>
                                  </Button>
                                </div>
                              )}
                            </Draggable>
                          );
                        })}
                        {provided.placeholder}
                      </div>
                    )}
                  </Droppable>
                </DragDropContext>
                <Button 
                  type="button"
                  variant="outline" 
                  onClick={addOpponentBatter} 
                  className="w-full mt-3 text-red-600 border-red-600 hover:bg-red-50"
                  data-testid="button-add-opponent-batter"
                >
                  <i className="fas fa-plus mr-2"></i>
                  Add Batter
                </Button>
              </CardContent>
            </Card>

            {/* Opponent Starting Pitcher */}
            <Card>
              <CardContent className="p-6">
                <h3 className="text-xl font-bold mb-4 flex items-center">
                  <i className="fas fa-baseball-ball mr-2 text-orange-600"></i>
                  Starting Pitcher
                </h3>
                
                <input
                  type="text"
                  value={opponentStartingPitcher}
                  onChange={(e) => setOpponentStartingPitcher(e.target.value)}
                  placeholder="Enter starting pitcher name"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                  data-testid="input-opponent-starting-pitcher"
                />
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Lineup Summary */}
        <Card className="mt-8">
          <CardContent className="p-6">
            <h3 className="text-xl font-bold mb-4">Lineup Summary</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h4 className="font-semibold mb-3 text-baseball-green-700">Your Team</h4>
                <div className="space-y-2 text-sm">
                  {teamBattingOrder.map((playerId, index) => (
                    <div key={index} className="flex justify-between">
                      <span>{index + 1}.</span>
                      <span className={!playerId ? "text-gray-400" : ""}>
                        {playerId ? getTeamPlayerName(playerId) : "Not selected"}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t pt-2">
                    <span className="font-medium">Pitcher:</span>
                    <span className={!teamStartingPitcher ? "text-gray-400" : ""}>
                      {teamStartingPitcher ? getTeamPlayerName(teamStartingPitcher) : "Not selected"}
                    </span>
                  </div>
                </div>
              </div>
              <div>
                <h4 className="font-semibold mb-3 text-red-700">Opponent</h4>
                <div className="space-y-2 text-sm">
                  {opponentBattingOrder.map((playerName, index) => (
                    <div key={index} className="flex justify-between">
                      <span>{index + 1}.</span>
                      <span className={!playerName.trim() ? "text-gray-400" : ""}>
                        {playerName.trim() || "Not entered"}
                      </span>
                    </div>
                  ))}
                  <div className="flex justify-between border-t pt-2">
                    <span className="font-medium">Pitcher:</span>
                    <span className={!opponentStartingPitcher.trim() ? "text-gray-400" : ""}>
                      {opponentStartingPitcher.trim() || "Not entered"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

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