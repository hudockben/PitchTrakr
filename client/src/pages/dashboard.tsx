import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Team } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import LiveGameTracker from "@/components/game/live-game-tracker";
import StrikeZoneHeatmap from "@/components/analytics/strike-zone-heatmap";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();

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

  const { data: teamStats } = useQuery<{
    gamesPlayed: number;
    totalPitches: number;
    avgVelocity: number;
    strikePercentage: number;
  }>({
    queryKey: ["/api/teams", teams?.[0]?.id, "stats"],
    enabled: !!teams?.[0]?.id,
    retry: false,
  });

  if (isLoading || teamsLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading dashboard...</p>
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
              <p className="text-gray-600 mb-6">Create your first team to get started with PitchTrak.</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const currentTeam = teams[0];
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

            {/* Quick Stats Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Games This Season</p>
                      <p className="text-3xl font-bold text-gray-900 font-mono" data-testid="text-games-played">{stats.gamesPlayed}</p>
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
                        {stats.avgVelocity ? Number(stats.avgVelocity).toFixed(1) : '0.0'}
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
                        {Math.round(stats.strikePercentage)}%
                      </p>
                    </div>
                    <div className="w-12 h-12 bg-warning-amber/20 rounded-lg flex items-center justify-center">
                      <i className="fas fa-trophy text-warning-amber text-xl"></i>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-gray-600">Pitches Logged</p>
                      <p className="text-3xl font-bold text-gray-900 font-mono" data-testid="text-total-pitches">{stats.totalPitches}</p>
                    </div>
                    <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                      <i className="fas fa-baseball-ball text-purple-600 text-xl"></i>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Active Game Section */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
              <LiveGameTracker teamId={currentTeam.id} />
              
              <Card>
                <CardHeader>
                  <CardTitle>Analytics Overview</CardTitle>
                </CardHeader>
                <CardContent>
                  <StrikeZoneHeatmap teamId={currentTeam.id} />
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
