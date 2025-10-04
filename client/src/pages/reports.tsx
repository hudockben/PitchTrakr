import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Game } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import { useOnboarding } from "@/hooks/useOnboarding";
import { isUnauthorizedError } from "@/lib/authUtils";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Helper functions for formatting outcomes
const formatOutcome = (result: string | null) => {
  if (!result) return 'In Progress';
  
  const outcomes: Record<string, string> = {
    'single': '1B',
    'double': '2B', 
    'triple': '3B',
    'homerun': 'HR',
    'walk': 'BB',
    'strikeout': 'K',
    'groundout': 'GO',
    'flyout': 'FO',
    'lineout': 'LO',
    'pop_out': 'PO',
    'fielders_choice': 'FC',
    'error': 'E',
    'hit_by_pitch': 'HBP',
    'sacrifice_fly': 'SF',
    'sacrifice_bunt': 'SH'
  };
  
  return outcomes[result] || result.charAt(0).toUpperCase() + result.slice(1).replace('_', ' ');
};

const getOutcomeColor = (result: string | null) => {
  if (!result) return 'text-yellow-600';
  
  const colors: Record<string, string> = {
    // Positive outcomes (hits)
    'single': 'text-green-600',
    'double': 'text-green-700', 
    'triple': 'text-green-800',
    'home_run': 'text-emerald-600',
    // Walks/HBP
    'walk': 'text-blue-600',
    'hit_by_pitch': 'text-blue-600',
    // Outs
    'strikeout': 'text-red-600',
    'groundout': 'text-gray-600',
    'flyout': 'text-gray-600',
    'lineout': 'text-gray-600',
    'pop_out': 'text-gray-600',
    'fielders_choice': 'text-gray-600',
    // Other
    'error': 'text-orange-600',
    'sacrifice_fly': 'text-purple-600',
    'sacrifice_bunt': 'text-purple-600'
  };
  
  return colors[result] || 'text-gray-600';
};

// Helper function to get recent outcomes for a specific batter-pitcher matchup
const getRecentOutcomes = (batter: string, pitcher: string, pitchSequences: any, viewMode: "team" | "opponent") => {
  if (!pitchSequences) return [];
  
  // Filter sequences based on view mode
  // "team" view = show team pitchers vs opponents (teamPitchers)
  // "opponent" view = show team batters vs opponent pitchers (teamHitters)
  const relevantSequences = viewMode === "team" 
    ? (pitchSequences.teamPitchers || [])
    : (pitchSequences.teamHitters || []);
  
  return relevantSequences
    .filter((seq: any) => seq.batter === batter && seq.pitcher === pitcher)
    .map((seq: any) => seq.result)
    .filter((result: any) => result && result !== null)
    .slice(-3); // Show last 3 outcomes
};

