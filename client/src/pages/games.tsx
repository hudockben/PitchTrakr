import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { Game } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import { useOnboarding } from "@/hooks/useOnboarding";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertGameSchema } from "@shared/schema";
import { z } from "zod";
import LineupSetupModal from "@/components/game/lineup-setup-modal";

const createGameSchema = insertGameSchema.omit({ teamId: true }).extend({
  gameDate: z.string(),
});

type CreateGameFormData = z.infer<typeof createGameSchema>;

export default function Games() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { selectedTeam } = useTeam();
  const { triggerPageStep } = useOnboarding();
  
  // Show loading while team is switching to prevent white screen - BEFORE other hooks
  if (!selectedTeam) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading team data...</p>
        </div>
      </div>
    );
  }

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [lineupGameId, setLineupGameId] = useState<string>("");
  const [isLineupModalOpen, setIsLineupModalOpen] = useState(false);

  // Redirect to home if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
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
  }, [isAuthenticated, isLoading, toast]);

  // Removed automatic onboarding trigger - users can manually start Help Tour
  // useEffect(() => {
  //   if (isAuthenticated && selectedTeam) {
  //     triggerPageStep('games');
  //   }
  // }, [isAuthenticated, selectedTeam, triggerPageStep]);

  const { data: games, isLoading: gamesLoading } = useQuery<Game[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "games"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  const form = useForm<CreateGameFormData>({
    resolver: zodResolver(createGameSchema),
    defaultValues: {
      opponent: "",
      gameDate: new Date().toISOString().split('T')[0],
      homeTeam: true,
      status: "scheduled",
    },
  });

  const createGameMutation = useMutation({
    mutationFn: async (data: CreateGameFormData) => {
      const gameData = {
        ...data,
        teamId: selectedTeam?.id,
        gameDate: new Date(data.gameDate),
      };
      await apiRequest("POST", "/api/games", gameData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "games"] });
      toast({
        title: "Success",
        description: "Game created successfully",
      });
      setIsDialogOpen(false);
      form.reset();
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
        description: "Failed to create game",
        variant: "destructive",
      });
    },
  });

  // Direct start game without lineup requirement - using manual input system
  const startGameMutation = useMutation({
    mutationFn: async (gameId: string) => {
      await apiRequest("PATCH", `/api/games/${gameId}`, { 
        status: "live"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "games"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "games", "live"] });
      toast({
        title: "Success", 
        description: "Game started! Use manual input to set batters as they come up.",
      });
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

  const handleStartGameClick = (gameId: string) => {
    startGameMutation.mutate(gameId);
  };

  const endGameMutation = useMutation({
    mutationFn: async (gameId: string) => {
      await apiRequest("PATCH", `/api/games/${gameId}/end`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "games"] });
      toast({
        title: "Success",
        description: "Game ended successfully",
      });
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
        description: "Failed to end game",
        variant: "destructive",
      });
    },
  });

  const deleteGameMutation = useMutation({
    mutationFn: async (gameId: string) => {
      await apiRequest("DELETE", `/api/games/${gameId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "games"] });
      toast({
        title: "Success",
        description: "Game deleted successfully",
      });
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
        description: "Failed to delete game",
        variant: "destructive",
      });
    },
  });

  const restartGameMutation = useMutation({
    mutationFn: async (gameId: string) => {
      await apiRequest("PATCH", `/api/games/${gameId}/restart`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "games"] });
      toast({
        title: "Success",
        description: "Game restarted successfully with existing lineup",
      });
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
        description: "Failed to restart game",
        variant: "destructive",
      });
    },
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading games...</p>
        </div>
      </div>
    );
  }

  if (!selectedTeam) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <div className="flex">
          <Sidebar />
          <main className="flex-1 p-6">
            <div className="text-center py-12">
              <i className="fas fa-users text-6xl text-gray-300 mb-4"></i>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">No Teams Found</h2>
              <p className="text-gray-600 mb-6">Create your first team to manage games.</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const handleCreateGame = (data: CreateGameFormData) => {
    createGameMutation.mutate(data);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6 max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-8">
              <div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2" data-testid="text-games-title">Games</h1>
                <p className="text-gray-600">Manage your team's game schedule and track live games</p>
              </div>
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-baseball-green-600 hover:bg-baseball-green-700" data-testid="button-new-game">
                    <i className="fas fa-plus mr-2"></i>New Game
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create New Game</DialogTitle>
                  </DialogHeader>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleCreateGame)} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="opponent"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Opponent</FormLabel>
                            <FormControl>
                              <Input placeholder="Enter opponent team name" data-testid="input-opponent" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="gameDate"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Game Date</FormLabel>
                            <FormControl>
                              <Input type="date" data-testid="input-game-date" {...field} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="homeTeam"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Home/Away</FormLabel>
                            <Select 
                              onValueChange={(value) => field.onChange(value === "true")}
                              value={field.value ? "true" : "false"}
                            >
                              <FormControl>
                                <SelectTrigger data-testid="select-home-away">
                                  <SelectValue placeholder="Select home or away" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="true">Home Game</SelectItem>
                                <SelectItem value="false">Away Game</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <div className="flex justify-end space-x-2">
                        <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)} data-testid="button-cancel">
                          Cancel
                        </Button>
                        <Button 
                          type="submit" 
                          disabled={createGameMutation.isPending}
                          className="bg-baseball-green-600 hover:bg-baseball-green-700"
                          data-testid="button-create-game"
                        >
                          {createGameMutation.isPending ? "Creating..." : "Create Game"}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>

            {gamesLoading ? (
              <div className="text-center py-12">
                <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
                <p className="text-gray-600">Loading games...</p>
              </div>
            ) : !games || games.length === 0 ? (
              <div className="text-center py-12">
                <i className="fas fa-gamepad text-6xl text-gray-300 mb-4"></i>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">No Games Scheduled</h2>
                <p className="text-gray-600 mb-6">Create your first game to get started with pitch tracking.</p>
              </div>
            ) : (
              <div className="grid gap-6">
                {games.map((game: Game) => (
                  <Card key={game.id} data-testid={`card-game-${game.id}`}>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center space-x-4">
                          <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${
                            game.status === "live" 
                              ? "bg-green-100" 
                              : game.status === "completed"
                              ? "bg-blue-100"
                              : "bg-gray-100"
                          }`}>
                            <i className="fas fa-baseball-ball text-lg"></i>
                          </div>
                          <div>
                            <div className="flex items-center space-x-2">
                              <span className="font-semibold text-gray-900 text-lg" data-testid={`text-opponent-${game.id}`}>
                                vs {game.opponent}
                              </span>
                              <span className={`px-2 py-1 rounded text-xs font-medium ${
                                game.status === "live"
                                  ? "bg-green-100 text-green-800"
                                  : game.status === "completed"
                                  ? "bg-blue-100 text-blue-800"
                                  : "bg-gray-100 text-gray-800"
                              }`} data-testid={`status-${game.id}`}>
                                {(game.status || 'scheduled').toUpperCase()}
                              </span>
                            </div>
                            <div className="text-sm text-gray-500" data-testid={`text-date-${game.id}`}>
                              {new Date(game.gameDate).toLocaleDateString()}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-4">
                          {game.finalScore && (
                            <div className="text-right">
                              <div className="font-bold text-lg font-mono" data-testid={`text-score-${game.id}`}>
                                {game.finalScore}
                              </div>
                            </div>
                          )}
                          <div className="flex items-center space-x-2">
                            {(!game.status || game.status === "scheduled") && (
                              <Button
                                onClick={() => handleStartGameClick(game.id)}
                                className="bg-baseball-green-600 hover:bg-baseball-green-700"
                                data-testid={`button-start-game-${game.id}`}
                              >
                                Start Game
                              </Button>
                            )}
                            {game.status === "live" && (
                              <Button
                                onClick={() => endGameMutation.mutate(game.id)}
                                disabled={endGameMutation.isPending}
                                className="bg-blue-600 hover:bg-blue-700"
                                data-testid={`button-end-game-${game.id}`}
                              >
                                End Game
                              </Button>
                            )}
                            {(game.status === "completed" || game.status === "live") && (
                              <Button
                                onClick={() => restartGameMutation.mutate(game.id)}
                                disabled={restartGameMutation.isPending}
                                className="bg-orange-600 hover:bg-orange-700"
                                size="sm"
                                data-testid={`button-restart-game-${game.id}`}
                              >
                                <i className="fas fa-redo mr-1"></i>Restart
                              </Button>
                            )}
                            {game.status === "completed" && (
                              <Button
                                onClick={() => window.location.href = `/`}
                                variant="outline"
                                size="sm"
                                data-testid={`button-view-game-${game.id}`}
                              >
                                <i className="fas fa-eye mr-1"></i>View
                              </Button>
                            )}
                            <Button
                              onClick={() => deleteGameMutation.mutate(game.id)}
                              disabled={deleteGameMutation.isPending}
                              variant="destructive"
                              size="sm"
                              data-testid={`button-delete-game-${game.id}`}
                            >
                              <i className="fas fa-trash mr-1"></i>Delete
                            </Button>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </div>
        </main>
      </div>
      
      {/* Lineup Setup Modal */}
      <LineupSetupModal
        isOpen={isLineupModalOpen}
        onClose={() => setIsLineupModalOpen(false)}
        gameId={lineupGameId}
        teamId={selectedTeam?.id || ""}
      />
    </div>
  );
}
