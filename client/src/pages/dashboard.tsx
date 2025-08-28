import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import LiveGameTracker from "@/components/game/live-game-tracker";
import StrikeZoneHeatmap from "@/components/analytics/strike-zone-heatmap";
import LiveGameInsights from "@/components/game/live-game-insights";
import BaseDisplay from "@/components/game/base-display";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Game } from "@shared/schema";

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { selectedTeam } = useTeam();
  // Remove complex batter index state - let components calculate directly from database
  const [sharedPitcherState, setSharedPitcherState] = useState<string>("");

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
  const { data: gamePitches, refetch: refetchPitches } = useQuery<any[]>({
    queryKey: ["/api/games", liveGames?.[0]?.id, "pitches"],
    enabled: !!liveGames?.[0]?.id,
    retry: false,
    refetchInterval: 2000, // Refetch every 2 seconds to get latest data
    queryFn: async () => {
      // Add cache-busting parameter to force fresh data
      const response = await fetch(`/api/games/${liveGames?.[0]?.id}/pitches?t=${Date.now()}`, {
        headers: {
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
        },
      });
      if (!response.ok) {
        throw new Error('Network response was not ok');
      }
      return response.json();
    },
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

  // No more complex batter index management - components handle this directly

  // Get current matchup information and batter stats
  const getCurrentMatchupAndStats = () => {
    const currentGame = liveGames?.[0];
    if (!currentGame) return { batter: "", pitcher: "", batterStats: { atBats: 0, pitches: 0, strikes: 0, balls: 0 } };

    const lineup = (currentGame as any)?.lineup;
    if (!lineup) return { batter: "", pitcher: "", batterStats: { atBats: 0, pitches: 0, strikes: 0, balls: 0 } };

    const isTeamBatting = currentGame.homeTeam ? currentGame.halfInning === "bottom" : currentGame.halfInning === "top";
    
    // Get actual current batter - check all pitches from current inning/half for the latest batter
    let currentBatter = "Unknown";
    
    if (gamePitches && gamePitches.length > 0) {
      // Look for ANY pitch from the current inning/half-inning to get the current batter
      const currentInningPitches = gamePitches.filter((pitch: any) => 
        pitch.atBat?.inning === currentGame.inning &&
        pitch.atBat?.halfInning === currentGame.halfInning
      );
      
      if (currentInningPitches.length > 0) {
        // Look for any ongoing (incomplete) at-bats first, then fall back to most recent
        const ongoingAtBats = currentInningPitches.filter((pitch: any) => 
          !pitch.atBat?.result || pitch.atBat?.result === ""
        );
        
        if (ongoingAtBats.length > 0) {
          // Use batter from most recent ongoing at-bat (current batter)
          const currentAtBat = ongoingAtBats[ongoingAtBats.length - 1];
          currentBatter = currentAtBat.atBat?.batterName || "Unknown";
          console.log("Dashboard: Found ongoing at-bat, current batter:", currentBatter);
        } else {
          // Fallback to most recent pitch if no ongoing at-bats
          const mostRecentPitch = currentInningPitches[currentInningPitches.length - 1];
          currentBatter = mostRecentPitch.atBat?.batterName || "Unknown";
          console.log("Dashboard: No ongoing at-bats, using most recent:", currentBatter);
        }
      } else {
        console.log("Dashboard: No pitches in current inning, using fallback");
        // Fallback to lineup logic
        if (isTeamBatting && lineup?.team?.battingOrder && lineup.team.battingOrder.length > 0) {
          const batterIdOrName = lineup.team.battingOrder[0];
          const player = players?.find(p => p.id === batterIdOrName);
          currentBatter = player?.playerName || batterIdOrName || "Unknown";
        } else if (!isTeamBatting && lineup?.opponent?.battingOrder && lineup.opponent.battingOrder.length > 0) {
          currentBatter = lineup.opponent.battingOrder[0] || "Unknown";
        }
      }
    } else {
      console.log("Dashboard: No gamePitches data available, using fallback");
      // Fallback when no pitch data
      if (isTeamBatting && lineup?.team?.battingOrder && lineup.team.battingOrder.length > 0) {
        const batterIdOrName = lineup.team.battingOrder[0];
        const player = players?.find(p => p.id === batterIdOrName);
        currentBatter = player?.playerName || batterIdOrName || "Unknown";
      } else if (!isTeamBatting && lineup?.opponent?.battingOrder && lineup.opponent.battingOrder.length > 0) {
        currentBatter = lineup.opponent.battingOrder[0] || "Unknown";
      }
    }

    // Get current pitcher - use shared pitcher state for opponent pitcher
    let currentPitcher = "Unknown";
    if (isTeamBatting) {
      // Team is batting, opponent is pitching - use shared state if available
      currentPitcher = sharedPitcherState || lineup?.opponent?.startingPitcher || "Opponent Pitcher";
    } else if (!isTeamBatting && lineup?.team?.startingPitcher) {
      // Opponent is batting, team is pitching - use team pitcher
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
              <h1 className="text-3xl font-bold text-gray-900 mb-2" data-testid="text-dashboard-title">
                {selectedTeam ? `${selectedTeam.name} Dugout (${selectedTeam.id.slice(0, 8)})` : 'Team Dugout'}
              </h1>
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
                  <div className="text-center flex-1">
                    <div className="text-sm font-semibold text-green-100">
                      {batter} vs {pitcher}
                    </div>
                    <div className="text-xs text-green-200 mt-1">
                      AB: {batterStats.atBats} | P: {batterStats.pitches} | S: {batterStats.strikes} | B: {batterStats.balls}
                    </div>
                    
                    {/* Base Display */}
                    <div className="mt-3">
                      <BaseDisplay
                        firstBase={liveGames[0]?.firstBase}
                        secondBase={liveGames[0]?.secondBase}
                        thirdBase={liveGames[0]?.thirdBase}
                      />
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-bold font-mono">
                      {liveGames[0]?.teamScore || 0}-{liveGames[0]?.opponentScore || 0}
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
                externalPitcherState={sharedPitcherState}
                onPitcherStateChange={setSharedPitcherState}
              />
              
              <Card>
                <CardHeader>
                  <CardTitle>Pitcher Zone Analytics</CardTitle>
                </CardHeader>
                <CardContent>
                  {liveGames?.[0] ? (
                    <StrikeZoneHeatmap 
                      teamId={selectedTeam?.id || ""} 
                      gameId={liveGames[0].id}
                      sharedPitcherState={sharedPitcherState}
                      onChangePitcher={() => {
                        const newPitcher = prompt("Enter new opponent pitcher name:");
                        if (newPitcher?.trim()) {
                          setSharedPitcherState(newPitcher.trim());
                        }
                      }}
                    />
                  ) : (
                    <div className="text-center py-12">
                      <i className="fas fa-chart-bar text-4xl text-gray-300 mb-4"></i>
                      <h3 className="text-lg font-medium text-gray-900 mb-2">No Active Game</h3>
                      <p className="text-gray-600">Start a game to see live analytics and strike zone data</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Live Game Insights Section */}
            {liveGames?.[0] && (
              <Card className="mb-8">
                <CardHeader>
                  <CardTitle>
                    <i className="fas fa-brain mr-2 text-blue-600"></i>
                    Live Game Insights & Trends
                  </CardTitle>
                  <p className="text-sm text-gray-600 mt-1">Real-time patterns and strategic insights from the current game</p>
                </CardHeader>
                <CardContent>
                  <LiveGameInsights gameId={liveGames[0].id} />
                </CardContent>
              </Card>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
