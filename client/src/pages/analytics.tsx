import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import { useEffect } from "react";
import { useLocation } from "wouter";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import ComprehensiveHeatmaps from "@/components/analytics/comprehensive-heatmaps";
import PlayerAnalytics from "@/components/analytics/player-analytics";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useQuery } from "@tanstack/react-query";

export default function Analytics() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { selectedTeam } = useTeam();
  const [location] = useLocation();

  // Determine default tab based on URL
  const getDefaultTab = () => {
    console.log('Current location:', location);
    if (location.includes('/analytics/players')) {
      console.log('Setting tab to players');
      return 'players';
    }
    if (location.includes('/analytics/heatmaps')) {
      console.log('Setting tab to heatmaps');
      return 'heatmaps';
    }
    if (location.includes('/analytics/pitches')) {
      console.log('Setting tab to trends');
      return 'trends';
    }
    console.log('Defaulting to heatmaps');
    return 'heatmaps';
  };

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

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-chart-bar animate-pulse text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading analytics...</p>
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
              <i className="fas fa-chart-bar text-6xl text-gray-300 mb-4"></i>
              <h2 className="text-2xl font-bold text-gray-900 mb-2">No Team Selected</h2>
              <p className="text-gray-600 mb-6">Select a team to view analytics and performance data.</p>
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
            {/* Analytics Header */}
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-gray-900 mb-2" data-testid="text-analytics-title">
                Team Analytics
              </h1>
              <p className="text-gray-600">
                Comprehensive performance analysis and insights for {selectedTeam.name}
              </p>
            </div>

            {/* Main Analytics Interface */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <i className="fas fa-chart-line text-baseball-green-600"></i>
                  Analytics Dashboard
                </CardTitle>
              </CardHeader>
              <CardContent>
                <Tabs defaultValue={getDefaultTab()} className="w-full">
                  <TabsList className="grid w-full grid-cols-3">
                    <TabsTrigger value="heatmaps" data-testid="tab-heatmaps">Heat Maps</TabsTrigger>
                    <TabsTrigger value="trends" data-testid="tab-trends">Trends</TabsTrigger>
                    <TabsTrigger value="players" data-testid="tab-players">Players</TabsTrigger>
                  </TabsList>
                  
                  <TabsContent value="heatmaps" className="space-y-4">
                    <div className="mb-4 p-3 bg-red-100 rounded-lg">
                      <h3 className="text-lg font-medium text-red-800 flex items-center gap-2">
                        <i className="fas fa-fire"></i>
                        Strike Zone Heat Maps
                      </h3>
                      <p className="text-red-700 text-sm mt-1">
                        Visual representation of pitch locations and patterns across the strike zone
                      </p>
                    </div>
                    <ComprehensiveHeatmaps teamId={selectedTeam.id} />
                  </TabsContent>
                  
                  <TabsContent value="trends" className="space-y-4">
                    <div className="mb-4 p-3 bg-orange-100 rounded-lg">
                      <h3 className="text-lg font-medium text-orange-800 flex items-center gap-2">
                        <i className="fas fa-chart-line"></i>
                        Performance Trends & Statistics
                      </h3>
                      <p className="text-orange-700 text-sm mt-1">
                        Track team performance patterns and statistical trends over time
                      </p>
                    </div>
                    
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        <div className="bg-blue-50 rounded-lg p-4 text-center border-l-4 border-blue-500">
                          <div className="text-2xl font-bold text-blue-600">{stats.gamesPlayed}</div>
                          <div className="text-sm text-gray-600">Games Played</div>
                          <div className="text-xs text-gray-500 mt-1">Season Total</div>
                        </div>
                        <div className="bg-green-50 rounded-lg p-4 text-center border-l-4 border-green-500">
                          <div className="text-2xl font-bold text-green-600">{stats.totalPitches}</div>
                          <div className="text-sm text-gray-600">Total Pitches</div>
                          <div className="text-xs text-gray-500 mt-1">All Games</div>
                        </div>
                        <div className="bg-yellow-50 rounded-lg p-4 text-center border-l-4 border-yellow-500">
                          <div className="text-2xl font-bold text-yellow-600">{Math.round(stats.avgVelocity || 0)} mph</div>
                          <div className="text-sm text-gray-600">Avg Velocity</div>
                          <div className="text-xs text-gray-500 mt-1">Team Average</div>
                        </div>
                        <div className="bg-purple-50 rounded-lg p-4 text-center border-l-4 border-purple-500">
                          <div className="text-2xl font-bold text-purple-600">{Math.round(stats.strikePercentage || 0)}%</div>
                          <div className="text-sm text-gray-600">Strike Rate</div>
                          <div className="text-xs text-gray-500 mt-1">Overall %</div>
                        </div>
                      </div>
                      
                      <div className="bg-gradient-to-r from-orange-50 to-yellow-50 rounded-lg p-6">
                        <h4 className="text-lg font-medium text-gray-900 mb-4 flex items-center gap-2">
                          <i className="fas fa-trending-up text-orange-600"></i>
                          Performance Insights
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                          <div className="space-y-2">
                            <div className="flex justify-between">
                              <span className="text-gray-600">Games This Week:</span>
                              <span className="font-medium">{Math.min(stats.gamesPlayed, 3)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Avg Pitches/Game:</span>
                              <span className="font-medium">{stats.gamesPlayed > 0 ? Math.round(stats.totalPitches / stats.gamesPlayed) : 0}</span>
                            </div>
                          </div>
                          <div className="space-y-2">
                            <div className="flex justify-between">
                              <span className="text-gray-600">Strike Zone Control:</span>
                              <span className="font-medium text-green-600">
                                {stats.strikePercentage > 60 ? 'Excellent' : stats.strikePercentage > 50 ? 'Good' : 'Improving'}
                              </span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Team Momentum:</span>
                              <span className="font-medium text-blue-600">Strong</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </TabsContent>
                  
                  <TabsContent value="players" className="space-y-4">
                    <div className="mb-4 p-3 bg-purple-100 rounded-lg">
                      <h3 className="text-lg font-medium text-purple-800 flex items-center gap-2">
                        <i className="fas fa-users"></i>
                        Individual Player Performance Analysis
                      </h3>
                      <p className="text-purple-700 text-sm mt-1">
                        Detailed statistics and analytics for individual team players
                      </p>
                    </div>
                    <PlayerAnalytics teamId={selectedTeam.id} />
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>
          </div>
        </main>
      </div>
    </div>
  );
}