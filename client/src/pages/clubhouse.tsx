import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import type { Team, TeamPlayer, TeamStaff } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import { useWebSocket } from "@/hooks/useWebSocket";
import { useOnboarding } from "@/hooks/useOnboarding";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

// US States and Territories
const US_STATES_AND_TERRITORIES = [
  { value: "AL", label: "Alabama" },
  { value: "AK", label: "Alaska" },
  { value: "AZ", label: "Arizona" },
  { value: "AR", label: "Arkansas" },
  { value: "CA", label: "California" },
  { value: "CO", label: "Colorado" },
  { value: "CT", label: "Connecticut" },
  { value: "DE", label: "Delaware" },
  { value: "FL", label: "Florida" },
  { value: "GA", label: "Georgia" },
  { value: "HI", label: "Hawaii" },
  { value: "ID", label: "Idaho" },
  { value: "IL", label: "Illinois" },
  { value: "IN", label: "Indiana" },
  { value: "IA", label: "Iowa" },
  { value: "KS", label: "Kansas" },
  { value: "KY", label: "Kentucky" },
  { value: "LA", label: "Louisiana" },
  { value: "ME", label: "Maine" },
  { value: "MD", label: "Maryland" },
  { value: "MA", label: "Massachusetts" },
  { value: "MI", label: "Michigan" },
  { value: "MN", label: "Minnesota" },
  { value: "MS", label: "Mississippi" },
  { value: "MO", label: "Missouri" },
  { value: "MT", label: "Montana" },
  { value: "NE", label: "Nebraska" },
  { value: "NV", label: "Nevada" },
  { value: "NH", label: "New Hampshire" },
  { value: "NJ", label: "New Jersey" },
  { value: "NM", label: "New Mexico" },
  { value: "NY", label: "New York" },
  { value: "NC", label: "North Carolina" },
  { value: "ND", label: "North Dakota" },
  { value: "OH", label: "Ohio" },
  { value: "OK", label: "Oklahoma" },
  { value: "OR", label: "Oregon" },
  { value: "PA", label: "Pennsylvania" },
  { value: "RI", label: "Rhode Island" },
  { value: "SC", label: "South Carolina" },
  { value: "SD", label: "South Dakota" },
  { value: "TN", label: "Tennessee" },
  { value: "TX", label: "Texas" },
  { value: "UT", label: "Utah" },
  { value: "VT", label: "Vermont" },
  { value: "VA", label: "Virginia" },
  { value: "WA", label: "Washington" },
  { value: "WV", label: "West Virginia" },
  { value: "WI", label: "Wisconsin" },
  { value: "WY", label: "Wyoming" },
  // US Territories
  { value: "AS", label: "American Samoa" },
  { value: "DC", label: "District of Columbia" },
  { value: "GU", label: "Guam" },
  { value: "MP", label: "Northern Mariana Islands" },
  { value: "PR", label: "Puerto Rico" },
  { value: "VI", label: "U.S. Virgin Islands" }
];

const editTeamSchema = z.object({
  name: z.string().min(1, "Team name is required"),
  description: z.string().optional(),
});

const addPlayerSchema = z.object({
  playerName: z.string().min(1, "Player name is required"),
  position: z.string().optional(),
  jerseyNumber: z.number().min(1).max(99).optional(),
});

const addStaffSchema = z.object({
  email: z.string().email("Valid email is required"),
  role: z.enum(["coach", "assistant_coach", "manager", "staff"]).default("staff"),
  permissions: z.enum(["read", "write", "admin"]).default("read"),
});

const addTeamSchema = z.object({
  name: z.string().min(1, "Team name is required"),
  description: z.string().optional(),
  state: z.string().min(1, "State is required"),
  sport: z.enum(["baseball", "softball"], {
    required_error: "Please select baseball or softball",
  }),
});

type EditTeamFormData = z.infer<typeof editTeamSchema>;
type AddPlayerFormData = z.infer<typeof addPlayerSchema>;
type AddStaffFormData = z.infer<typeof addStaffSchema>;
type AddTeamFormData = z.infer<typeof addTeamSchema>;

