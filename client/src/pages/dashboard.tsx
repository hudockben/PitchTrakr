import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import LiveGameTracker from "@/components/game/live-game-tracker";
import StrikeZoneHeatmap from "@/components/analytics/strike-zone-heatmap";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Game } from "@shared/schema";

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { selectedTeam } = useTeam();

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

  const { data: liveGames } = useQuery<Game[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "games", "live"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading dashboard...</p>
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
              <p className="text-gray-600 mb-6">Create your first team to get started with PitchTrak.</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const stats = teamStats || { gamesPlayed: 0, totalPitches: 0, avgVelocity: 0, strikePercentage: 0 };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6 max-w-7xl mx-auto">
            {/* Dashboard Header */}
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-900 mb-2" data-testid="text-dashboard-title">Team Dashboard</h1>
              <p className="text-gray-600">Track games, analyze performance, and develop your players</p>
            </div>


            {/* Game Score Banner - Above Both Grid Sections */}
            {liveGames?.[0] && (
              <div className="bg-gradient-to-r from-baseball-green-600 to-baseball-green-700 rounded-lg p-4 text-white mb-6">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="font-bold text-lg">
                      {liveGames[0]?.homeTeam ? "Home" : "Away"}
                    </h3>
                    <p className="text-green-100">
                      vs <span>{liveGames[0]?.opponent}</span>
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold font-mono">
                      {liveGames[0]?.finalScore || "0-0"}
                    </div>
                    <div className="text-green-100 text-sm">
                      {liveGames[0]?.halfInning === "top" ? "Top" : "Bottom"} {liveGames[0]?.inning}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Active Game Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
              <LiveGameTracker teamId={selectedTeam.id} />
              
              <Card>
                <CardHeader>
                  <CardTitle>Analytics Overview</CardTitle>
                </CardHeader>
                <CardContent>
                  <StrikeZoneHeatmap teamId={selectedTeam.id} />
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
