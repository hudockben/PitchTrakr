import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { Team, TeamPlayer, TeamStaff } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import { useWebSocket } from "@/hooks/useWebSocket";
import { isUnauthorizedError } from "@/lib/authUtils";
import { apiRequest, queryClient } from "@/lib/queryClient";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const editTeamSchema = z.object({
  name: z.string().min(1, "Team name is required"),
  description: z.string().optional(),
});

const addPlayerSchema = z.object({
  playerName: z.string().min(1, "Player name is required"),
  position: z.string().optional(),
  jerseyNumber: z.number().min(1).max(99).optional(),
});

const addTeamSchema = z.object({
  name: z.string().min(1, "Team name is required"),
  description: z.string().optional(),
});

type EditTeamFormData = z.infer<typeof editTeamSchema>;
type AddPlayerFormData = z.infer<typeof addPlayerSchema>;
type AddTeamFormData = z.infer<typeof addTeamSchema>;

export default function Clubhouse() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { teams, selectedTeam, setSelectedTeam } = useTeam();
  
  // Set up WebSocket for real-time updates
  const { isConnected } = useWebSocket({
    teamId: selectedTeam?.id,
    onStaffUpdate: () => {
      toast({
        title: "Team Updated",
        description: "Staff changes detected - refreshing data",
        duration: 3000,
      });
    }
  });
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingPlayer, setEditingPlayer] = useState<TeamPlayer | null>(null);
  const [isEditPlayerDialogOpen, setIsEditPlayerDialogOpen] = useState(false);
  const [isAddPlayerDialogOpen, setIsAddPlayerDialogOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<TeamStaff | null>(null);
  const [isEditStaffDialogOpen, setIsEditStaffDialogOpen] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>("");
  const [isAddTeamDialogOpen, setIsAddTeamDialogOpen] = useState(false);
  const [isJoinCodesExpanded, setIsJoinCodesExpanded] = useState(false);

  const editForm = useForm<EditTeamFormData>({
    resolver: zodResolver(editTeamSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  const addPlayerForm = useForm<AddPlayerFormData>({
    resolver: zodResolver(addPlayerSchema),
    defaultValues: {
      position: "",
      jerseyNumber: undefined,
      playerName: "",
    },
  });

  const editPlayerForm = useForm<AddPlayerFormData>({
    resolver: zodResolver(addPlayerSchema),
    defaultValues: {
      position: "",
      jerseyNumber: undefined,
      playerName: "",
    },
  });

  // Get players for selected team
  const { data: players, isLoading: playersLoading } = useQuery<TeamPlayer[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "players"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Get staff for selected team
  const { data: staff, isLoading: staffLoading } = useQuery<TeamStaff[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "staff"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Get join codes for selected team
  const { data: joinCodes } = useQuery<any[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "join-codes"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Team management mutations
  const addTeamForm = useForm<AddTeamFormData>({
    resolver: zodResolver(addTeamSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  const addTeamMutation = useMutation({
    mutationFn: async (data: AddTeamFormData) => {
      return await apiRequest("POST", "/api/teams", data);
    },
    onSuccess: (newTeam) => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams"] });
      toast({
        title: "Success",
        description: "Team created successfully",
      });
      setIsAddTeamDialogOpen(false);
      addTeamForm.reset();
      setSelectedTeam(newTeam);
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
        description: "Failed to create team",
        variant: "destructive",
      });
    },
  });

  const updateTeamMutation = useMutation({
    mutationFn: async (data: { id: string; updates: Partial<EditTeamFormData> }) => {
      await apiRequest("PUT", `/api/teams/${data.id}`, data.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams"] });
      toast({
        title: "Success",
        description: "Team updated successfully",
      });
      setIsEditDialogOpen(false);
      setEditingTeam(null);
      editForm.reset();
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
        description: "Failed to update team",
        variant: "destructive",
      });
    },
  });

  const deleteTeamMutation = useMutation({
    mutationFn: async (teamId: string) => {
      await apiRequest("DELETE", `/api/teams/${teamId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams"] });
      toast({
        title: "Success",
        description: "Team deleted successfully",
      });
      if (selectedTeam && selectedTeam.id === editingTeam?.id) {
        setSelectedTeam(null);
      }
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
        description: "Failed to delete team",
        variant: "destructive",
      });
    },
  });

  // Player management mutations
  const addPlayerMutation = useMutation({
    mutationFn: async (data: AddPlayerFormData) => {
      return await apiRequest("POST", `/api/teams/${selectedTeam?.id}/players`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "players"] });
      toast({
        title: "Success",
        description: "Player added successfully",
      });
      setIsAddPlayerDialogOpen(false);
      addPlayerForm.reset();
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

  const updatePlayerMutation = useMutation({
    mutationFn: async (data: { id: string; updates: Partial<AddPlayerFormData> }) => {
      await apiRequest("PUT", `/api/players/${data.id}`, data.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "players"] });
      toast({
        title: "Success",
        description: "Player updated successfully",
      });
      setIsEditPlayerDialogOpen(false);
      setEditingPlayer(null);
      editPlayerForm.reset();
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
        description: "Failed to update player",
        variant: "destructive",
      });
    },
  });

  const deletePlayerMutation = useMutation({
    mutationFn: async (playerId: string) => {
      await apiRequest("DELETE", `/api/players/${playerId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "players"] });
      toast({
        title: "Success",
        description: "Player removed successfully",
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
        description: "Failed to remove player",
        variant: "destructive",
      });
    },
  });

  // Staff management mutations
  const deleteStaffMutation = useMutation({
    mutationFn: async (staffId: string) => {
      await apiRequest("DELETE", `/api/staff/${staffId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "staff"] });
      toast({
        title: "Success",
        description: "Staff member removed successfully",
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
        description: "Failed to remove staff member",
        variant: "destructive",
      });
    },
  });

  // Handler functions
  const handleAddTeam = (data: AddTeamFormData) => {
    addTeamMutation.mutate(data);
  };

  const handleEditTeam = (team: Team) => {
    setEditingTeam(team);
    editForm.reset({
      name: team.name,
      description: team.description || "",
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdateTeam = (data: EditTeamFormData) => {
    if (editingTeam) {
      updateTeamMutation.mutate({ id: editingTeam.id, updates: data });
    }
  };

  const handleDeleteTeam = (teamId: string) => {
    deleteTeamMutation.mutate(teamId);
  };

  const handleAddPlayer = (data: AddPlayerFormData) => {
    addPlayerMutation.mutate(data);
  };

  const handleEditPlayer = (player: TeamPlayer) => {
    setEditingPlayer(player);
    editPlayerForm.reset({
      playerName: player.playerName || "",
      position: player.position || "",
      jerseyNumber: player.jerseyNumber || undefined,
    });
    setIsEditPlayerDialogOpen(true);
  };

  const handleUpdatePlayer = (data: AddPlayerFormData) => {
    if (editingPlayer) {
      updatePlayerMutation.mutate({ id: editingPlayer.id, updates: data });
    }
  };

  const handleDeletePlayer = (playerId: string) => {
    deletePlayerMutation.mutate(playerId);
  };

  const handleDeleteStaff = (staffId: string) => {
    deleteStaffMutation.mutate(staffId);
  };

  // Clear selected player when team changes
  useEffect(() => {
    setSelectedPlayerId("");
  }, [selectedTeam?.id]);

  // Redirect to login if not authenticated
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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading clubhouse...</p>
        </div>
      </div>
    );
  }

  // Helper function to find selected player
  const selectedPlayer = selectedPlayerId ? players?.find(p => p.id === selectedPlayerId) : null;

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6 max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-8">
              <div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2">
                  <i className="fas fa-home mr-3 text-baseball-green-600"></i>
                  Clubhouse
                </h1>
                <p className="text-gray-600">Manage your teams, players, and staff members</p>
              </div>
            </div>

            {/* Team Management Section */}
            <div className="mb-12">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-900">
                  <i className="fas fa-users mr-2 text-baseball-green-600"></i>
                  Your Teams
                </h2>
                <Dialog open={isAddTeamDialogOpen} onOpenChange={setIsAddTeamDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-baseball-green-600 hover:bg-baseball-green-700" data-testid="button-add-team">
                      <i className="fas fa-plus mr-2"></i>
                      Create Team
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Create New Team</DialogTitle>
                    </DialogHeader>
                    <Form {...addTeamForm}>
                      <form onSubmit={addTeamForm.handleSubmit(handleAddTeam)} className="space-y-4">
                        <FormField
                          control={addTeamForm.control}
                          name="name"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Team Name</FormLabel>
                              <FormControl>
                                <Input placeholder="Enter team name" data-testid="input-team-name" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={addTeamForm.control}
                          name="description"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Description (Optional)</FormLabel>
                              <FormControl>
                                <Input placeholder="Enter team description" data-testid="input-team-description" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <div className="flex space-x-4">
                          <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => setIsAddTeamDialogOpen(false)} 
                            data-testid="button-cancel-team"
                          >
                            Cancel
                          </Button>
                          <Button 
                            type="submit" 
                            disabled={addTeamMutation.isPending}
                            className="bg-baseball-green-600 hover:bg-baseball-green-700"
                            data-testid="button-create-team-submit"
                          >
                            {addTeamMutation.isPending ? "Creating..." : "Create Team"}
                          </Button>
                        </div>
                      </form>
                    </Form>
                  </DialogContent>
                </Dialog>
              </div>

              {!teams || teams.length === 0 ? (
                <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-lg">
                  <i className="fas fa-users text-6xl text-gray-300 mb-4"></i>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">No Teams Found</h3>
                  <p className="text-gray-600 mb-6">Create your first team to get started with PitchTrak.</p>
                  <Button onClick={() => setIsAddTeamDialogOpen(true)} className="bg-baseball-green-600 hover:bg-baseball-green-700">
                    <i className="fas fa-plus mr-2"></i>
                    Create Your First Team
                  </Button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {teams.map((team) => (
                    <Card key={team.id} className="cursor-pointer hover:shadow-lg transition-shadow border-l-4 border-l-baseball-green-600" data-testid={`team-card-${team.id}`}>
                      <CardContent className="p-6">
                        <div className="flex items-center justify-between">
                          <div className="flex-1" onClick={() => setSelectedTeam(team)}>
                            <h3 className="font-bold text-lg text-gray-900 mb-2" data-testid={`team-name-${team.id}`}>
                              {team.name}
                            </h3>
                            {team.description && (
                              <p className="text-sm text-gray-600 mb-3" data-testid={`team-description-${team.id}`}>
                                {team.description}
                              </p>
                            )}
                            <div className="flex items-center space-x-4 text-sm text-gray-500">
                              <span>
                                <i className="fas fa-users mr-1"></i>
                                {players?.length || 0} players
                              </span>
                              <span>
                                <i className="fas fa-user-tie mr-1"></i>
                                {staff?.length || 0} staff
                              </span>
                            </div>
                          </div>
                          <div className="flex space-x-2">
                            <Button size="sm" variant="outline" onClick={() => handleEditTeam(team)} data-testid={`button-edit-team-${team.id}`}>
                              <i className="fas fa-edit"></i>
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button size="sm" variant="outline" className="text-red-600 hover:text-red-700 hover:bg-red-50" data-testid={`button-delete-team-${team.id}`}>
                                  <i className="fas fa-trash"></i>
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Team</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to delete "{team.name}"? This will permanently delete the team, all its players, and all associated games. This action cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction 
                                    onClick={() => handleDeleteTeam(team.id)}
                                    className="bg-red-600 hover:bg-red-700"
                                    data-testid={`button-confirm-delete-team-${team.id}`}
                                  >
                                    Delete Team
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>

            {/* Staff Section */}
            {selectedTeam && (
              <div className="mt-12">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold text-gray-900">
                    <i className="fas fa-user-tie mr-2 text-baseball-green-600"></i>
                    {selectedTeam.name} Staff
                  </h2>
                  <div className="text-sm text-gray-600">
                    Staff can join using the join codes below
                  </div>
                </div>

                {staffLoading ? (
                  <div className="text-center py-12">
                    <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
                    <p className="text-gray-600">Loading staff...</p>
                  </div>
                ) : (!staff || staff.length === 0) ? (
                  <div className="text-center py-12">
                    <i className="fas fa-user-tie text-6xl text-gray-300 mb-4"></i>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">No Staff Members Found</h3>
                    <p className="text-gray-600 mb-6">Share the join codes below for staff to join your team.</p>
                  </div>
                ) : (
                  <div>
                    {/* Existing Staff Members */}
                    {staff && staff.length > 0 && (
                      <div className="mb-8">
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center space-x-3">
                            <h3 className="text-lg font-semibold text-gray-900">
                              <i className="fas fa-users mr-2 text-green-600"></i>
                              Active Staff ({staff.length})
                            </h3>
                            <div className="flex items-center space-x-1 text-xs">
                              <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                              <span className="text-gray-500" title={isConnected ? 'WebSocket connected - instant updates' : 'Auto-refreshing every 45 seconds'}>
                                {isConnected ? 'Live updates' : 'Auto-refresh'}
                              </span>
                            </div>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "staff"] });
                            }}
                            data-testid="button-refresh-staff"
                          >
                            <i className="fas fa-sync-alt mr-1"></i>
                            Refresh
                          </Button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {staff.map((staffMember, index) => (
                            <Card key={staffMember.id || index} data-testid={`card-staff-${staffMember.id}`} className="border-green-200 bg-green-50">
                              <CardContent className="p-6">
                                <div className="flex items-center space-x-4">
                                  <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center">
                                    <i className="fas fa-user-tie text-green-600"></i>
                                  </div>
                                  <div className="flex-1">
                                    <h3 className="font-semibold text-gray-900" data-testid={`staff-name-${staffMember.id}`}>
                                      {staffMember.user ? `${staffMember.user.firstName} ${staffMember.user.lastName}` : 'Unknown User'}
                                    </h3>
                                    <p className="text-sm text-gray-600" data-testid={`staff-role-${staffMember.id}`}>
                                      {staffMember.role.replace('_', ' ').toUpperCase()} • {staffMember.permissions} access
                                    </p>
                                    {staffMember.user?.email && (
                                      <p className="text-xs text-gray-500" data-testid={`staff-email-${staffMember.id}`}>
                                        {staffMember.user.email}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex flex-col space-y-2">
                                    <AlertDialog>
                                      <AlertDialogTrigger asChild>
                                        <Button 
                                          size="sm" 
                                          variant="outline"
                                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                          data-testid={`button-remove-staff-${staffMember.id}`}
                                        >
                                          <i className="fas fa-user-minus mr-1"></i>
                                          Remove
                                        </Button>
                                      </AlertDialogTrigger>
                                      <AlertDialogContent>
                                        <AlertDialogHeader>
                                          <AlertDialogTitle>Remove Staff Member</AlertDialogTitle>
                                          <AlertDialogDescription>
                                            Are you sure you want to remove this staff member from the team? This action cannot be undone.
                                          </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                                          <AlertDialogAction 
                                            onClick={() => handleDeleteStaff(staffMember.id)}
                                            className="bg-red-600 hover:bg-red-700"
                                          >
                                            Remove Staff
                                          </AlertDialogAction>
                                        </AlertDialogFooter>
                                      </AlertDialogContent>
                                    </AlertDialog>
                                  </div>
                                </div>
                              </CardContent>
                            </Card>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Join Codes Section */}
            {selectedTeam && (
              <div className="mt-12">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold text-gray-900">
                    <i className="fas fa-key mr-2 text-baseball-green-600"></i>
                    Team Join Codes
                  </h2>
                  <Button
                    variant="outline"
                    onClick={() => setIsJoinCodesExpanded(!isJoinCodesExpanded)}
                    data-testid="button-toggle-join-codes"
                  >
                    <i className={`fas fa-chevron-${isJoinCodesExpanded ? 'up' : 'down'} mr-2`}></i>
                    {isJoinCodesExpanded ? 'Hide' : 'Show'} Join Codes
                  </Button>
                </div>

                {isJoinCodesExpanded && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {joinCodes?.map((code, index) => (
                      <Card key={code.id || index} className="border-blue-200 bg-blue-50" data-testid={`join-code-card-${index}`}>
                        <CardContent className="p-6">
                          <div className="flex items-center justify-between">
                            <div>
                              <h3 className="font-semibold text-gray-900 mb-2">
                                <i className="fas fa-user-plus mr-2 text-blue-600"></i>
                                {code.role.replace('_', ' ').toUpperCase()} Join Code
                              </h3>
                              <div className="bg-white p-3 rounded border font-mono text-lg text-center tracking-wider" data-testid={`join-code-${index}`}>
                                {code.code}
                              </div>
                              <p className="text-xs text-gray-500 mt-2">
                                Expires: {new Date(code.expiresAt).toLocaleDateString()}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                navigator.clipboard.writeText(code.code);
                                toast({
                                  title: "Copied!",
                                  description: "Join code copied to clipboard",
                                });
                              }}
                              data-testid={`button-copy-join-code-${index}`}
                            >
                              <i className="fas fa-copy mr-1"></i>
                              Copy
                            </Button>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}