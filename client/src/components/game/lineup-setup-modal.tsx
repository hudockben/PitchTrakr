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
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import {
  CSS,
} from '@dnd-kit/utilities';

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

// Draggable Sortable Item Component
interface SortableItemProps {
  id: string;
  index: number;
  children: React.ReactNode;
  isDragOverlay?: boolean;
}

function SortableItem({ id, index, children, isDragOverlay = false }: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`
        flex items-center space-x-3 p-2 border rounded-md
        ${isDragging ? 'z-50 shadow-lg' : 'hover:bg-gray-50'}
        ${isDragOverlay ? 'shadow-xl bg-white border-2 border-blue-300' : ''}
      `}
    >
      <div className="flex items-center space-x-3 w-full">
        <div 
          className="w-8 h-8 bg-gray-200 rounded-full flex items-center justify-center flex-shrink-0 cursor-grab active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <i className="fas fa-grip-vertical text-gray-500"></i>
        </div>
        {children}
      </div>
    </div>
  );
}

export default function LineupSetupModal({ isOpen, onClose, gameId, teamId }: LineupSetupModalProps) {
  const { toast } = useToast();
  const [teamBattingOrder, setTeamBattingOrder] = useState<string[]>(Array(9).fill(""));
  const [teamStartingPitcher, setTeamStartingPitcher] = useState<string>("");
  const [opponentBattingOrder, setOpponentBattingOrder] = useState<string[]>(Array(9).fill(""));
  const [opponentStartingPitcher, setOpponentStartingPitcher] = useState<string>("");

  // Drag and drop sensors
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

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

  // Handle drag end for team lineup
  const handleTeamDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = teamBattingOrder.indexOf(active.id as string);
      const newIndex = teamBattingOrder.indexOf(over.id as string);

      setTeamBattingOrder((items) => {
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  // Handle drag end for opponent lineup  
  const handleOpponentDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = parseInt(active.id as string);
      const newIndex = parseInt(over.id as string);

      setOpponentBattingOrder((items) => {
        return arrayMove(items, oldIndex, newIndex);
      });
    }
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
                  <span className="text-sm font-normal text-gray-500 ml-2">(Drag to reorder)</span>
                </h3>
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleTeamDragEnd}
                >
                  <SortableContext
                    items={teamBattingOrder}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-2">
                      {teamBattingOrder.map((playerId, index) => (
                        <SortableItem key={playerId || `team-${index}`} id={playerId || `team-${index}`} index={index}>
                          <div className="w-8 h-8 bg-baseball-green-100 rounded-full flex items-center justify-center">
                            <span className="font-bold text-baseball-green-700">{index + 1}</span>
                          </div>
                          <div className="flex-1 flex items-center space-x-2">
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
                            {playerId && playerId.trim() !== "" && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => updateTeamBattingOrder(index, "")}
                                className="h-8 w-8 p-0 text-red-500 border-red-300 hover:text-white hover:bg-red-500 flex-shrink-0"
                                data-testid={`button-clear-team-batter-${index + 1}`}
                              >
                                <i className="fas fa-times text-xs"></i>
                              </Button>
                            )}
                          </div>
                        </SortableItem>
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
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
                
                <div className="flex items-center space-x-2">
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
                  {teamStartingPitcher && teamStartingPitcher.trim() !== "" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setTeamStartingPitcher("")}
                      className="h-8 w-8 p-0 text-red-500 border-red-300 hover:text-white hover:bg-red-500 flex-shrink-0"
                      data-testid="button-clear-team-starting-pitcher"
                    >
                      <i className="fas fa-times text-xs"></i>
                    </Button>
                  )}
                </div>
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
                  <span className="text-sm font-normal text-gray-500 ml-2">(Drag to reorder)</span>
                </h3>
                <DndContext
                  sensors={sensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleOpponentDragEnd}
                >
                  <SortableContext
                    items={opponentBattingOrder.map((_, index) => index.toString())}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-2">
                      {opponentBattingOrder.map((playerName, index) => (
                        <SortableItem key={index} id={index.toString()} index={index}>
                          <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center">
                            <span className="font-bold text-red-700">{index + 1}</span>
                          </div>
                          <div className="flex-1 flex items-center space-x-2">
                            <input
                              type="text"
                              value={playerName}
                              onChange={(e) => updateOpponentBattingOrder(index, e.target.value)}
                              placeholder={`Enter ${index + 1}${index === 0 ? 'st' : index === 1 ? 'nd' : index === 2 ? 'rd' : 'th'} batter name`}
                              className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:border-red-500"
                              data-testid={`input-opponent-batter-${index + 1}`}
                            />
                            {playerName.trim() && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => updateOpponentBattingOrder(index, "")}
                                className="h-8 w-8 p-0 text-red-500 border-red-300 hover:text-white hover:bg-red-500 flex-shrink-0"
                                data-testid={`button-clear-opponent-batter-${index + 1}`}
                              >
                                <i className="fas fa-times text-xs"></i>
                              </Button>
                            )}
                          </div>
                        </SortableItem>
                      ))}
                    </div>
                  </SortableContext>
                </DndContext>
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
                
                <div className="flex items-center space-x-2">
                  <input
                    type="text"
                    value={opponentStartingPitcher}
                    onChange={(e) => setOpponentStartingPitcher(e.target.value)}
                    placeholder="Enter starting pitcher name"
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                    data-testid="input-opponent-starting-pitcher"
                  />
                  {opponentStartingPitcher.trim() && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setOpponentStartingPitcher("")}
                      className="h-8 w-8 p-0 text-red-500 border-red-300 hover:text-white hover:bg-red-500 flex-shrink-0"
                      data-testid="button-clear-opponent-starting-pitcher"
                    >
                      <i className="fas fa-times text-xs"></i>
                    </Button>
                  )}
                </div>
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