export default function Clubhouse() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { teams, selectedTeam, setSelectedTeam } = useTeam();
  const { triggerPageStep } = useOnboarding();
  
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
  const [isAddStaffDialogOpen, setIsAddStaffDialogOpen] = useState(false);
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

  // Get staff invitations for selected team
  const { data: staffInvitations } = useQuery<any[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "staff", "invitations"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Get live games for current players section
  const { data: liveGames } = useQuery<any[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "games", "live"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Get current game details if there's a live game
  const currentGame = liveGames?.[0];
  const { data: gameDetails } = useQuery({
    queryKey: ["/api/games", currentGame?.id],
    enabled: !!currentGame?.id,
    retry: false,
  });

  // Get team statistics
  const { data: teamStats } = useQuery<{
    gamesPlayed: number;
    totalPitches: number;
    avgVelocity: number;
    strikePercentage: number;
  }>({
    queryKey: ["/api/teams", selectedTeam?.id, "stats"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Get team join codes for selected team
  const { data: joinCodes } = useQuery<any[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "join-codes"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  const addStaffForm = useForm<AddStaffFormData>({
    resolver: zodResolver(addStaffSchema),
    defaultValues: {
      email: "",
      role: "staff",
      permissions: "read",
    },
  });

  const editStaffForm = useForm<AddStaffFormData>({
    resolver: zodResolver(addStaffSchema),
    defaultValues: {
      email: "",
      role: "staff",
      permissions: "read",
    },
  });

  const addTeamForm = useForm<AddTeamFormData>({
    resolver: zodResolver(addTeamSchema),
    defaultValues: {
      name: "",
      description: "",
      state: "",
      sport: undefined,
    },
  });

  const updateTeamMutation = useMutation({
    mutationFn: async (data: { id: string; updates: EditTeamFormData }) => {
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
      // If the deleted team was selected, clear the selection
      if (selectedTeam && selectedTeam.id === editingTeam?.id) {
        setSelectedTeam(null);
      }
    },
    onError: (error: any) => {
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
      console.error("Team deletion error:", error);
      toast({
        title: "Error",
        description: error?.message || "Failed to delete team",
        variant: "destructive",
      });
    },
  });

  const addTeamMutation = useMutation({
    mutationFn: async (data: AddTeamFormData) => {
      const response = await apiRequest("POST", "/api/teams", data);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams"] });
      toast({
        title: "Success",
        description: "Team created successfully",
      });
      setIsAddTeamDialogOpen(false);
      addTeamForm.reset();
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

  // Join code mutations
  const createJoinCodeMutation = useMutation({
    mutationFn: async (teamId: string) => {
      return await apiRequest("POST", `/api/teams/${teamId}/join-codes`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "join-codes"] });
      toast({
        title: "Success",
        description: "Join code created successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error?.message || "Failed to create join code",
        variant: "destructive",
      });
    },
  });

  const toggleJoinCodeMutation = useMutation({
    mutationFn: async (data: { teamId: string; id: string; isActive: boolean }) => {
      return await apiRequest("PUT", `/api/teams/${data.teamId}/join-codes/${data.id}`, { isActive: data.isActive });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "join-codes"] });
      toast({
        title: "Success",
        description: "Join code updated successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error?.message || "Failed to update join code",
        variant: "destructive",
      });
    },
  });

  const deleteJoinCodeMutation = useMutation({
    mutationFn: async (data: { teamId: string; id: string }) => {
      return await apiRequest("DELETE", `/api/teams/${data.teamId}/join-codes/${data.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "join-codes"] });
      toast({
        title: "Success",
        description: "Join code deleted successfully",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error?.message || "Failed to delete join code",
        variant: "destructive",
      });
    },
  });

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

  const handleAddTeam = (data: AddTeamFormData) => {
    addTeamMutation.mutate(data);
  };

  // Player management mutations
  const addPlayerMutation = useMutation({
    mutationFn: async (data: AddPlayerFormData) => {
      const playerData = {
        teamId: selectedTeam?.id,
        playerName: data.playerName,
        position: data.position,
        jerseyNumber: data.jerseyNumber,
      };
      await apiRequest("POST", `/api/teams/${selectedTeam?.id}/players`, playerData);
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
    mutationFn: async (data: { id: string; updates: AddPlayerFormData }) => {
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

  // Staff management mutations
  const addStaffMutation = useMutation({
    mutationFn: async (data: AddStaffFormData) => {
      const response = await apiRequest("POST", `/api/teams/${selectedTeam?.id}/staff`, data);
      return response;
    },
    onSuccess: (response: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "staff"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "staff", "invitations"] });
      
      if (response.invitation) {
        // Invitation was sent
        toast({
          title: "Invitation Sent",
          description: `Invitation sent to ${response.invitation.email}. They'll be added to your team when they sign up.`,
        });
      } else {
        // Existing user was added directly
        toast({
          title: "Success",
          description: "Staff member added successfully",
        });
      }
      setIsAddStaffDialogOpen(false);
      addStaffForm.reset();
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
        description: "Failed to add staff member",
        variant: "destructive",
      });
    },
  });

  const updateStaffMutation = useMutation({
    mutationFn: async (data: { id: string; updates: Partial<AddStaffFormData> }) => {
      await apiRequest("PUT", `/api/staff/${data.id}`, data.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "staff"] });
      toast({
        title: "Success",
        description: "Staff member updated successfully",
      });
      setIsEditStaffDialogOpen(false);
      setEditingStaff(null);
      editStaffForm.reset();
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
        description: "Failed to update staff member",
        variant: "destructive",
      });
    },
  });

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

  const handleAddStaff = (data: AddStaffFormData) => {
    addStaffMutation.mutate(data);
  };

  const handleEditStaff = (staffMember: TeamStaff) => {
    setEditingStaff(staffMember);
    editStaffForm.reset({
      email: staffMember.userId, // We'll need to get the actual email from user data
      role: staffMember.role as any,
      permissions: staffMember.permissions as any,
    });
    setIsEditStaffDialogOpen(true);
  };

  const handleUpdateStaff = (data: AddStaffFormData) => {
    if (editingStaff) {
      updateStaffMutation.mutate({ 
        id: editingStaff.id, 
        updates: { role: data.role, permissions: data.permissions }
      });
    }
  };

  const handleDeleteStaff = (staffId: string) => {
    deleteStaffMutation.mutate(staffId);
  };

  const cancelInvitationMutation = useMutation({
    mutationFn: async (invitationId: string) => {
      await apiRequest("DELETE", `/api/staff/invitations/${invitationId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "staff", "invitations"] });
      toast({
        title: "Success",
        description: "Invitation cancelled successfully",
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
        description: "Failed to cancel invitation",
        variant: "destructive",
      });
    },
  });

  const handleCancelInvitation = (invitationId: string) => {
    cancelInvitationMutation.mutate(invitationId);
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

  // Removed automatic onboarding trigger - users can manually start Help Tour
  // useEffect(() => {
  //   if (isAuthenticated && selectedTeam) {
  //     triggerPageStep('clubhouse');
  //   }
  // }, [isAuthenticated, selectedTeam, triggerPageStep]);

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
                <p className="text-gray-600">Manage your teams and roster</p>
              </div>
            </div>

            {/* Team Statistics Section */}
            {selectedTeam && teamStats && (
              <div className="mb-8">
                <h2 className="text-2xl font-bold text-gray-900 mb-6">
                  <i className="fas fa-chart-line mr-2 text-baseball-green-600"></i>
                  Team Performance
                </h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Games This Season</p>
                          <p className="text-3xl font-bold text-gray-900 font-mono" data-testid="text-games-played">{teamStats.gamesPlayed}</p>
                        </div>
                        <div className="w-12 h-12 bg-baseball-green-100 rounded-lg flex items-center justify-center">
                          <i className="fas fa-gamepad text-baseball-green-600 text-xl"></i>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Avg Velocity</p>
                          <p className="text-3xl font-bold text-gray-900 font-mono" data-testid="text-avg-velocity">
                            {teamStats.avgVelocity ? Number(teamStats.avgVelocity).toFixed(1) : '0.0'}
                          </p>
                        </div>
                        <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                          <i className="fas fa-bullseye text-blue-600 text-xl"></i>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Strike Percentage</p>
                          <p className="text-3xl font-bold text-gray-900 font-mono" data-testid="text-strike-percentage">
                            {Math.round(teamStats.strikePercentage)}%
                          </p>
                        </div>
                        <div className="w-12 h-12 bg-yellow-100 rounded-lg flex items-center justify-center">
                          <i className="fas fa-trophy text-yellow-600 text-xl"></i>
                        </div>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Pitches Logged</p>
                          <p className="text-3xl font-bold text-gray-900 font-mono" data-testid="text-pitches-logged">{teamStats.totalPitches}</p>
                        </div>
                        <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                          <i className="fas fa-database text-purple-600 text-xl"></i>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {/* Roster Section - Moved to top */}
            {selectedTeam && (
              <div className="mb-12">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold text-gray-900">
                    <i className="fas fa-users-cog mr-2 text-baseball-green-600"></i>
                    {selectedTeam.name} Roster
                  </h2>
                  <Dialog open={isAddPlayerDialogOpen} onOpenChange={setIsAddPlayerDialogOpen}>
                    <DialogTrigger asChild>
                      <Button className="bg-baseball-green-600 hover:bg-baseball-green-700" data-testid="button-add-player">
                        <i className="fas fa-plus mr-2"></i>
                        Add Player
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add New Player</DialogTitle>
                      </DialogHeader>
                      <Form {...addPlayerForm}>
                        <form onSubmit={addPlayerForm.handleSubmit(handleAddPlayer)} className="space-y-4">
                          <FormField
                            control={addPlayerForm.control}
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
                            control={addPlayerForm.control}
                            name="position"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Position</FormLabel>
                                <FormControl>
                                  <Input 
                                    placeholder="e.g., 1B, CF, RHP" 
                                    data-testid="input-position" 
                                    {...field} 
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={addPlayerForm.control}
                            name="jerseyNumber"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Jersey Number (Optional)</FormLabel>
                                <FormControl>
                                  <Input 
                                    type="text" 
                                    placeholder="12" 
                                    data-testid="input-jersey-number"
                                    {...field}
                                    onChange={(e) => {
                                      const value = e.target.value.replace(/[^0-9]/g, '');
                                      field.onChange(value ? parseInt(value) : undefined);
                                    }}
                                    value={field.value || ""}
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <div className="flex justify-end space-x-2">
                            <Button 
                              type="button" 
                              variant="outline" 
                              onClick={() => setIsAddPlayerDialogOpen(false)} 
                              data-testid="button-cancel"
                            >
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
                    <h3 className="text-xl font-bold text-gray-900 mb-2">No Players Found</h3>
                    <p className="text-gray-600 mb-6">Add your first player to build your team roster.</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Player Dropdown */}
                    <div className="bg-white rounded-lg border p-4">
                      <div className="flex items-center space-x-4 mb-4">
                        <div className="flex-1">
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Select Player
                          </label>
                          <Select
                            value={selectedPlayerId}
                            onValueChange={setSelectedPlayerId}
                          >
                            <SelectTrigger className="w-full" data-testid="select-player">
                              <SelectValue placeholder="Choose a player to view details..." />
                            </SelectTrigger>
                            <SelectContent>
                              {players.map((teamPlayer, index) => (
                                <SelectItem 
                                  key={teamPlayer.playerId || `player-${index}`} 
                                  value={teamPlayer.id}
                                  data-testid={`player-option-${teamPlayer.id}`}
                                >
                                  <div className="flex items-center space-x-2">
                                    {teamPlayer.jerseyNumber && (
                                      <span className="bg-baseball-green-100 text-baseball-green-700 px-2 py-1 rounded text-sm font-bold">
                                        #{teamPlayer.jerseyNumber}
                                      </span>
                                    )}
                                    <span>{teamPlayer.playerName || 'Unknown Player'}</span>
                                    {teamPlayer.position && (
                                      <span className="text-gray-500 text-sm">({teamPlayer.position})</span>
                                    )}
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="text-sm text-gray-500">
                          {players.length} {players.length === 1 ? 'player' : 'players'}
                        </div>
                      </div>
                      
                      {/* Selected Player Details */}
                      {selectedPlayer && (
                        <div className="border-t pt-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-4">
                              {selectedPlayer.jerseyNumber && (
                                <div className="w-12 h-12 bg-baseball-green-100 rounded-full flex items-center justify-center">
                                  <span className="text-lg font-bold text-baseball-green-700">
                                    {selectedPlayer.jerseyNumber}
                                  </span>
                                </div>
                              )}
                              <div>
                                <h3 className="font-semibold text-gray-900 text-lg" data-testid={`selected-player-name`}>
                                  {selectedPlayer.playerName || 'Unknown Player'}
                                </h3>
                                {selectedPlayer.position && (
                                  <p className="text-sm text-gray-600" data-testid={`selected-player-position`}>
                                    Position: {selectedPlayer.position}
                                  </p>
                                )}
                                <p className="text-xs text-gray-500" data-testid={`selected-player-joined`}>
                                  Joined {selectedPlayer.joinedAt ? new Date(selectedPlayer.joinedAt).toLocaleDateString() : 'Recently'}
                                </p>
                              </div>
                            </div>
                            <div className="flex space-x-2">
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => handleEditPlayer(selectedPlayer)}
                                data-testid={`button-edit-selected-player`}
                              >
                                <i className="fas fa-edit mr-1"></i>
                                Edit
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button 
                                    size="sm" 
                                    variant="outline"
                                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                    data-testid={`button-delete-selected-player`}
                                  >
                                    <i className="fas fa-trash mr-1"></i>
                                    Remove
                                  </Button>
                                </AlertDialogTrigger>
                                <AlertDialogContent>
                                  <AlertDialogHeader>
                                    <AlertDialogTitle>Remove Player</AlertDialogTitle>
                                    <AlertDialogDescription>
                                      Are you sure you want to remove {selectedPlayer.playerName} from the team? This action cannot be undone.
                                    </AlertDialogDescription>
                                  </AlertDialogHeader>
                                  <AlertDialogFooter>
                                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                                    <AlertDialogAction 
                                      onClick={() => handleDeletePlayer(selectedPlayer.id)}
                                      className="bg-red-600 hover:bg-red-700"
                                    >
                                      Remove Player
                                    </AlertDialogAction>
                                  </AlertDialogFooter>
                                </AlertDialogContent>
                              </AlertDialog>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Teams Section */}
            <div className="mb-12">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-2xl font-bold text-gray-900">
                  <i className="fas fa-users mr-2 text-baseball-green-600"></i>
                  Teams
                </h2>
                <Dialog open={isAddTeamDialogOpen} onOpenChange={setIsAddTeamDialogOpen}>
                  <DialogTrigger asChild>
                    <Button className="bg-baseball-green-600 hover:bg-baseball-green-700" data-testid="button-add-team">
                      <i className="fas fa-plus mr-2"></i>
                      Add Team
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
                                <Input 
                                  type="text" 
                                  placeholder="Eagles" 
                                  data-testid="input-team-name"
                                  {...field} 
                                />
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
                                <Input 
                                  placeholder="A great team with amazing players" 
                                  data-testid="input-team-description"
                                  {...field} 
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={addTeamForm.control}
                          name="state"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>State *</FormLabel>
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                  <SelectTrigger 
                                    data-testid="select-team-state"
                                    className="h-11"
                                  >
                                    <SelectValue placeholder="Select state where team is located" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {US_STATES_AND_TERRITORIES.map((state) => (
                                    <SelectItem key={state.value} value={state.value}>
                                      {state.label}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={addTeamForm.control}
                          name="sport"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Sport *</FormLabel>
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
                                <FormControl>
                                  <SelectTrigger 
                                    data-testid="select-team-sport"
                                    className="h-11"
                                  >
                                    <SelectValue placeholder="Select baseball or softball" />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  <SelectItem value="baseball">Baseball</SelectItem>
                                  <SelectItem value="softball">Softball</SelectItem>
                                </SelectContent>
                              </Select>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <div className="flex justify-end space-x-2">
                          <Button 
                            type="button" 
                            variant="outline" 
                            onClick={() => setIsAddTeamDialogOpen(false)} 
                            data-testid="button-add-team-cancel"
                          >
                            Cancel
                          </Button>
                          <Button 
                            type="submit" 
                            disabled={addTeamMutation.isPending}
                            className="bg-baseball-green-600 hover:bg-baseball-green-700"
                            data-testid="button-add-team-submit"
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
                <div className="text-center py-12">
                  <i className="fas fa-users text-6xl text-gray-300 mb-4"></i>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">No Teams Found</h3>
                  <p className="text-gray-600 mb-6">Create your first team to get started.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {teams.map((team) => (
                    <Card 
                      key={team.id} 
                      data-testid={`card-team-${team.id}`}
                      className={`cursor-pointer transition-all ${
                        selectedTeam?.id === team.id 
                          ? 'ring-2 ring-baseball-green-500 bg-baseball-green-50' 
                          : 'hover:shadow-md'
                      }`}
                      onClick={() => setSelectedTeam(team)}
                    >
                      <CardHeader>
                        <CardTitle className="flex items-center justify-between">
                          <span data-testid={`team-name-${team.id}`}>{team.name} ({team.id.slice(0, 8)})</span>
                          {selectedTeam?.id === team.id && (
                            <span className="text-xs bg-baseball-green-100 text-baseball-green-700 px-2 py-1 rounded-full">
                              Active
                            </span>
                          )}
                        </CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div className="space-y-2">
                          {team.description && (
                            <p className="text-sm text-gray-600" data-testid={`team-description-${team.id}`}>
                              <i className="fas fa-info-circle mr-2"></i>
                              {team.description}
                            </p>
                          )}
                          <p className="text-xs text-gray-500" data-testid={`team-created-${team.id}`}>
                            Created {team.createdAt ? new Date(team.createdAt).toLocaleDateString() : 'Recently'}
                          </p>
                        </div>
                        
                        <div className="flex space-x-2 pt-4">
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => handleEditTeam(team)}
                            className="flex-1"
                            data-testid={`button-edit-team-${team.id}`}
                          >
                            <i className="fas fa-edit mr-1"></i>
                            Edit
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button 
                                size="sm" 
                                variant="outline"
                                className="flex-1 text-red-600 hover:text-red-700 hover:bg-red-50"
                                data-testid={`button-delete-team-${team.id}`}
                              >
                                <i className="fas fa-trash mr-1"></i>
                                Delete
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
                  <Dialog open={isAddStaffDialogOpen} onOpenChange={setIsAddStaffDialogOpen}>
                    <DialogTrigger asChild>
                      <Button className="bg-baseball-green-600 hover:bg-baseball-green-700" data-testid="button-add-staff">
                        <i className="fas fa-plus mr-2"></i>
                        Add Staff
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add New Staff Member</DialogTitle>
                      </DialogHeader>
                      <Form {...addStaffForm}>
                        <form onSubmit={addStaffForm.handleSubmit(handleAddStaff)} className="space-y-4">
                          <FormField
                            control={addStaffForm.control}
                            name="email"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Staff Email</FormLabel>
                                <FormControl>
                                  <Input 
                                    type="email" 
                                    placeholder="coach@example.com" 
                                    data-testid="input-staff-email"
                                    {...field} 
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={addStaffForm.control}
                            name="role"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Role</FormLabel>
                                <FormControl>
                                  <select 
                                    className="w-full p-2 border border-gray-300 rounded-md"
                                    data-testid="select-staff-role"
                                    {...field} 
                                  >
                                    <option value="staff">Staff</option>
                                    <option value="assistant_coach">Assistant Coach</option>
                                    <option value="manager">Manager</option>
                                    <option value="coach">Coach</option>
                                  </select>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={addStaffForm.control}
                            name="permissions"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Permissions</FormLabel>
                                <FormControl>
                                  <select 
                                    className="w-full p-2 border border-gray-300 rounded-md"
                                    data-testid="select-staff-permissions"
                                    {...field} 
                                  >
                                    <option value="read">Read Only</option>
                                    <option value="write">Read & Write</option>
                                    <option value="admin">Admin</option>
                                  </select>
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          <div className="flex justify-end space-x-2">
                            <Button 
                              type="button" 
                              variant="outline" 
                              onClick={() => setIsAddStaffDialogOpen(false)} 
                              data-testid="button-cancel-staff"
                            >
                              Cancel
                            </Button>
                            <Button 
                              type="submit" 
                              disabled={addStaffMutation.isPending}
                              className="bg-baseball-green-600 hover:bg-baseball-green-700"
                              data-testid="button-add-staff-submit"
                            >
                              {addStaffMutation.isPending ? "Adding..." : "Add Staff"}
                            </Button>
                          </div>
                        </form>
                      </Form>
                    </DialogContent>
                  </Dialog>
                </div>

                {staffLoading ? (
                  <div className="text-center py-12">
                    <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
                    <p className="text-gray-600">Loading staff...</p>
                  </div>
                ) : (!staff || staff.length === 0) && (!staffInvitations || staffInvitations.length === 0) ? (
                  <div className="text-center py-12">
                    <i className="fas fa-user-tie text-6xl text-gray-300 mb-4"></i>
                    <h3 className="text-xl font-bold text-gray-900 mb-2">No Staff Members Found</h3>
                    <p className="text-gray-600 mb-6">Add staff members to collaborate on team management.</p>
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
                              queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "staff", "invitations"] });
                            }}
                            data-testid="button-refresh-staff"
                          >
                            <i className="fas fa-sync-alt mr-1"></i>
                            Refresh
                          </Button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {staff.map((staffMember, index) => (
                            <Card key={staffMember.id || `staff-${index}`} data-testid={`card-staff-${staffMember.id || index}`}>
                              <CardContent className="p-6">
                          <div className="flex items-center space-x-4">
                            <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center">
                              <i className="fas fa-user-tie text-blue-600"></i>
                            </div>
                            <div className="flex-1">
                              <h3 className="font-semibold text-gray-900" data-testid={`staff-name-${staffMember.id || index}`}>
                                {(staffMember as any).userFirstName && (staffMember as any).userLastName 
                                  ? `${(staffMember as any).userFirstName} ${(staffMember as any).userLastName}`
                                  : (staffMember as any).userEmail || 'Staff Member'
                                }
                              </h3>
                              <p className="text-sm text-gray-600" data-testid={`staff-role-${staffMember.id || index}`}>
                                {staffMember.role.replace('_', ' ').toUpperCase()} • {staffMember.permissions} access
                              </p>
                              <p className="text-xs text-gray-500" data-testid={`staff-email-${staffMember.id || index}`}>
                                {(staffMember as any).userEmail || 'No email'}
                              </p>
                            </div>
                            <div className="flex flex-col space-y-2">
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => handleEditStaff(staffMember)}
                                data-testid={`button-edit-staff-${staffMember.id}`}
                              >
                                <i className="fas fa-edit mr-1"></i>
                                Edit
                              </Button>
                              <AlertDialog>
                                <AlertDialogTrigger asChild>
                                  <Button 
                                    size="sm" 
                                    variant="outline"
                                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                    data-testid={`button-delete-staff-${staffMember.id}`}
                                  >
                                    <i className="fas fa-trash mr-1"></i>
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

                    {/* Pending Invitations */}
                    {staffInvitations && staffInvitations.length > 0 && (
                      <div>
                        <div className="flex items-center justify-between mb-4">
                          <div className="flex items-center space-x-3">
                            <h3 className="text-lg font-semibold text-gray-900">
                              <i className="fas fa-envelope mr-2 text-yellow-600"></i>
                              Pending Invitations ({staffInvitations.length})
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
                              queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "staff", "invitations"] });
                            }}
                            data-testid="button-refresh-invitations"
                          >
                            <i className="fas fa-sync-alt mr-1"></i>
                            Refresh
                          </Button>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                          {staffInvitations.map((invitation, index) => (
                            <Card key={invitation.id || `invitation-${index}`} data-testid={`card-invitation-${invitation.id || index}`} className="border-yellow-200 bg-yellow-50">
                              <CardContent className="p-6">
                                <div className="flex items-center space-x-4">
                                  <div className="w-12 h-12 bg-yellow-100 rounded-full flex items-center justify-center">
                                    <i className="fas fa-envelope text-yellow-600"></i>
                                  </div>
                                  <div className="flex-1">
                                    <h3 className="font-semibold text-gray-900" data-testid={`invitation-email-${invitation.id || index}`}>
                                      {invitation.email}
                                    </h3>
                                    <p className="text-sm text-gray-600" data-testid={`invitation-role-${invitation.id || index}`}>
                                      {invitation.role.replace('_', ' ').toUpperCase()} • {invitation.permissions} access
                                    </p>
                                    <p className="text-xs text-yellow-600" data-testid={`invitation-status-${invitation.id || index}`}>
                                      Pending - Expires {invitation.expiresAt ? new Date(invitation.expiresAt).toLocaleDateString() : 'Soon'}
                                    </p>
                                  </div>
                                  <div className="flex flex-col space-y-2">
                                    <AlertDialog>
                                      <AlertDialogTrigger asChild>
                                        <Button 
                                          size="sm" 
                                          variant="outline"
                                          className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                          data-testid={`button-cancel-invitation-${invitation.id}`}
                                        >
                                          <i className="fas fa-times mr-1"></i>
                                          Cancel
                                        </Button>
                                      </AlertDialogTrigger>
                                      <AlertDialogContent>
                                        <AlertDialogHeader>
                                          <AlertDialogTitle>Cancel Invitation</AlertDialogTitle>
                                          <AlertDialogDescription>
                                            Are you sure you want to cancel the invitation for {invitation.email}? They will no longer be able to join your team with this invitation.
                                          </AlertDialogDescription>
                                        </AlertDialogHeader>
                                        <AlertDialogFooter>
                                          <AlertDialogCancel>Keep Invitation</AlertDialogCancel>
                                          <AlertDialogAction 
                                            onClick={() => handleCancelInvitation(invitation.id)}
                                            className="bg-red-600 hover:bg-red-700"
                                          >
                                            Cancel Invitation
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

            {/* Team Join Codes Section */}
            {selectedTeam && (
              <div className="mt-12">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold text-gray-900">
                    <i className="fas fa-key mr-2 text-baseball-green-600"></i>
                    Team Join Codes
                  </h2>
                  <Button 
                    onClick={() => createJoinCodeMutation.mutate(selectedTeam.id)} 
                    disabled={createJoinCodeMutation.isPending}
                    className="bg-baseball-green-600 hover:bg-baseball-green-700" 
                    data-testid="button-create-join-code"
                  >
                    {createJoinCodeMutation.isPending ? (
                      <>
                        <i className="fas fa-spinner fa-spin mr-2"></i>
                        Creating...
                      </>
                    ) : (
                      <>
                        <i className="fas fa-plus mr-2"></i>
                        Create Join Code
                      </>
                    )}
                  </Button>
                </div>
                
                <div className="bg-blue-50 p-4 rounded-lg border border-blue-200 mb-6">
                  <div className="flex items-start gap-3">
                    <i className="fas fa-info-circle text-blue-500 mt-1"></i>
                    <div>
                      <h4 className="font-medium text-blue-900 mb-1">How Join Codes Work:</h4>
                      <ul className="text-sm text-blue-800 space-y-1">
                        <li>• Share join codes with new team members so they can join your team</li>
                        <li>• Users can enter the code on the "Join Team" page to automatically join</li>
                        <li>• You can activate/deactivate codes or delete them anytime</li>
                        <li>• Each code is unique and only works for your team</li>
                      </ul>
                    </div>
                  </div>
                </div>

                {joinCodes && joinCodes.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {joinCodes.map((joinCode) => (
                      <Card key={joinCode.id} data-testid={`card-join-code-${joinCode.id}`} className={`${joinCode.isActive ? 'border-green-200 bg-green-50' : 'border-gray-200 bg-gray-50'}`}>
                        <CardContent className="p-6">
                          <div className="flex items-center justify-between mb-4">
                            <div className="flex items-center gap-2">
                              <div className={`w-3 h-3 rounded-full ${joinCode.isActive ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                              <span className="text-sm font-medium text-gray-600">
                                {joinCode.isActive ? 'Active' : 'Inactive'}
                              </span>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => navigator.clipboard.writeText(joinCode.joinCode)}
                              className="text-gray-500 hover:text-gray-700"
                              data-testid={`button-copy-code-${joinCode.id}`}
                            >
                              <i className="fas fa-copy"></i>
                            </Button>
                          </div>
                          
                          <div className="text-center mb-4">
                            <div className="font-mono text-2xl font-bold text-gray-900 bg-white p-3 rounded border-2 border-dashed border-gray-300">
                              {joinCode.joinCode}
                            </div>
                            <p className="text-xs text-gray-500 mt-1">Click copy button to share</p>
                          </div>
                          
                          <div className="text-xs text-gray-500 mb-4">
                            Created {new Date(joinCode.createdAt).toLocaleDateString()}
                          </div>
                          
                          <div className="flex space-x-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => toggleJoinCodeMutation.mutate({
                                teamId: selectedTeam.id,
                                id: joinCode.id,
                                isActive: !joinCode.isActive
                              })}
                              disabled={toggleJoinCodeMutation.isPending}
                              className={`flex-1 ${joinCode.isActive ? 'text-orange-600 hover:bg-orange-50' : 'text-green-600 hover:bg-green-50'}`}
                              data-testid={`button-toggle-code-${joinCode.id}`}
                            >
                              {joinCode.isActive ? (
                                <>
                                  <i className="fas fa-pause mr-1"></i>
                                  Deactivate
                                </>
                              ) : (
                                <>
                                  <i className="fas fa-play mr-1"></i>
                                  Activate
                                </>
                              )}
                            </Button>
                            
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button 
                                  size="sm" 
                                  variant="outline"
                                  className="text-red-600 hover:text-red-700 hover:bg-red-50"
                                  data-testid={`button-delete-code-${joinCode.id}`}
                                >
                                  <i className="fas fa-trash"></i>
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Join Code</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to delete the join code "{joinCode.joinCode}"? This will permanently remove the code and no one will be able to use it to join your team.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Keep Code</AlertDialogCancel>
                                  <AlertDialogAction 
                                    onClick={() => deleteJoinCodeMutation.mutate({
                                      teamId: selectedTeam.id,
                                      id: joinCode.id
                                    })}
                                    className="bg-red-600 hover:bg-red-700"
                                  >
                                    Delete Code
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                ) : (
                  <Card>
                    <CardContent className="p-8 text-center text-gray-500">
                      <i className="fas fa-key text-4xl text-gray-300 mb-4"></i>
                      <p className="text-lg font-medium mb-2">No Join Codes Yet</p>
                      <p className="text-sm">Create a join code to allow new members to join your team easily.</p>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* Edit Team Dialog */}
            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Edit Team</DialogTitle>
                </DialogHeader>
                <Form {...editForm}>
                  <form onSubmit={editForm.handleSubmit(handleUpdateTeam)} className="space-y-4">
                    <FormField
                      control={editForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Team Name</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="Team name" 
                              data-testid="input-edit-team-name"
                              {...field} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="description"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Description (Optional)</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="e.g., High School Varsity Baseball Team" 
                              data-testid="input-edit-team-description"
                              {...field} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="flex justify-end space-x-2">
                      <Button 
                        type="button" 
                        variant="outline" 
                        onClick={() => setIsEditDialogOpen(false)} 
                        data-testid="button-edit-team-cancel"
                      >
                        Cancel
                      </Button>
                      <Button 
                        type="submit" 
                        disabled={updateTeamMutation.isPending}
                        className="bg-baseball-green-600 hover:bg-baseball-green-700"
                        data-testid="button-update-team-submit"
                      >
                        {updateTeamMutation.isPending ? "Updating..." : "Update Team"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>

            {/* Edit Player Dialog */}
            <Dialog open={isEditPlayerDialogOpen} onOpenChange={setIsEditPlayerDialogOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Edit Player</DialogTitle>
                </DialogHeader>
                <Form {...editPlayerForm}>
                  <form onSubmit={editPlayerForm.handleSubmit(handleUpdatePlayer)} className="space-y-4">
                    <FormField
                      control={editPlayerForm.control}
                      name="playerName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Player Name</FormLabel>
                          <FormControl>
                            <Input 
                              type="text" 
                              placeholder="John Smith" 
                              data-testid="input-edit-player-name"
                              {...field} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editPlayerForm.control}
                      name="position"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Position</FormLabel>
                          <FormControl>
                            <Input 
                              placeholder="e.g., 1B, CF, RHP" 
                              data-testid="input-edit-position"
                              {...field} 
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editPlayerForm.control}
                      name="jerseyNumber"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Jersey Number (Optional)</FormLabel>
                          <FormControl>
                            <Input 
                              type="text" 
                              placeholder="12" 
                              data-testid="input-edit-jersey-number"
                              {...field}
                              onChange={(e) => {
                                const value = e.target.value.replace(/[^0-9]/g, '');
                                field.onChange(value ? parseInt(value) : undefined);
                              }}
                              value={field.value || ""}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="flex justify-end space-x-2">
                      <Button 
                        type="button" 
                        variant="outline" 
                        onClick={() => setIsEditPlayerDialogOpen(false)} 
                        data-testid="button-edit-cancel"
                      >
                        Cancel
                      </Button>
                      <Button 
                        type="submit" 
                        disabled={updatePlayerMutation.isPending}
                        className="bg-baseball-green-600 hover:bg-baseball-green-700"
                        data-testid="button-update-player-submit"
                      >
                        {updatePlayerMutation.isPending ? "Updating..." : "Update Player"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>

            {/* Edit Staff Dialog */}
            <Dialog open={isEditStaffDialogOpen} onOpenChange={setIsEditStaffDialogOpen}>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Edit Staff Member</DialogTitle>
                </DialogHeader>
                <Form {...editStaffForm}>
                  <form onSubmit={editStaffForm.handleSubmit(handleUpdateStaff)} className="space-y-4">
                    <FormField
                      control={editStaffForm.control}
                      name="role"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Role</FormLabel>
                          <FormControl>
                            <select 
                              className="w-full p-2 border border-gray-300 rounded-md"
                              data-testid="select-edit-staff-role"
                              {...field} 
                            >
                              <option value="staff">Staff</option>
                              <option value="assistant_coach">Assistant Coach</option>
                              <option value="manager">Manager</option>
                              <option value="coach">Coach</option>
                            </select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editStaffForm.control}
                      name="permissions"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Permissions</FormLabel>
                          <FormControl>
                            <select 
                              className="w-full p-2 border border-gray-300 rounded-md"
                              data-testid="select-edit-staff-permissions"
                              {...field} 
                            >
                              <option value="read">Read Only</option>
                              <option value="write">Read & Write</option>
                              <option value="admin">Admin</option>
                            </select>
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <div className="flex justify-end space-x-2">
                      <Button 
                        type="button" 
                        variant="outline" 
                        onClick={() => setIsEditStaffDialogOpen(false)} 
                        data-testid="button-edit-staff-cancel"
                      >
                        Cancel
                      </Button>
                      <Button 
                        type="submit" 
                        disabled={updateStaffMutation.isPending}
                        className="bg-baseball-green-600 hover:bg-baseball-green-700"
                        data-testid="button-update-staff-submit"
                      >
                        {updateStaffMutation.isPending ? "Updating..." : "Update Staff"}
                      </Button>
                    </div>
                  </form>
                </Form>
              </DialogContent>
            </Dialog>
          </div>
        </main>
      </div>
    </div>
  );
}