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
  const [teamBatterIndex, setTeamBatterIndex] = useState(0);
  const [opponentBatterIndex, setOpponentBatterIndex] = useState(0);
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

  // Helper function to determine current batter index based on actual at-bats in the game
  const getCurrentBatterIndex = () => {
    const currentGame = liveGames?.[0];
    if (!currentGame || !gamePitches) return 0;
    
    const isTeamBatting = currentGame.homeTeam ? currentGame.halfInning === "bottom" : currentGame.halfInning === "top";
    
    // Count completed at-bats for the currently batting team to determine lineup position
    const completedAtBats = gamePitches.filter((pitch: any) => {
      if (!pitch.atBat?.result) return false; // Only count completed at-bats
      
      // Determine if this at-bat was by the team or opponent based on batterId
      // Team players have batterId (references team players), opponents have batterName but no batterId
      const wasTeamAtBat = !!pitch.atBat.batterId; // Team players have IDs, opponents don't
      
      // Return at-bats that match the currently batting team
      return isTeamBatting ? wasTeamAtBat : !wasTeamAtBat;
    });
    
    // Group by unique at-bat ID to avoid double-counting pitches in same at-bat
    const uniqueAtBats = new Set(completedAtBats.map((pitch: any) => pitch.atBatId)).size;
    
    // Get current lineup to determine lineup length for modulo calculation
    const lineup = (currentGame as any)?.lineup;
    const currentLineup = isTeamBatting ? lineup?.team?.battingOrder : lineup?.opponent?.battingOrder;
    if (!currentLineup || currentLineup.length === 0) return 0;
    
    // Return the next batter position (completed at-bats determines who's next)
    return uniqueAtBats % currentLineup.length;
  };

  // Handle batter index changes based on which team is batting
  const handleBatterIndexChange = (newIndex: number) => {
    const currentGame = liveGames?.[0];
    if (!currentGame) return;
    
    const isTeamBatting = currentGame.homeTeam ? currentGame.halfInning === "bottom" : currentGame.halfInning === "top";
    if (isTeamBatting) {
      setTeamBatterIndex(newIndex);
    } else {
      setOpponentBatterIndex(newIndex);
    }
  };

  // Get current matchup information and batter stats
  const getCurrentMatchupAndStats = () => {
    const currentGame = liveGames?.[0];
    if (!currentGame) return { batter: "", pitcher: "", batterStats: { atBats: 0, pitches: 0, strikes: 0, balls: 0 } };

    const lineup = (currentGame as any)?.lineup;
    if (!lineup) return { batter: "", pitcher: "", batterStats: { atBats: 0, pitches: 0, strikes: 0, balls: 0 } };

    const isTeamBatting = currentGame.homeTeam ? currentGame.halfInning === "bottom" : currentGame.halfInning === "top";
    
    // Get current batter using separate team/opponent indices
    let currentBatter = "Unknown";
    if (isTeamBatting && lineup?.team?.battingOrder) {
      const batterIdOrName = lineup.team.battingOrder[teamBatterIndex] || lineup.team.battingOrder[0];
      const player = players?.find(p => p.id === batterIdOrName);
      currentBatter = player?.playerName || batterIdOrName || "Unknown";
    } else if (!isTeamBatting && lineup?.opponent?.battingOrder) {
      currentBatter = lineup.opponent.battingOrder[opponentBatterIndex] || lineup.opponent.battingOrder[0] || "Unknown";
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
                onBatterIndexChange={handleBatterIndexChange}
                currentBatterIndex={getCurrentBatterIndex()}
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
                      currentBatterIndex={getCurrentBatterIndex()}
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
