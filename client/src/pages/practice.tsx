import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useTeam } from "@/contexts/TeamContext";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";

export default function Practice() {
  const { selectedTeam } = useTeam();
  const { toast } = useToast();
  const [location, setLocation] = useLocation();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingSession, setEditingSession] = useState<any>(null);
  const [newSessionData, setNewSessionData] = useState({
    title: "",
    description: "",
    sessionDate: new Date().toISOString().slice(0, 16), // YYYY-MM-DDTHH:MM format
  });

  // Fetch practice sessions
  const { data: practiceSessions, isLoading } = useQuery<any[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Fetch active practice sessions
  const { data: activePracticeSessions } = useQuery<any[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions", "active"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Create practice session mutation
  const createPracticeSessionMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/practice-sessions", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions", "active"] });
      setIsCreateDialogOpen(false);
      setNewSessionData({
        title: "",
        description: "",
        sessionDate: new Date().toISOString().slice(0, 16),
      });
      toast({
        title: "Practice Session Created",
        description: "New practice session has been started successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create practice session",
        variant: "destructive",
      });
    },
  });

  // Edit practice session mutation
  const editPracticeSessionMutation = useMutation({
    mutationFn: async (data: { id: string; updates: any }) => {
      return apiRequest("PATCH", `/api/practice-sessions/${data.id}`, data.updates);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions", "active"] });
      setIsEditDialogOpen(false);
      setEditingSession(null);
      toast({
        title: "Practice Session Updated",
        description: "Practice session has been updated successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update practice session",
        variant: "destructive",
      });
    },
  });

  // End practice session mutation
  const endPracticeSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      return apiRequest("PATCH", `/api/practice-sessions/${sessionId}`, {
        status: "completed",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions", "active"] });
      toast({
        title: "Practice Session Ended",
        description: "Practice session has been completed successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to end practice session",
        variant: "destructive",
      });
    },
  });

  // Delete practice session mutation
  const deletePracticeSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      return apiRequest("DELETE", `/api/practice-sessions/${sessionId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions", "active"] });
      toast({
        title: "Practice Session Deleted",
        description: "Practice session has been deleted successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete practice session",
        variant: "destructive",
      });
    },
  });

  const handleCreateSession = () => {
    if (!selectedTeam?.id) return;

    createPracticeSessionMutation.mutate({
      teamId: selectedTeam.id,
      title: newSessionData.title,
      description: newSessionData.description,
      sessionDate: new Date(newSessionData.sessionDate).toISOString(),
    });
  };

  const handleEditSession = (session: any) => {
    setEditingSession({
      id: session.id,
      title: session.title,
      description: session.description || "",
      sessionDate: new Date(session.sessionDate).toISOString().slice(0, 16),
    });
    setIsEditDialogOpen(true);
  };

  const handleSaveEdit = () => {
    if (!editingSession?.title.trim()) return;

    editPracticeSessionMutation.mutate({
      id: editingSession.id,
      updates: {
        title: editingSession.title,
        description: editingSession.description,
        sessionDate: new Date(editingSession.sessionDate).toISOString(),
      }
    });
  };

  const handleEndSession = (sessionId: string) => {
    endPracticeSessionMutation.mutate(sessionId);
  };

  const handleDeleteSession = (sessionId: string) => {
    if (confirm("Are you sure you want to delete this practice session? This action cannot be undone.")) {
      deletePracticeSessionMutation.mutate(sessionId);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <div className="flex">
          <Sidebar />
          <main className="flex-1 p-6">
            <div className="flex items-center justify-center min-h-[400px]">
              <div className="text-center">
                <i className="fas fa-dumbbell animate-pulse text-4xl text-orange-600 mb-4"></i>
                <p className="text-gray-600">Loading practice sessions...</p>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6">
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-3xl font-bold text-gray-900">
                  <i className="fas fa-dumbbell text-orange-600 mr-3"></i>
                  Bullpen Mode
                </h1>
                <p className="text-gray-600 mt-2">
                  Track pitches and player development during practice sessions and bullpen work
                </p>
              </div>
              <Dialog open={isCreateDialogOpen} onOpenChange={setIsCreateDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-orange-600 hover:bg-orange-700">
                    <i className="fas fa-plus mr-2"></i>
                    New Practice Session
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Create Practice Session</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="title">Session Title</Label>
                      <Input
                        id="title"
                        placeholder="e.g., Bullpen Session, Batting Practice"
                        value={newSessionData.title}
                        onChange={(e) => setNewSessionData({ ...newSessionData, title: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="description">Description (Optional)</Label>
                      <Textarea
                        id="description"
                        placeholder="Practice focus, goals, notes..."
                        value={newSessionData.description}
                        onChange={(e) => setNewSessionData({ ...newSessionData, description: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="sessionDate">Date & Time</Label>
                      <Input
                        id="sessionDate"
                        type="datetime-local"
                        value={newSessionData.sessionDate}
                        onChange={(e) => setNewSessionData({ ...newSessionData, sessionDate: e.target.value })}
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setIsCreateDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button 
                        onClick={handleCreateSession}
                        disabled={!newSessionData.title || createPracticeSessionMutation.isPending}
                        className="bg-orange-600 hover:bg-orange-700"
                      >
                        {createPracticeSessionMutation.isPending ? "Creating..." : "Start Session"}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              {/* Edit Dialog */}
              <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Edit Practice Session</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label htmlFor="edit-title">Session Title</Label>
                      <Input
                        id="edit-title"
                        placeholder="e.g., Bullpen Session, Batting Practice"
                        value={editingSession?.title || ""}
                        onChange={(e) => setEditingSession({ ...editingSession, title: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="edit-description">Description (Optional)</Label>
                      <Textarea
                        id="edit-description"
                        placeholder="Practice focus, goals, notes..."
                        value={editingSession?.description || ""}
                        onChange={(e) => setEditingSession({ ...editingSession, description: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="edit-sessionDate">Date & Time</Label>
                      <Input
                        id="edit-sessionDate"
                        type="datetime-local"
                        value={editingSession?.sessionDate || ""}
                        onChange={(e) => setEditingSession({ ...editingSession, sessionDate: e.target.value })}
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                        Cancel
                      </Button>
                      <Button 
                        onClick={handleSaveEdit}
                        disabled={!editingSession?.title || editPracticeSessionMutation.isPending}
                        className="bg-orange-600 hover:bg-orange-700"
                      >
                        {editPracticeSessionMutation.isPending ? "Saving..." : "Save Changes"}
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {/* Active Practice Sessions */}
            {activePracticeSessions && activePracticeSessions.length > 0 && (
              <div className="space-y-4">
                <h2 className="text-xl font-semibold text-gray-900">
                  <i className="fas fa-play text-green-600 mr-2"></i>
                  Active Sessions
                </h2>
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {activePracticeSessions.map((session) => (
                    <Card key={session.id} className="border-l-4 border-l-green-500">
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg">{session.title}</CardTitle>
                          <Badge variant="default" className="bg-green-100 text-green-800">
                            <i className="fas fa-circle text-green-500 mr-1 text-xs"></i>
                            Active
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {session.description && (
                          <p className="text-sm text-gray-600">{session.description}</p>
                        )}
                        <p className="text-sm text-gray-500">
                          <i className="fas fa-calendar mr-2"></i>
                          {format(new Date(session.sessionDate), "MMM d, yyyy 'at' h:mm a")}
                        </p>
                        <div className="flex gap-2">
                          <Button 
                            size="sm" 
                            className="flex-1" 
                            onClick={() => setLocation(`/practice/${session.id}/track`)}
                            data-testid={`button-track-pitches-${session.id}`}
                          >
                            <i className="fas fa-crosshairs mr-2"></i>
                            Track Pitches
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => handleEditSession(session)}
                            data-testid={`button-edit-session-${session.id}`}
                          >
                            <i className="fas fa-edit mr-2"></i>
                            Edit
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => handleEndSession(session.id)}
                            disabled={endPracticeSessionMutation.isPending}
                            data-testid={`button-end-session-${session.id}`}
                          >
                            <i className="fas fa-stop mr-2"></i>
                            End
                          </Button>
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => handleDeleteSession(session.id)}
                            disabled={deletePracticeSessionMutation.isPending}
                            data-testid={`button-delete-session-${session.id}`}
                            className="text-red-600 hover:text-red-700 hover:bg-red-50"
                          >
                            <i className="fas fa-trash mr-2"></i>
                            Delete
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Practice Session History */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-semibold text-gray-900">
                  <i className="fas fa-history text-gray-600 mr-2"></i>
                  Session History
                </h2>
                {practiceSessions && practiceSessions.filter(s => s.status === "completed").length > 0 && (
                  <div className="flex items-center gap-4 text-sm text-gray-600">
                    <div className="flex items-center gap-2">
                      <i className="fas fa-dumbbell"></i>
                      <span>{practiceSessions.filter(s => s.status === "completed").length} completed sessions</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <i className="fas fa-baseball-ball"></i>
                      <span>{practiceSessions.filter(s => s.status === "completed").reduce((total, session) => total + (session.totalPitches || 0), 0)} total pitches</span>
                    </div>
                  </div>
                )}
              </div>
              
              {!practiceSessions || practiceSessions.length === 0 ? (
                <Card>
                  <CardContent className="text-center py-12">
                    <i className="fas fa-dumbbell text-4xl text-gray-300 mb-4"></i>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Practice Sessions Yet</h3>
                    <p className="text-gray-600 mb-4">
                      Start tracking your team's practice sessions to analyze development and progress.
                    </p>
                    <Button 
                      onClick={() => setIsCreateDialogOpen(true)}
                      className="bg-orange-600 hover:bg-orange-700"
                      data-testid="button-create-first-session"
                    >
                      <i className="fas fa-plus mr-2"></i>
                      Create Your First Practice Session
                    </Button>
                  </CardContent>
                </Card>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {practiceSessions
                    .filter(session => session.status === "completed")
                    .map((session) => (
                    <Card key={session.id} className="hover:shadow-md transition-shadow">
                      <CardHeader className="pb-3">
                        <div className="flex items-center justify-between">
                          <CardTitle className="text-lg">{session.title}</CardTitle>
                          <Badge variant="secondary" className="bg-gray-100 text-gray-700">
                            Completed
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {session.description && (
                          <p className="text-sm text-gray-600">{session.description}</p>
                        )}
                        <p className="text-sm text-gray-500">
                          <i className="fas fa-calendar mr-2"></i>
                          {format(new Date(session.sessionDate), "MMM d, yyyy 'at' h:mm a")}
                        </p>
                        <div className="space-y-2">
                          {/* Quick Session Stats */}
                          <div className="grid grid-cols-3 gap-2 text-xs">
                            <div className="text-center p-1 bg-blue-50 rounded">
                              <div className="font-semibold text-blue-600">{session.totalPitches || 0}</div>
                              <div className="text-blue-600">Pitches</div>
                            </div>
                            <div className="text-center p-1 bg-green-50 rounded">
                              <div className="font-semibold text-green-600">{session.strikePercentage || 0}%</div>
                              <div className="text-green-600">Strikes</div>
                            </div>
                            <div className="text-center p-1 bg-orange-50 rounded">
                              <div className="font-semibold text-orange-600">{session.duration || 0}m</div>
                              <div className="text-orange-600">Duration</div>
                            </div>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <Button size="sm" variant="outline" data-testid={`button-view-stats-${session.id}`}>
                              <i className="fas fa-chart-bar mr-2"></i>
                              Report
                            </Button>
                            <Button size="sm" variant="outline" data-testid={`button-view-details-${session.id}`}>
                              <i className="fas fa-eye mr-2"></i>
                              Details
                            </Button>
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => handleDeleteSession(session.id)}
                              disabled={deletePracticeSessionMutation.isPending}
                              data-testid={`button-delete-completed-session-${session.id}`}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50 col-span-2"
                            >
                              <i className="fas fa-trash mr-2"></i>
                              Delete Session
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}