export default function Reports() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { selectedTeam } = useTeam();
  const { triggerPageStep } = useOnboarding();
  const [selectedGameId, setSelectedGameId] = useState<string>("");
  const [viewMode, setViewMode] = useState<"team" | "opponent">("team");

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

  // Removed automatic onboarding trigger - users can manually start Help Tour
  // useEffect(() => {
  //   if (isAuthenticated && selectedTeam) {
  //     triggerPageStep('reports');
  //   }
  // }, [isAuthenticated, selectedTeam, triggerPageStep]);

  const { data: games, isLoading: gamesLoading } = useQuery<Game[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "games"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  const { data: players } = useQuery<Array<{ id: string; playerId: string | null; playerName: string | null; position: string | null }>>({
    queryKey: ["/api/teams", selectedTeam?.id, "players"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Get pitch effectiveness analysis for the current game - using game-specific endpoint instead of team-wide
  const { data: pitchEffectiveness } = useQuery<any>({
    queryKey: [`/api/teams/${selectedTeam?.id}/pitch-effectiveness`],
    enabled: !!selectedTeam?.id && !selectedGameId, // Only for team-wide analysis
  });
  
  // Get game-specific pitch effectiveness when viewing individual game
  const { data: gameSpecificStats } = useQuery<any>({
    queryKey: [`/api/games/${selectedGameId}/stats`],
    enabled: !!selectedGameId,
  });

  const { data: gameStats, isLoading: statsLoading } = useQuery<{
    gamesPlayed: number;
    totalPitches: number;
    pitchTypeBreakdown: Record<string, number>;
    strikePercentage: number;
    firstPitchStrikePercentage: number;
    strikeZoneData?: Array<{ zone: string; count: number }>;
    hitterVsPitcherStats?: Array<{
      batter: string;
      pitcher: string;
      atBats: number;
      hits: number;
      strikeouts: number;
      walks: number;
      totalPitches: number;
      strikes: number;
      balls: number;
      fouls: number;
    }>;
    pitchSequences?: {
      teamHitters: Array<{
        atBatId: string;
        batter: string;
        pitcher: string;
        inning: number;
        halfInning: string;
        result: string;
        pitches: Array<{
          pitchNumber: number;
          pitchType: string;
          velocity: number | null;
          location: string;
          umpireCall: string;
          result: string | null;
        }>;
      }>;
      teamPitchers: Array<{
        atBatId: string;
        batter: string;
        pitcher: string;
        inning: number;
        halfInning: string;
        result: string;
        pitches: Array<{
          pitchNumber: number;
          pitchType: string;
          velocity: number | null;
          location: string;
          umpireCall: string;
          result: string | null;
        }>;
      }>;
      pitcherStats?: Array<{
        pitcherName: string;
        totalPitches: number;
        strikes: number;
        balls: number;
        firstPitchStrikes: number;
        totalFirstPitches: number;
        pitchTypes: Record<string, number>;
        zones: Record<string, number>;
        countStrategies: Record<string, Record<string, number>>;
      }>;
    };
  }>({
    queryKey: ["/api/games", selectedGameId, "stats"],
    enabled: !!selectedGameId,
    retry: false,
  });

  const completedGames = games?.filter(game => game.status === "completed") || [];

  // Helper function to get player name from ID
  const getPlayerName = (playerId: string) => {
    // First try to find in team players by playerId or id field
    const player = players?.find(p => p.playerId === playerId || p.id === playerId);
    if (player && player.playerName) {
      return player.playerName;
    }
    
    // If not found and looks like a UUID, it's likely an opponent player
    if (playerId && playerId.includes('-') && playerId.length > 20) {
      return "Opponent Player";
    }
    
    // Return the original value if it's already a readable name
    return playerId;
  };

  const downloadExcel = async () => {
    if (!selectedGameId || !gameStats) {
      toast({
        title: "Error",
        description: "Please select a game first",
        variant: "destructive",
      });
      return;
    }

    try {
      // Create CSV content
      const csvContent = generateGameReportCSV(gameStats, selectedGameId);
      
      // Create and download file
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `game-report-${selectedGameId}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: "Success",
        description: "Game report downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to download report",
        variant: "destructive",
      });
    }
  };

  const generateGameReportCSV = (stats: any, gameId: string) => {
    const selectedGame = completedGames.find(g => g.id === gameId);
    const csv = [
      // Header
      `Game Report - ${selectedGame?.opponent || 'Unknown'} vs ${selectedTeam?.name || 'Team'}${selectedTeam?.id ? ` (${selectedTeam.id.slice(0, 8)})` : ''}`,
      `Date: ${selectedGame ? new Date(selectedGame.gameDate).toLocaleDateString() : 'Unknown'}`,
      `Final Score: ${selectedGame?.finalScore || 'N/A'}`,
      '',
      'TEAM STATISTICS',
      `Total Pitches,${stats.totalPitches || 0}`,
      `Strike Percentage,${stats.strikePercentage ? Math.round(stats.strikePercentage) : 0}%`,
      `First Pitch Strike Percentage,${stats.firstPitchStrikePercentage ? Math.round(stats.firstPitchStrikePercentage) : 0}%`,
      '',
      'PITCH TYPE BREAKDOWN',
      ...(stats.pitchTypeBreakdown ? Object.entries(stats.pitchTypeBreakdown).map(([type, pct]) => 
        `${type.charAt(0).toUpperCase() + type.slice(1)},${pct}%`
      ) : ['No pitch data available']),
      '',

      'SWING & MISS BY PITCH TYPE',
      ...((stats as any).swingMissBreakdown ? Object.entries((stats as any).swingMissBreakdown).map(([type, pct]) => 
        `${type.charAt(0).toUpperCase() + type.slice(1)},${pct}%`
      ) : ['No swing & miss data available']),
      '',
      'STRIKE ZONE DATA',
      'Zone,Pitch Count',
      ...(stats.strikeZoneData ? stats.strikeZoneData.map((zone: any) => 
        `Zone ${zone.zone},${zone.count}`
      ) : ['No zone data available']),
      '',
      'HITTER VS PITCHER MATCHUPS',
      'Batter,Pitcher,At Bats,Hits,Strikeouts,Walks,Total Pitches,Strikes,Balls,Fouls,Batting Avg,Strike %',
      ...(stats.hitterVsPitcherStats ? stats.hitterVsPitcherStats.map((matchup: any) => {
        const battingAvg = matchup.atBats > 0 ? (matchup.hits / matchup.atBats).toFixed(3) : '.000';
        const strikePercentage = matchup.totalPitches > 0 ? Math.round((matchup.strikes / matchup.totalPitches) * 100) : 0;
        return `${getPlayerName(matchup.batter)},${getPlayerName(matchup.pitcher)},${matchup.atBats},${matchup.hits},${matchup.strikeouts},${matchup.walks},${matchup.totalPitches},${matchup.strikes},${matchup.balls},${matchup.fouls},${battingAvg},${strikePercentage}%`;
      }) : ['No matchup data available']),
      '',
      'TEAM HITTER PITCH SEQUENCES',
      'Batter,Pitcher,Inning,Result,Pitch Sequence',
      ...(stats.pitchSequences?.teamHitters ? stats.pitchSequences.teamHitters.map((atBat: any) => {
        const sequence = atBat.pitches.map((p: any) => `${p.pitchType}(${p.umpireCall})`).join(' → ');
        return `${getPlayerName(atBat.batter)},${getPlayerName(atBat.pitcher)},${atBat.inning},${atBat.result || 'Unknown'},${sequence}`;
      }) : ['No team hitter sequences available']),
      '',
      'TEAM PITCHER SEQUENCES (vs Opponents)',
      'Pitcher,Batter,Inning,Result,Pitch Sequence',
      ...(stats.pitchSequences?.teamPitchers ? stats.pitchSequences.teamPitchers.map((atBat: any) => {
        const sequence = atBat.pitches.map((p: any) => `${p.pitchType}(${p.umpireCall})`).join(' → ');
        return `${getPlayerName(atBat.pitcher)},${getPlayerName(atBat.batter)},${atBat.inning},${atBat.result || 'Unknown'},${sequence}`;
      }) : ['No team pitcher sequences available'])
    ];
    
    return csv.join('\n');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading reports...</p>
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
              <p className="text-gray-600 mb-6">Create your first team to view game reports.</p>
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
        <main className="flex-1 overflow-auto">
          <div className="p-6 max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-8">
              <div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2" data-testid="text-reports-title">Game Reports</h1>
                <p className="text-gray-600">Analyze completed games and export detailed statistics</p>
              </div>
            </div>

            <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Select Game for Analysis</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-4 items-end">
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Completed Games
                      </label>
                      <Select value={selectedGameId} onValueChange={setSelectedGameId}>
                        <SelectTrigger data-testid="select-game">
                          <SelectValue placeholder="Choose a completed game" />
                        </SelectTrigger>
                        <SelectContent>
                          {completedGames.length === 0 ? (
                            <SelectItem value="no-games" disabled>No completed games available</SelectItem>
                          ) : (
                            completedGames.map((game) => (
                              <SelectItem key={game.id} value={game.id}>
                                vs {game.opponent} - {new Date(game.gameDate).toLocaleDateString()} 
                                {game.finalScore && ` (${game.finalScore})`}
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                    {selectedGameId && (
                      <div className="flex-1">
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          View Perspective
                        </label>
                        <Select value={viewMode} onValueChange={(value: "team" | "opponent") => setViewMode(value)}>
                          <SelectTrigger data-testid="select-view-mode">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="team">Team Performance</SelectItem>
                            <SelectItem value="opponent">Opponent Performance</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <Button
                      onClick={downloadExcel}
                      disabled={!selectedGameId || statsLoading}
                      className="bg-baseball-green-600 hover:bg-baseball-green-700"
                      data-testid="button-download-report"
                    >
                      <i className="fas fa-download mr-2"></i>
                      Download CSV Report
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {selectedGameId && gameStats && (
                <>
                  {/* Game Insights Section - Moved to top */}
                  {gameStats.pitchSequences && (gameStats.pitchSequences.teamPitchers?.length > 0 || gameStats.pitchSequences.teamHitters?.length > 0) && (
                    <Card className="mb-6">
                      <CardHeader>
                        <CardTitle>
                          <i className="fas fa-brain mr-2 text-blue-600"></i>
                          Game Insights & Trends
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {(() => {
                          // Separate team and opponent data for distinct analysis
                          const teamPitcherSequences = gameStats.pitchSequences?.teamPitchers || [];
                          const teamHitterSequences = gameStats.pitchSequences?.teamHitters || [];

                          if (teamPitcherSequences.length === 0 && teamHitterSequences.length === 0) {
                            return (
                              <div className="text-center py-8 text-gray-500">
                                <i className="fas fa-chart-line text-3xl mb-2"></i>
                                <p>No pitch data available for insights analysis.</p>
                              </div>
                            );
                          }

                          // Function to analyze patterns for a given set of sequences
                          const analyzeSequences = (sequences: typeof teamPitcherSequences, label: string) => {
                            const firstPitchByInning: Record<number, Record<string, number>> = {};
                            const velocityByInning: Record<number, number[]> = {};
                            const pitchesPerAtBatByInning: Record<number, number[]> = {};
                            const countStrategies: Record<string, Record<string, number>> = { 
                              '0-0': {}, '0-1': {}, '0-2': {}, '1-0': {}, '1-1': {}, '1-2': {}, '2-0': {}, '2-1': {}, '2-2': {}, '3-0': {}, '3-1': {}, '3-2': {} 
                            };

                            sequences.forEach(atBat => {
                              const inning = atBat.inning;
                              
                              // First pitch analysis
                              if (atBat.pitches.length > 0) {
                                const firstPitch = atBat.pitches[0];
                                if (!firstPitchByInning[inning]) firstPitchByInning[inning] = {};
                                firstPitchByInning[inning][firstPitch.pitchType] = (firstPitchByInning[inning][firstPitch.pitchType] || 0) + 1;
                              }
                              
                              // Velocity analysis
                              if (!velocityByInning[inning]) velocityByInning[inning] = [];
                              atBat.pitches.forEach(pitch => {
                                if (pitch.velocity) velocityByInning[inning].push(pitch.velocity);
                              });
                              
                              // Pitches per at-bat
                              if (!pitchesPerAtBatByInning[inning]) pitchesPerAtBatByInning[inning] = [];
                              pitchesPerAtBatByInning[inning].push(atBat.pitches.length);
                              
                              // Count-specific analysis
                              let balls = 0, strikes = 0;
                              for (let idx = 0; idx < atBat.pitches.length; idx++) {
                                const pitch = atBat.pitches[idx];
                                const count = `${balls}-${strikes}`;
                                if (countStrategies[count] && idx < atBat.pitches.length - 1) {
                                  countStrategies[count][pitch.pitchType] = (countStrategies[count][pitch.pitchType] || 0) + 1;
                                }
                                
                                // Update count
                                if (pitch.umpireCall === 'ball') balls++;
                                else if (pitch.umpireCall === 'called_strike' || pitch.umpireCall === 'swinging_strike' || pitch.umpireCall === 'foul') strikes++;
                                else if (pitch.umpireCall === 'in_play') break;
                              }
                            });

                            // Calculate insights for this group
                            const insights = [];

                            // First-pitch tendency insight
                            const firstPitchTotals: Record<string, number> = {};
                            Object.values(firstPitchByInning).forEach(inningData => {
                              Object.entries(inningData).forEach(([pitchType, count]) => {
                                firstPitchTotals[pitchType] = (firstPitchTotals[pitchType] || 0) + count;
                              });
                            });

                            const mostCommonFirstPitch = Object.entries(firstPitchTotals)
                              .sort(([,a], [,b]) => (b as number) - (a as number))[0];

                            if (mostCommonFirstPitch) {
                              const percentage = Math.round((mostCommonFirstPitch[1] / Object.values(firstPitchTotals).reduce((a, b) => a + b, 0)) * 100);
                              insights.push({
                                type: 'first-pitch',
                                title: 'First-Pitch Tendency',
                                content: `${percentage}% of first pitches were ${mostCommonFirstPitch[0]}s`,
                                icon: 'fas fa-bullseye',
                                color: percentage >= 50 ? 'text-orange-600' : 'text-blue-600'
                              });
                            }

                            // Velocity trend insight
                            const velocityTrends = Object.entries(velocityByInning)
                              .filter(([, velocities]) => Array.isArray(velocities) && velocities.length > 0)
                              .map(([inning, velocities]) => ({
                                inning: parseInt(inning),
                                avgVelocity: (velocities as number[]).reduce((a, b) => a + b, 0) / (velocities as number[]).length
                              }))
                              .sort((a, b) => a.inning - b.inning);

                            if (velocityTrends.length >= 3) {
                              const firstThird = velocityTrends.slice(0, Math.ceil(velocityTrends.length / 3));
                              const lastThird = velocityTrends.slice(-Math.ceil(velocityTrends.length / 3));
                              
                              const firstAvg = firstThird.reduce((sum, data) => sum + data.avgVelocity, 0) / firstThird.length;
                              const lastAvg = lastThird.reduce((sum, data) => sum + data.avgVelocity, 0) / lastThird.length;
                              const velocityDiff = lastAvg - firstAvg;
                              
                              if (Math.abs(velocityDiff) >= 1) {
                                insights.push({
                                  type: 'velocity',
                                  title: 'Velocity Trend',
                                  content: `Average velocity ${velocityDiff > 0 ? 'increased' : 'decreased'} by ${Math.abs(velocityDiff).toFixed(1)} mph from early to late innings`,
                                  icon: velocityDiff > 0 ? 'fas fa-arrow-up' : 'fas fa-arrow-down',
                                  color: velocityDiff > 0 ? 'text-green-600' : 'text-red-600'
                                });
                              }
                            }

                            // Efficiency trend
                            const efficiencyTrends = Object.entries(pitchesPerAtBatByInning)
                              .map(([inning, pitchCounts]) => ({
                                inning: parseInt(inning),
                                avgPitches: (pitchCounts as number[]).reduce((a, b) => a + b, 0) / (pitchCounts as number[]).length
                              }))
                              .sort((a, b) => a.inning - b.inning);
                            
                            if (efficiencyTrends.length >= 3) {
                              const firstInnings = efficiencyTrends.slice(0, 3);
                              const laterInnings = efficiencyTrends.slice(3);
                            
                            if (laterInnings.length > 0) {
                              const firstAvg = firstInnings.reduce((sum, data) => sum + data.avgPitches, 0) / firstInnings.length;
                              const laterAvg = laterInnings.reduce((sum, data) => sum + data.avgPitches, 0) / laterInnings.length;
                              const efficiencyDiff = laterAvg - firstAvg;
                              
                              if (Math.abs(efficiencyDiff) >= 0.5) {
                                insights.push({
                                  type: 'efficiency',
                                  title: 'At-Bat Efficiency',
                                  content: `Pitches per at-bat ${efficiencyDiff > 0 ? 'increased' : 'decreased'} by ${Math.abs(efficiencyDiff).toFixed(1)} from early to later innings`,
                                  icon: 'fas fa-chart-line',
                                  color: efficiencyDiff > 0 ? 'text-red-600' : 'text-green-600'
                                });
                              }
                            }
                          }
                          
                            // Count strategy insight
                            const countInsights = Object.entries(countStrategies)
                              .filter(([, strategies]) => Object.keys(strategies as Record<string, number>).length > 0)
                              .map(([count, strategies]) => {
                                const strategiesObj = strategies as Record<string, number>;
                                const total = Object.values(strategiesObj).reduce((a, b) => a + b, 0);
                                const dominant = Object.entries(strategiesObj)
                                  .sort(([,a], [,b]) => b - a)[0];
                                return {
                                  count,
                                  dominantPitch: dominant[0],
                                  percentage: Math.round((dominant[1] / total) * 100),
                                  total
                                };
                              })
                              .filter(item => item.percentage >= 60 && item.total >= 3);
                            
                            if (countInsights.length > 0) {
                              const strongestPattern = countInsights.sort((a, b) => b.percentage - a.percentage)[0];
                              insights.push({
                                type: 'count-strategy',
                                title: 'Count Strategy',
                                content: `In ${strongestPattern.count} counts, ${strongestPattern.percentage}% of pitches were ${strongestPattern.dominantPitch}s`,
                                icon: 'fas fa-chess',
                                color: 'text-purple-600'
                              });
                            }

                            return insights;
                          };

                          // Analyze team pitching (vs opponent hitters)
                          const teamPitchingAnalysis = analyzeSequences(teamPitcherSequences, "Our Pitching");
                          
                          // Analyze team hitting (vs opponent pitchers)  
                          const teamHittingAnalysis = analyzeSequences(teamHitterSequences, "Opponent Pitching");

                          return (
                            <div className="space-y-6">
                              {/* Analysis Section - Now switches based on viewMode */}
                              <div className="grid grid-cols-1 gap-6">
                                {/* Team Performance View */}
                                {viewMode === "team" && teamPitcherSequences.length > 0 && (
                                  <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 border border-green-200">
                                    <div className="flex items-center mb-3">
                                      <i className="fas fa-baseball-ball text-green-600 mr-2"></i>
                                      <h4 className="font-semibold text-green-800">Our Team Pitching Performance</h4>
                                    </div>
                                    <div className="space-y-3">
                                      {teamPitchingAnalysis.map((insight, index) => (
                                        <div key={index} className="bg-white rounded-lg p-3 border border-green-100">
                                          <div className="flex items-start space-x-3">
                                            <div className={`${insight.color} text-lg flex-shrink-0`}>
                                              <i className={insight.icon}></i>
                                            </div>
                                            <div className="min-w-0">
                                              <h5 className="font-semibold text-gray-900 text-sm mb-1">
                                                {insight.title}
                                              </h5>
                                              <p className="text-sm text-gray-700">
                                                {insight.content}
                                              </p>
                                            </div>
                                          </div>
                                        </div>
                                      ))}
                                      {teamPitchingAnalysis.length === 0 && (
                                        <p className="text-sm text-green-700">No significant patterns detected in our pitching data.</p>
                                      )}
                                    </div>
                                  </div>
                                )}

                                {/* Opponent Performance View */}
                                {viewMode === "opponent" && teamHitterSequences.length > 0 && (
                                  <div className="bg-gradient-to-r from-red-50 to-rose-50 rounded-lg p-4 border border-red-200">
                                    <div className="flex items-center mb-3">
                                      <i className="fas fa-crosshairs text-red-600 mr-2"></i>
                                      <h4 className="font-semibold text-red-800">Opponent Pitching Performance</h4>
                                    </div>
                                    <div className="space-y-3">
                                      {teamHittingAnalysis.map((insight, index) => (
                                        <div key={index} className="bg-white rounded-lg p-3 border border-red-100">
                                          <div className="flex items-start space-x-3">
                                            <div className={`${insight.color} text-lg flex-shrink-0`}>
                                              <i className={insight.icon}></i>
                                            </div>
                                            <div className="min-w-0">
                                              <h5 className="font-semibold text-gray-900 text-sm mb-1">
                                                {insight.title}
                                              </h5>
                                              <p className="text-sm text-gray-700">
                                                {insight.content}
                                              </p>
                                            </div>
                                          </div>
                                        </div>
                                      ))}
                                      {teamHittingAnalysis.length === 0 && (
                                        <p className="text-sm text-red-700">No significant patterns detected in opponent pitching data.</p>
                                      )}
                                    </div>
                                  </div>
                                )}
                              </div>

                              {/* Game Overview */}
                              <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 border border-blue-200">
                                <h4 className="font-semibold text-blue-800 mb-3 flex items-center">
                                  <i className="fas fa-chart-bar mr-2"></i>
                                  Post-Game Analysis Summary
                                </h4>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                                  <div>
                                    <div className="text-lg font-bold text-blue-600">{teamPitcherSequences.length + teamHitterSequences.length}</div>
                                    <div className="text-xs text-gray-600">Total At-Bats</div>
                                  </div>
                                  <div>
                                    <div className="text-lg font-bold text-blue-600">
                                      {teamPitcherSequences.reduce((sum, ab) => sum + ab.pitches.length, 0) + teamHitterSequences.reduce((sum, ab) => sum + ab.pitches.length, 0)}
                                    </div>
                                    <div className="text-xs text-gray-600">Total Pitches</div>
                                  </div>
                                  <div>
                                    <div className="text-lg font-bold text-blue-600">{teamPitchingAnalysis.length}</div>
                                    <div className="text-xs text-gray-600">Our Insights</div>
                                  </div>
                                  <div>
                                    <div className="text-lg font-bold text-blue-600">{teamHittingAnalysis.length}</div>
                                    <div className="text-xs text-gray-600">Opponent Insights</div>
                                  </div>
                                </div>
                              </div>

                              {teamPitcherSequences.length === 0 && teamHitterSequences.length === 0 && (
                                <div className="text-center py-8 text-gray-500">
                                  <i className="fas fa-search text-3xl mb-2"></i>
                                  <p>Not enough data to generate insights. Need more detailed pitch sequence data!</p>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </CardContent>
                    </Card>
                  )}

                  {/* Individual Pitcher Statistics */}
                  {gameStats.pitchSequences?.pitcherStats && gameStats.pitchSequences.pitcherStats.length > 0 && (() => {
                    // Filter pitchers based on team roster
                    const filteredPitchers = gameStats.pitchSequences.pitcherStats.filter(pitcher => {
                      const isTeamPitcher = players?.some(p => 
                        p.playerName === pitcher.pitcherName || 
                        p.playerId === pitcher.pitcherName ||
                        p.id === pitcher.pitcherName
                      );
                      
                      // Show team pitchers in "team" view, opponents in "opponent" view
                      return viewMode === "team" ? isTeamPitcher : !isTeamPitcher;
                    });
                    
                    if (filteredPitchers.length === 0) return null;
                    
                    return (
                      <Card className="mb-6">
                        <CardHeader>
                          <CardTitle>
                            <i className="fas fa-user-baseball mr-2 text-green-600"></i>
                            {viewMode === "team" ? "Our Team" : "Opponent"} Pitcher Statistics
                          </CardTitle>
                          <p className="text-sm text-gray-600">
                            Detailed scouting data for {viewMode === "team" ? "our pitchers" : "opponent pitchers"}
                          </p>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-6">
                            {filteredPitchers.map((pitcher, index) => {
                            const strikePercentage = pitcher.totalPitches > 0 ? Math.round((pitcher.strikes / pitcher.totalPitches) * 100) : 0;
                            const firstPitchStrikePercentage = pitcher.totalFirstPitches > 0 ? Math.round((pitcher.firstPitchStrikes / pitcher.totalFirstPitches) * 100) : 0;
                            
                            // Calculate pitch mix percentages
                            const pitchMix = Object.entries(pitcher.pitchTypes).map(([type, count]) => ({
                              type,
                              count,
                              percentage: Math.round((count / pitcher.totalPitches) * 100)
                            })).sort((a, b) => b.count - a.count);
                            
                            // Calculate most used zones
                            const topZones = Object.entries(pitcher.zones)
                              .map(([zone, count]) => ({ zone, count }))
                              .sort((a, b) => b.count - a.count)
                              .slice(0, 3);
                            
                            // Calculate count insights
                            const countInsights = Object.entries(pitcher.countStrategies)
                              .filter(([count, pitches]) => Object.values(pitches).reduce((sum, c) => sum + c, 0) >= 3)
                              .map(([count, pitches]) => {
                                const totalPitches = Object.values(pitches).reduce((sum, c) => sum + c, 0);
                                const mostUsed = Object.entries(pitches)
                                  .sort(([,a], [,b]) => b - a)[0];
                                
                                if (mostUsed && mostUsed[1] >= 2) {
                                  const percentage = Math.round((mostUsed[1] / totalPitches) * 100);
                                  if (percentage >= 60) {
                                    return `${count}: ${percentage}% ${mostUsed[0]}`;
                                  }
                                }
                                return null;
                              })
                              .filter(Boolean)
                              .slice(0, 4);
                            
                            return (
                              <div key={index} className="border border-gray-200 rounded-lg p-4">
                                <div className="flex items-center justify-between mb-4">
                                  <h3 className="text-lg font-bold text-gray-900" data-testid={`pitcher-name-${index}`}>
                                    {pitcher.pitcherName}
                                  </h3>
                                  <div className="text-right">
                                    <div className="text-sm text-gray-600">Total Pitches</div>
                                    <div className="text-xl font-bold text-baseball-green-600">{pitcher.totalPitches}</div>
                                  </div>
                                </div>
                                
                                {/* Key Stats */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                                  <div className="text-center">
                                    <div className="text-lg font-bold text-blue-600" data-testid={`pitcher-strike-pct-${index}`}>
                                      {strikePercentage}%
                                    </div>
                                    <div className="text-xs text-gray-600">Strike %</div>
                                  </div>
                                  <div className="text-center">
                                    <div className="text-lg font-bold text-warning-amber" data-testid={`pitcher-first-pitch-${index}`}>
                                      {firstPitchStrikePercentage}%
                                    </div>
                                    <div className="text-xs text-gray-600">First Pitch %</div>
                                  </div>
                                  <div className="text-center">
                                    <div className="text-lg font-bold text-purple-600">
                                      {Object.keys(pitcher.zones).length}
                                    </div>
                                    <div className="text-xs text-gray-600">Zones Used</div>
                                  </div>
                                  <div className="text-center">
                                    <div className="text-lg font-bold text-green-600">
                                      {Object.keys(pitcher.pitchTypes).length}
                                    </div>
                                    <div className="text-xs text-gray-600">Pitch Types</div>
                                  </div>
                                </div>
                                
                                <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                                  {/* Pitch Mix */}
                                  <div>
                                    <h4 className="font-semibold text-gray-900 mb-2">Pitch Mix</h4>
                                    <div className="space-y-1">
                                      {pitchMix.map(pitch => (
                                        <div key={pitch.type} className="flex justify-between text-sm">
                                          <span className="text-gray-600">{pitch.type}:</span>
                                          <span className="font-medium">{pitch.percentage}%</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                  
                                  {/* Favorite Zones */}
                                  <div>
                                    <h4 className="font-semibold text-gray-900 mb-2">Top Zones</h4>
                                    <div className="space-y-1">
                                      {topZones.map(zone => (
                                        <div key={zone.zone} className="flex justify-between text-sm">
                                          <span className="text-gray-600">Zone {zone.zone}:</span>
                                          <span className="font-medium">{zone.count} pitches</span>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                  
                                  {/* Count Tendencies */}
                                  <div>
                                    <h4 className="font-semibold text-gray-900 mb-2">Count Patterns</h4>
                                    {countInsights.length > 0 ? (
                                      <div className="space-y-1">
                                        {countInsights.map((insight, i) => (
                                          <div key={i} className="text-xs text-blue-700 bg-blue-50 p-1 rounded" data-testid={`pitcher-count-insight-${index}-${i}`}>
                                            <i className="fas fa-lightbulb mr-1"></i>
                                            {insight}
                                          </div>
                                        ))}
                                      </div>
                                    ) : (
                                      <p className="text-xs text-gray-500">Not enough data</p>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                            })}
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })()}

                  <Card>
                    <CardHeader>
                      <CardTitle>Game Summary</CardTitle>
                    </CardHeader>
                    <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold font-mono text-baseball-green-600" data-testid="text-total-pitches-report">
                          {gameStats.totalPitches || 0}
                        </div>
                        <div className="text-xs text-gray-600">Total Pitches</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold font-mono text-blue-600" data-testid="text-strike-percentage-report">
                          {gameStats.strikePercentage ? Math.round(gameStats.strikePercentage) : 0}%
                        </div>
                        <div className="text-xs text-gray-600">Strike %</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold font-mono text-warning-amber" data-testid="text-first-pitch-strikes-report">
                          {gameStats.firstPitchStrikePercentage ? Math.round(gameStats.firstPitchStrikePercentage) : 0}%
                        </div>
                        <div className="text-xs text-gray-600">First Pitch Strike %</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold font-mono text-purple-600" data-testid="text-zone-coverage">
                          {gameStats.strikeZoneData ? gameStats.strikeZoneData.length : 0}
                        </div>
                        <div className="text-xs text-gray-600">Zones Used</div>
                      </div>
                    </div>

                    {gameStats.pitchTypeBreakdown && Object.keys(gameStats.pitchTypeBreakdown).length > 0 && (
                      <div className="mt-6">
                        <h4 className="font-semibold text-gray-900 mb-3">Pitch Mix & Effectiveness</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {Object.entries(gameStats.pitchTypeBreakdown)
                            .filter(([, percentage]) => (percentage as number) > 0)
                            .map(([pitchType, percentage]) => {
                              // Find effectiveness data for this pitch type
                              let effectiveness = null;
                              
                              // Use game-specific data if viewing individual game, otherwise use team-wide data
                              if (selectedGameId && gameSpecificStats?.pitchTypeEffectiveness) {
                                // Game-specific effectiveness data
                                effectiveness = gameSpecificStats.pitchTypeEffectiveness[pitchType];
                              } else if (pitchEffectiveness) {
                                // Team-wide effectiveness data - search through all players
                                Object.values(pitchEffectiveness).forEach((playerData: any) => {
                                  if (playerData.pitchTypes && playerData.pitchTypes[pitchType]) {
                                    effectiveness = playerData.pitchTypes[pitchType];
                                  }
                                });
                              }
                              
                              const strikeRate = (effectiveness as any)?.strikePercentage || 0;
                              const avgVelocity = (effectiveness as any)?.averageVelocity || 0;
                              const battingAvg = (effectiveness as any)?.battingAvgAgainst || 0;
                              
                              return (
                                <div key={pitchType} className="bg-white border rounded-lg p-3 shadow-sm">
                                  <div className="text-center">
                                    <div className="font-bold text-lg text-baseball-green-600">{percentage}%</div>
                                    <div className="text-sm font-medium text-gray-900 mb-2">
                                      {pitchType.charAt(0).toUpperCase() + pitchType.slice(1)}
                                    </div>
                                    
                                    {/* Effectiveness Metrics */}
                                    <div className="space-y-1 text-xs">
                                      <div className="flex justify-between">
                                        <span className="text-gray-600">Strike Rate:</span>
                                        <span className={`font-medium ${strikeRate >= 65 ? 'text-green-600' : strikeRate >= 55 ? 'text-yellow-600' : 'text-red-600'}`}>
                                          {strikeRate.toFixed(1)}%
                                        </span>
                                      </div>
                                      <div className="flex justify-between">
                                        <span className="text-gray-600">BAA:</span>
                                        <span className={`font-medium ${battingAvg <= 0.250 ? 'text-green-600' : battingAvg <= 0.300 ? 'text-yellow-600' : 'text-red-600'}`}>
                                          {battingAvg.toFixed(3)}
                                        </span>
                                      </div>
                                      {avgVelocity > 0 && (
                                        <div className="flex justify-between">
                                          <span className="text-gray-600">Avg Vel:</span>
                                          <span className="font-medium text-gray-700">
                                            {avgVelocity.toFixed(1)} mph
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}

                    {(gameStats as any).swingMissBreakdown && Object.keys((gameStats as any).swingMissBreakdown).length > 0 && (
                      <div className="mt-6">
                        <h4 className="font-semibold text-gray-900 mb-3">Swing & Miss by Pitch Type</h4>
                        <div className="text-xs text-gray-600 mb-3">Shows effectiveness for generating swinging strikes</div>
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                          {Object.entries((gameStats as any).swingMissBreakdown)
                            .sort(([,a], [,b]) => (b as number) - (a as number))
                            .map(([pitchType, percentage]) => (
                              <div key={pitchType} className="text-center bg-red-50 border border-red-200 rounded-lg p-3">
                                <div className="text-2xl font-bold font-mono text-red-600" data-testid={`swing-miss-${pitchType.toLowerCase()}-report`}>
                                  {percentage as number}%
                                </div>
                                <div className="text-xs text-gray-600">{pitchType.charAt(0).toUpperCase() + pitchType.slice(1)}</div>
                              </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {gameStats.strikeZoneData && gameStats.strikeZoneData.length > 0 && (
                      <div className="mt-6">
                        <h4 className="font-semibold text-gray-900 mb-3">Strike Zone Distribution</h4>
                        <div className="bg-gradient-to-br from-baseball-green-50 to-blue-50 rounded-lg p-4">
                          <div className="grid grid-cols-3 gap-1 w-32 mx-auto">
                            {Array.from({ length: 9 }, (_, i) => {
                              const zoneNumber = i + 1;
                              const zoneData = gameStats.strikeZoneData?.find((z) => z.zone === zoneNumber.toString());
                              const count = zoneData?.count || 0;
                              return (
                                <div
                                  key={zoneNumber}
                                  className="w-10 h-10 rounded border-2 border-gray-300 flex items-center justify-center text-xs font-bold bg-green-100 text-black"
                                  title={`Zone ${zoneNumber}: ${count} pitches`}
                                >
                                  {count}
                                </div>
                              );
                            })}
                          </div>
                          <p className="text-center text-xs text-gray-600 mt-2">
                            Pitches per zone for this game
                          </p>
                        </div>
                      </div>
                    )}

                    {gameStats.hitterVsPitcherStats && gameStats.hitterVsPitcherStats.length > 0 && (() => {
                      // Filter matchups based on view mode and available sequences
                      const relevantSequences = viewMode === "team" 
                        ? (gameStats.pitchSequences?.teamPitchers || [])
                        : (gameStats.pitchSequences?.teamHitters || []);
                      
                      // Get unique matchups from the relevant sequences
                      const relevantMatchupKeys = new Set(
                        relevantSequences.map(seq => `${seq.batter} vs ${seq.pitcher}`)
                      );
                      
                      // Filter the stats to only show relevant matchups
                      // Note: matchup.batter and matchup.pitcher are already names from the backend
                      const filteredStats = gameStats.hitterVsPitcherStats.filter(matchup => {
                        const matchupKey = `${matchup.batter} vs ${matchup.pitcher}`;
                        return relevantMatchupKeys.has(matchupKey);
                      });
                      
                      if (filteredStats.length === 0) return null;
                      
                      return (
                        <div className="mt-6">
                          <h4 className="font-semibold text-gray-900 mb-3">
                            {viewMode === "team" ? "Team Pitchers vs Opponent Batters" : "Team Batters vs Opponent Pitchers"}
                          </h4>
                          <div className="overflow-x-auto">
                            <table className="min-w-full bg-white border border-gray-200 rounded-lg">
                              <thead className="bg-gray-50">
                                <tr>
                                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Batter</th>
                                  <th className="px-3 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Pitcher</th>
                                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">AB</th>
                                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">H</th>
                                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">K</th>
                                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">BB</th>
                                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">AVG</th>
                                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Pitches</th>
                                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Strike %</th>
                                  <th className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Recent Outcomes</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-200">
                                {filteredStats.map((matchup, index) => {
                                  const battingAvg = matchup.atBats > 0 ? (matchup.hits / matchup.atBats).toFixed(3) : '.000';
                                  const strikePercentage = matchup.totalPitches > 0 ? Math.round((matchup.strikes / matchup.totalPitches) * 100) : 0;
                                  return (
                                    <tr key={index} className="hover:bg-gray-50">
                                      <td className="px-3 py-2 text-sm text-gray-900 font-medium">{getPlayerName(matchup.batter)}</td>
                                      <td className="px-3 py-2 text-sm text-gray-900">{getPlayerName(matchup.pitcher)}</td>
                                      <td className="px-3 py-2 text-sm text-gray-900 text-center font-mono">{matchup.atBats}</td>
                                      <td className="px-3 py-2 text-sm text-gray-900 text-center font-mono">{matchup.hits}</td>
                                      <td className="px-3 py-2 text-sm text-gray-900 text-center font-mono">{matchup.strikeouts}</td>
                                      <td className="px-3 py-2 text-sm text-gray-900 text-center font-mono">{matchup.walks}</td>
                                      <td className="px-3 py-2 text-sm text-center font-mono">
                                        <span className={`${parseFloat(battingAvg) >= 0.300 ? 'text-green-600 font-bold' : parseFloat(battingAvg) >= 0.250 ? 'text-blue-600' : 'text-gray-900'}`}>
                                          {battingAvg}
                                        </span>
                                      </td>
                                      <td className="px-3 py-2 text-sm text-gray-900 text-center font-mono">{matchup.totalPitches}</td>
                                      <td className="px-3 py-2 text-sm text-center font-mono">
                                        <span className={`${strikePercentage >= 65 ? 'text-green-600 font-bold' : strikePercentage >= 55 ? 'text-blue-600' : 'text-gray-900'}`}>
                                          {strikePercentage}%
                                        </span>
                                      </td>
                                      <td className="px-3 py-2 text-sm text-center">
                                        <div className="flex flex-wrap gap-1 justify-center">
                                          {getRecentOutcomes(matchup.batter, matchup.pitcher, gameStats.pitchSequences, viewMode).map((outcome: any, oIndex: number) => (
                                            <span
                                              key={oIndex}
                                              className={`px-1 py-0.5 rounded text-xs font-mono ${getOutcomeColor(outcome)} bg-opacity-20`}
                                              style={{ backgroundColor: `${getOutcomeColor(outcome).replace('text-', 'bg-').replace('-600', '-100').replace('-700', '-100').replace('-800', '-100')}` }}
                                            >
                                              {formatOutcome(outcome)}
                                            </span>
                                          ))}
                                          {getRecentOutcomes(matchup.batter, matchup.pitcher, gameStats.pitchSequences, viewMode).length === 0 && (
                                            <span className="text-xs text-gray-400">No outcomes</span>
                                          )}
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                            <div className="mt-2 text-xs text-gray-500">
                              <span className="font-medium">Legend:</span> AB = At Bats, H = Hits, K = Strikeouts, BB = Walks, AVG = Batting Average
                              <br />
                              <span className="text-green-600">Green</span> = Excellent, <span className="text-blue-600">Blue</span> = Good, Gray = Average
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {gameStats.pitchSequences && (
                      <>
                        {/* Team Batting Sequences - Show when viewing opponent performance */}
                        {viewMode === "opponent" && gameStats.pitchSequences.teamHitters && gameStats.pitchSequences.teamHitters.length > 0 && (
                          <div className="mt-6">
                            <h4 className="font-semibold text-gray-900 mb-3">
                              <i className="fas fa-crosshairs text-red-600 mr-2"></i>
                              Our Team vs Opponent Pitching
                            </h4>
                            <div className="space-y-3 max-h-96 overflow-y-auto">
                              {gameStats.pitchSequences.teamHitters.map((atBat, index) => (
                                <div key={index} className="bg-red-50 rounded-lg p-3 border border-red-100">
                                  <div className="flex justify-between items-center mb-2">
                                    <div className="font-medium text-sm">
                                      <span className="text-blue-600">{getPlayerName(atBat.batter)}</span> vs <span className="text-red-600">{getPlayerName(atBat.pitcher)}</span>
                                    </div>
                                    <div className="text-xs text-gray-500">
                                      Inning {atBat.inning} • <span className={`font-medium ${getOutcomeColor(atBat.result)}`}>{formatOutcome(atBat.result)}</span>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap gap-1">
                                    {atBat.pitches.map((pitch, pIndex) => (
                                      <span
                                        key={pIndex}
                                        className={`px-2 py-1 rounded text-xs font-mono ${
                                          (pitch.umpireCall === 'called_strike' || pitch.umpireCall === 'swinging_strike') 
                                            ? 'bg-red-100 text-red-800'
                                            : pitch.umpireCall === 'ball'
                                            ? 'bg-blue-100 text-blue-800'
                                            : pitch.umpireCall === 'foul'
                                            ? 'bg-yellow-100 text-yellow-800'
                                            : 'bg-green-100 text-green-800'
                                        }`}
                                        title={`${pitch.pitchType} - ${pitch.umpireCall}${pitch.velocity ? ` (${pitch.velocity} mph)` : ''}`}
                                      >
                                        {pitch.pitchNumber}. {pitch.pitchType}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Team Pitching Sequences - Show when viewing team performance */}
                        {viewMode === "team" && gameStats.pitchSequences.teamPitchers && gameStats.pitchSequences.teamPitchers.length > 0 && (
                          <div className="mt-6">
                            <h4 className="font-semibold text-gray-900 mb-3">
                              <i className="fas fa-baseball-ball text-green-600 mr-2"></i>
                              Our Team Pitching vs Opponents
                            </h4>
                            <div className="space-y-3 max-h-96 overflow-y-auto">
                              {gameStats.pitchSequences.teamPitchers.map((atBat, index) => (
                                <div key={index} className="bg-green-50 rounded-lg p-3 border border-green-100">
                                  <div className="flex justify-between items-center mb-2">
                                    <div className="font-medium text-sm">
                                      <span className="text-green-600">{getPlayerName(atBat.pitcher)}</span> vs <span className="text-gray-600">{atBat.batter}</span>
                                    </div>
                                    <div className="text-xs text-gray-500">
                                      Inning {atBat.inning} • <span className={`font-medium ${getOutcomeColor(atBat.result)}`}>{formatOutcome(atBat.result)}</span>
                                    </div>
                                  </div>
                                  <div className="flex flex-wrap gap-1">
                                    {atBat.pitches.map((pitch, pIndex) => (
                                      <span
                                        key={pIndex}
                                        className={`px-2 py-1 rounded text-xs font-mono ${
                                          (pitch.umpireCall === 'called_strike' || pitch.umpireCall === 'swinging_strike') 
                                            ? 'bg-red-100 text-red-800'
                                            : pitch.umpireCall === 'ball'
                                            ? 'bg-blue-100 text-blue-800'
                                            : pitch.umpireCall === 'foul'
                                            ? 'bg-yellow-100 text-yellow-800'
                                            : 'bg-green-100 text-green-800'
                                        }`}
                                        title={`${pitch.pitchType} - ${pitch.umpireCall}${pitch.velocity ? ` (${pitch.velocity} mph)` : ''}`}
                                      >
                                        {pitch.pitchNumber}. {pitch.pitchType}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                            <div className="mt-2 text-xs text-gray-500">
                              <span className="font-medium">Color Key:</span> 
                              <span className="bg-red-100 text-red-800 px-1 rounded ml-1">Strike</span>
                              <span className="bg-blue-100 text-blue-800 px-1 rounded ml-1">Ball</span>
                              <span className="bg-yellow-100 text-yellow-800 px-1 rounded ml-1">Foul</span>
                              <span className="bg-green-100 text-green-800 px-1 rounded ml-1">In Play</span>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </CardContent>
                </Card>
              </>
              )}

              {completedGames.length === 0 && (
                <Card>
                  <CardContent className="text-center py-12">
                    <i className="fas fa-chart-bar text-6xl text-gray-300 mb-4"></i>
                    <h2 className="text-2xl font-bold text-gray-900 mb-2">No Completed Games</h2>
                    <p className="text-gray-600 mb-6">Complete some games to generate detailed reports and analytics.</p>
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}