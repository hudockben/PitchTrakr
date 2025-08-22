import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import LiveGameTracker from "@/components/game/live-game-tracker";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Game } from "@shared/schema";

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { selectedTeam } = useTeam();
  const [currentBatterIndex, setCurrentBatterIndex] = useState(0);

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

  const { data: players } = useQuery<any[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "players"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Get pitches for current game to calculate batter stats - must be called unconditionally
  const { data: gamePitches } = useQuery<any[]>({
    queryKey: ["/api/games", liveGames?.[0]?.id, "pitches"],
    enabled: !!liveGames?.[0]?.id,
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

  // Get current matchup information and batter stats
  const getCurrentMatchupAndStats = () => {
    const currentGame = liveGames?.[0];
    if (!currentGame) return { batter: "", pitcher: "", batterStats: { atBats: 0, pitches: 0, strikes: 0, balls: 0 } };

    const lineup = (currentGame as any)?.lineup;
    if (!lineup) return { batter: "", pitcher: "", batterStats: { atBats: 0, pitches: 0, strikes: 0, balls: 0 } };

    const isTeamBatting = currentGame.homeTeam ? currentGame.halfInning === "bottom" : currentGame.halfInning === "top";
    
    // Get current batter using dynamic index
    let currentBatter = "Unknown";
    if (isTeamBatting && lineup?.team?.battingOrder) {
      const batterIdOrName = lineup.team.battingOrder[currentBatterIndex] || lineup.team.battingOrder[0];
      const player = players?.find(p => p.id === batterIdOrName);
      currentBatter = player?.playerName || batterIdOrName || "Unknown";
    } else if (!isTeamBatting && lineup?.opponent?.battingOrder) {
      currentBatter = lineup.opponent.battingOrder[currentBatterIndex] || lineup.opponent.battingOrder[0] || "Unknown";
    }

    // Get current pitcher  
    let currentPitcher = "Unknown";
    if (isTeamBatting && lineup?.opponent?.startingPitcher) {
      currentPitcher = lineup.opponent.startingPitcher;
    } else if (!isTeamBatting && lineup?.team?.startingPitcher) {
      const player = players?.find(p => p.id === lineup.team.startingPitcher);
      currentPitcher = player?.playerName || "Unknown";
    }

    // Calculate batter stats for this game
    const batterPitches = gamePitches?.filter(pitch => pitch.atBat?.batterName === currentBatter) || [];
    const strikes = batterPitches.filter(p => p.umpireCall === 'strike' || p.umpireCall === 'foul').length;
    const balls = batterPitches.filter(p => p.umpireCall === 'ball').length;
    
    // Calculate unique at-bats (simplified - could be more sophisticated)
    const uniqueAtBats = new Set(batterPitches.map(p => p.atBatId)).size;

    const batterStats = {
      atBats: uniqueAtBats,
      pitches: batterPitches.length,
      strikes: strikes,
      balls: balls
    };

    return { batter: currentBatter, pitcher: currentPitcher, batterStats };
  };

  const { batter, pitcher, batterStats } = getCurrentMatchupAndStats();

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
                  <div className="text-center">
                    <div className="text-sm font-semibold text-green-100">
                      {batter} vs {pitcher}
                    </div>
                    <div className="text-xs text-green-200 mt-1">
                      AB: {batterStats.atBats} | P: {batterStats.pitches} | S: {batterStats.strikes} | B: {batterStats.balls}
                    </div>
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
              <LiveGameTracker 
                teamId={selectedTeam.id} 
                onBatterIndexChange={setCurrentBatterIndex}
                currentBatterIndex={currentBatterIndex}
              />
              
              <Card>
                <CardHeader>
                  <CardTitle>Game Overview</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {/* Team Stats */}
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-blue-50 rounded-lg p-4 text-center">
                        <div className="text-2xl font-bold text-blue-600">{stats.gamesPlayed}</div>
                        <div className="text-sm text-gray-600">Games Played</div>
                      </div>
                      <div className="bg-green-50 rounded-lg p-4 text-center">
                        <div className="text-2xl font-bold text-green-600">{stats.totalPitches}</div>
                        <div className="text-sm text-gray-600">Total Pitches</div>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div className="bg-yellow-50 rounded-lg p-4 text-center">
                        <div className="text-2xl font-bold text-yellow-600">{Math.round(stats.avgVelocity || 0)} mph</div>
                        <div className="text-sm text-gray-600">Avg Velocity</div>
                      </div>
                      <div className="bg-purple-50 rounded-lg p-4 text-center">
                        <div className="text-2xl font-bold text-purple-600">{Math.round(stats.strikePercentage || 0)}%</div>
                        <div className="text-sm text-gray-600">Strike Rate</div>
                      </div>
                    </div>

                    {/* Current Game Info */}
                    {liveGames?.[0] && (
                      <div className="bg-gray-50 rounded-lg p-4">
                        <h4 className="font-medium text-gray-900 mb-3">Current Game</h4>
                        <div className="space-y-2 text-sm">
                          <div className="flex justify-between">
                            <span className="text-gray-600">Opponent:</span>
                            <span className="font-medium">{liveGames[0].opponent}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Inning:</span>
                            <span className="font-medium">
                              {liveGames[0].halfInning === "top" ? "Top" : "Bottom"} {liveGames[0].inning}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-gray-600">Score:</span>
                            <span className="font-medium">{liveGames[0].finalScore || "0-0"}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
