import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { Team, TeamPlayer, User } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertTeamPlayerSchema } from "@shared/schema";
import { z } from "zod";

const addPlayerSchema = z.object({
  playerName: z.string().min(1, "Player name is required"),
  position: z.string().optional(),
  jerseyNumber: z.number().optional(),
});

type AddPlayerFormData = z.infer<typeof addPlayerSchema>;

export default function Players() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const [isDialogOpen, setIsDialogOpen] = useState(false);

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

  const { data: teams, isLoading: teamsLoading } = useQuery<Team[]>({
    queryKey: ["/api/teams"],
    retry: false,
  });

  const { data: players, isLoading: playersLoading } = useQuery<(TeamPlayer & { player?: User })[]>({
    queryKey: ["/api/teams", teams?.[0]?.id, "players"],
    enabled: !!teams?.[0]?.id,
    retry: false,
  });

  const form = useForm<AddPlayerFormData>({
    resolver: zodResolver(addPlayerSchema),
    defaultValues: {
      position: "",
      jerseyNumber: undefined,
      playerName: "",
    },
  });

  const addPlayerMutation = useMutation({
    mutationFn: async (data: AddPlayerFormData) => {
      // Note: In a real implementation, you'd need to look up the player by email
      // For now, we'll just create a placeholder user entry
      const playerData = {
        teamId: teams?.[0]?.id,
        playerName: data.playerName,
        position: data.position,
        jerseyNumber: data.jerseyNumber,
      };
      await apiRequest("POST", `/api/teams/${teams?.[0]?.id}/players`, playerData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", teams?.[0]?.id, "players"] });
      toast({
        title: "Success",
        description: "Player added successfully",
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
        description: "Failed to add player",
        variant: "destructive",
      });
    },
  });

  if (isLoading || teamsLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading players...</p>
        </div>
      </div>
    );
  }

  if (!teams || teams.length === 0) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <div className="flex">
          <Sidebar />
          <main className="flex-1 p-6">
            <div className="text-center py-12">
              <i className="fas fa-users text-6xl text-gray-300 mb-4"></i>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">No Teams Found</h2>
              <p className="text-gray-600 mb-6">Create your first team to manage players.</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const handleAddPlayer = (data: AddPlayerFormData) => {
    console.log("Form data being submitted:", data);
    console.log("Form errors:", form.formState.errors);
    addPlayerMutation.mutate(data);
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
                <h1 className="text-3xl font-bold text-gray-900 mb-2" data-testid="text-players-title">Team Roster</h1>
                <p className="text-gray-600">Manage your team's players and track their performance</p>
              </div>
              <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-baseball-green-600 hover:bg-baseball-green-700" data-testid="button-add-player">
                    <i className="fas fa-user-plus mr-2"></i>Add Player
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Add Player to Team</DialogTitle>
                  </DialogHeader>
                  <Form {...form}>
                    <form onSubmit={form.handleSubmit(handleAddPlayer)} className="space-y-4">
                      <FormField
                        control={form.control}
                        name="playerName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Player Name</FormLabel>
                            <FormControl>
                              <Input 
                                type="text" 
                                placeholder="John Smith" 
                                data-testid="input-player-name"
                                {...field} 
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="position"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Position</FormLabel>
                            <FormControl>
                              <Input placeholder="e.g., 1B, CF, RHP" data-testid="input-position" value={field.value || ""} onChange={field.onChange} onBlur={field.onBlur} name={field.name} ref={field.ref} disabled={field.disabled} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="jerseyNumber"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Jersey Number (Optional)</FormLabel>
                            <FormControl>
                              <Input 
                                type="number" 
                                placeholder="12" 
                                data-testid="input-jersey-number"
                                {...field}
                                onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : undefined)}
                                value={field.value || ""}
                              />
                            </FormControl>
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
                          disabled={addPlayerMutation.isPending}
                          className="bg-baseball-green-600 hover:bg-baseball-green-700"
                          data-testid="button-add-player-submit"
                        >
                          {addPlayerMutation.isPending ? "Adding..." : "Add Player"}
                        </Button>
                      </div>
                    </form>
                  </Form>
                </DialogContent>
              </Dialog>
            </div>

            {playersLoading ? (
              <div className="text-center py-12">
                <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
                <p className="text-gray-600">Loading players...</p>
              </div>
            ) : !players || players.length === 0 ? (
              <div className="text-center py-12">
                <i className="fas fa-users text-6xl text-gray-300 mb-4"></i>
                <h2 className="text-2xl font-bold text-gray-900 mb-2">No Players Found</h2>
                <p className="text-gray-600 mb-6">Add your first player to build your team roster.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {players.map((teamPlayer, index) => (
                  <Card key={teamPlayer.playerId || `player-${index}`} data-testid={`card-player-${teamPlayer.playerId || index}`}>
                    <CardContent className="p-6">
                      <div className="flex items-center space-x-4">
                        {teamPlayer.jerseyNumber && (
                          <div className="w-12 h-12 bg-baseball-green-100 rounded-full flex items-center justify-center">
                            <span className="text-lg font-bold text-baseball-green-700" data-testid={`jersey-${teamPlayer.playerId || index}`}>
                              {teamPlayer.jerseyNumber}
                            </span>
                          </div>
                        )}
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900" data-testid={`name-${teamPlayer.playerId || index}`}>
                            {teamPlayer.playerName || (teamPlayer.player ? `${teamPlayer.player.firstName || ''} ${teamPlayer.player.lastName || ''}`.trim() : 'Unknown Player')}
                          </h3>
                          {teamPlayer.position && (
                            <p className="text-sm text-gray-600" data-testid={`position-${teamPlayer.playerId || index}`}>
                              {teamPlayer.position}
                            </p>
                          )}
                          <p className="text-xs text-gray-500" data-testid={`joined-${teamPlayer.playerId || index}`}>
                            Joined {teamPlayer.joinedAt ? new Date(teamPlayer.joinedAt).toLocaleDateString() : 'Recently'}
                          </p>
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
    </div>
  );
}
