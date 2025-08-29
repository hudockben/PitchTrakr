import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

export default function HistoricalReports() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { selectedTeam } = useTeam();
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

  // Get all completed games for context
  const { data: allGames, isLoading: gamesLoading } = useQuery<Array<{
    id: string;
    teamId: string;
    opponent: string;
    gameDate: string;
    status: string;
    teamScore: number | null;
    opponentScore: number | null;
  }>>({
    queryKey: ["/api/teams", selectedTeam?.id, "games"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Get team historical stats (aggregated from all games)
  const { data: teamStats, isLoading: teamStatsLoading } = useQuery<{
    gamesPlayed: number;
    totalPitches: number;
    pitchTypeBreakdown: Record<string, number>;
    strikePercentage: number;
    firstPitchStrikePercentage: number;
    strikeZoneData?: Array<{ zone: string; count: number }>;
  }>({
    queryKey: ["/api/teams", selectedTeam?.id, "stats"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Get pitch effectiveness data (combines all games)
  const { data: pitchEffectiveness } = useQuery<Array<{
    pitchType: string;
    swingMissRate: number;
    ballRate: number;
    strikeRate: number;
    foulRate: number;
    inPlayRate: number;
    totalPitches: number;
  }>>({
    queryKey: ["/api/teams", selectedTeam?.id, "pitch-effectiveness"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Get historical pitch sequences (all games combined)
  const { data: historicalPitchSequences } = useQuery<{
    teamHitters: Array<{
      atBatId: string;
      batter: string;
      pitcher: string;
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
  }>({
    queryKey: ["/api/teams", selectedTeam?.id, "historical-pitch-sequences"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  const downloadExcel = async () => {
    if (!teamStats || !selectedTeam) {
      toast({
        title: "Error",
        description: "No historical data available to download",
        variant: "destructive",
      });
      return;
    }

    try {
      const completedGames = allGames?.filter(g => g.status === "completed") || [];
      
      // Create CSV content
      const csv = [
        `Historical Data Report - ${selectedTeam.name}`,
        `Generated: ${new Date().toLocaleDateString()}`,
        `Total Games Analyzed: ${completedGames.length}`,
        '',
        'OVERALL TEAM STATISTICS',
        `Games Played,${teamStats.gamesPlayed || 0}`,
        `Total Pitches,${teamStats.totalPitches || 0}`,
        `Strike Percentage,${teamStats.strikePercentage ? Math.round(teamStats.strikePercentage) : 0}%`,
        `First Pitch Strike Percentage,${teamStats.firstPitchStrikePercentage ? Math.round(teamStats.firstPitchStrikePercentage) : 0}%`,
        '',
        'PITCH TYPE BREAKDOWN',
        ...(teamStats.pitchTypeBreakdown ? Object.entries(teamStats.pitchTypeBreakdown).map(([type, pct]) => 
          `${type.charAt(0).toUpperCase() + type.slice(1)},${pct}%`
        ) : ['No pitch data available']),
        '',
        'GAMES INCLUDED',
        'Date,Opponent,Result,Team Score,Opponent Score',
        ...completedGames.map(game => 
          `${new Date(game.gameDate).toLocaleDateString()},${game.opponent},${game.teamScore !== null && game.opponentScore !== null ? 
            (game.teamScore > game.opponentScore ? 'W' : game.teamScore < game.opponentScore ? 'L' : 'T') : 'Unknown'
          },${game.teamScore || 0},${game.opponentScore || 0}`
        )
      ];
      
      const csvContent = csv.join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `historical-data-report-${selectedTeam.name.replace(/\s+/g, '-').toLowerCase()}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: "Success",
        description: "Historical data report downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to download report",
        variant: "destructive",
      });
    }
  };

  if (isLoading || gamesLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-chart-line animate-spin text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading historical data...</p>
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
              <p className="text-gray-600 mb-6">Create your first team to view historical reports.</p>
            </div>
          </main>
        </div>
      </div>
    );
  }

  const completedGames = allGames?.filter(game => game.status === "completed") || [];

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6 max-w-7xl mx-auto">
            <div className="flex justify-between items-center mb-8">
              <div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2" data-testid="text-historical-reports-title">Historical Data Reports</h1>
                <p className="text-gray-600">
                  Comprehensive analytics across all {completedGames.length} completed games • 
                  Combined team performance and opponent analysis
                </p>
              </div>
            </div>

            <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Historical Analysis Overview</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-4 items-end">
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Analysis Perspective
                      </label>
                      <Select value={viewMode} onValueChange={(value: "team" | "opponent") => setViewMode(value)}>
                        <SelectTrigger data-testid="select-view-mode">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="team">Team Performance (Our Statistics)</SelectItem>
                          <SelectItem value="opponent">Opponent Analysis (Against All Teams)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <Button
                      onClick={downloadExcel}
                      disabled={teamStatsLoading || !teamStats}
                      className="bg-baseball-green-600 hover:bg-baseball-green-700"
                      data-testid="button-download-historical-report"
                    >
                      <i className="fas fa-download mr-2"></i>
                      Download Historical Report
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {teamStatsLoading ? (
                <Card>
                  <CardContent className="text-center py-12">
                    <i className="fas fa-spinner fa-spin text-4xl text-baseball-green-600 mb-4"></i>
                    <p className="text-gray-600">Loading historical statistics...</p>
                  </CardContent>
                </Card>
              ) : completedGames.length === 0 ? (
                <Card>
                  <CardContent className="text-center py-12">
                    <i className="fas fa-chart-line text-6xl text-gray-300 mb-4"></i>
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">No Game Data Available</h3>
                    <p className="text-gray-500">Complete some games to see historical analytics and trends.</p>
                  </CardContent>
                </Card>
              ) : (
                <>
                  {/* Historical Statistics Summary */}
                  <Card className="mb-6">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <i className="fas fa-chart-bar text-blue-600"></i>
                        Historical Statistics Summary
                        <Badge variant="secondary" className="ml-2">
                          {completedGames.length} Games
                        </Badge>
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid md:grid-cols-4 gap-4 mb-6">
                        <div className="text-center p-4 bg-blue-50 rounded-lg">
                          <div className="text-2xl font-bold text-blue-600">{teamStats?.gamesPlayed || 0}</div>
                          <div className="text-sm text-gray-600">Games Played</div>
                        </div>
                        <div className="text-center p-4 bg-green-50 rounded-lg">
                          <div className="text-2xl font-bold text-green-600">{teamStats?.totalPitches || 0}</div>
                          <div className="text-sm text-gray-600">Total Pitches</div>
                        </div>
                        <div className="text-center p-4 bg-purple-50 rounded-lg">
                          <div className="text-2xl font-bold text-purple-600">
                            {teamStats?.strikePercentage ? Math.round(teamStats.strikePercentage) : 0}%
                          </div>
                          <div className="text-sm text-gray-600">Strike Percentage</div>
                        </div>
                        <div className="text-center p-4 bg-orange-50 rounded-lg">
                          <div className="text-2xl font-bold text-orange-600">
                            {teamStats?.firstPitchStrikePercentage ? Math.round(teamStats.firstPitchStrikePercentage) : 0}%
                          </div>
                          <div className="text-sm text-gray-600">1st Pitch Strikes</div>
                        </div>
                      </div>

                      {teamStats?.pitchTypeBreakdown && Object.keys(teamStats.pitchTypeBreakdown).length > 0 && (
                        <div>
                          <h4 className="text-lg font-semibold mb-3">Historical Pitch Type Usage</h4>
                          <div className="grid md:grid-cols-3 gap-3">
                            {Object.entries(teamStats.pitchTypeBreakdown).map(([type, percentage]) => (
                              <div key={type} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                                <span className="font-medium capitalize">{type}</span>
                                <span className="font-bold text-gray-700">{percentage}%</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Pitch Effectiveness Historical Analysis */}
                  {pitchEffectiveness && pitchEffectiveness.length > 0 && (
                    <Card className="mb-6">
                      <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                          <i className="fas fa-bullseye text-green-600"></i>
                          Historical Pitch Effectiveness
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b">
                                <th className="text-left p-2 font-semibold">Pitch Type</th>
                                <th className="text-center p-2 font-semibold">Total Thrown</th>
                                <th className="text-center p-2 font-semibold">Swing & Miss</th>
                                <th className="text-center p-2 font-semibold">Strike Rate</th>
                                <th className="text-center p-2 font-semibold">Ball Rate</th>
                                <th className="text-center p-2 font-semibold">In Play Rate</th>
                              </tr>
                            </thead>
                            <tbody>
                              {pitchEffectiveness.map((pitch, index) => (
                                <tr key={index} className="border-b hover:bg-gray-50">
                                  <td className="p-2 font-medium capitalize">{pitch.pitchType}</td>
                                  <td className="p-2 text-center">{pitch.totalPitches}</td>
                                  <td className="p-2 text-center font-bold text-red-600">{Math.round(pitch.swingMissRate)}%</td>
                                  <td className="p-2 text-center font-bold text-green-600">{Math.round(pitch.strikeRate)}%</td>
                                  <td className="p-2 text-center font-bold text-blue-600">{Math.round(pitch.ballRate)}%</td>
                                  <td className="p-2 text-center font-bold text-purple-600">{Math.round(pitch.inPlayRate)}%</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Game Results Overview */}
                  <Card className="mb-6">
                    <CardHeader>
                      <CardTitle className="flex items-center gap-2">
                        <i className="fas fa-trophy text-yellow-600"></i>
                        Game Results Overview
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                        {(() => {
                          let wins = 0, losses = 0, ties = 0;
                          completedGames.forEach(game => {
                            if (game.teamScore !== null && game.opponentScore !== null) {
                              if (game.teamScore > game.opponentScore) wins++;
                              else if (game.teamScore < game.opponentScore) losses++;
                              else ties++;
                            }
                          });
                          
                          return (
                            <>
                              <div className="text-center p-4 bg-green-50 rounded-lg">
                                <div className="text-2xl font-bold text-green-600">{wins}</div>
                                <div className="text-sm text-gray-600">Wins</div>
                              </div>
                              <div className="text-center p-4 bg-red-50 rounded-lg">
                                <div className="text-2xl font-bold text-red-600">{losses}</div>
                                <div className="text-sm text-gray-600">Losses</div>
                              </div>
                              <div className="text-center p-4 bg-gray-50 rounded-lg">
                                <div className="text-2xl font-bold text-gray-600">{ties}</div>
                                <div className="text-sm text-gray-600">Ties</div>
                              </div>
                              <div className="text-center p-4 bg-blue-50 rounded-lg">
                                <div className="text-2xl font-bold text-blue-600">
                                  {wins + losses > 0 ? Math.round((wins / (wins + losses)) * 100) : 0}%
                                </div>
                                <div className="text-sm text-gray-600">Win Rate</div>
                              </div>
                            </>
                          );
                        })()}
                      </div>

                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        <h4 className="font-semibold text-gray-700 mb-2">Recent Games</h4>
                        {completedGames.slice(-10).reverse().map((game, index) => (
                          <div key={game.id} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                            <div className="flex items-center gap-3">
                              <div className={`w-3 h-3 rounded-full ${
                                game.teamScore !== null && game.opponentScore !== null 
                                  ? game.teamScore > game.opponentScore 
                                    ? 'bg-green-500' 
                                    : game.teamScore < game.opponentScore 
                                      ? 'bg-red-500' 
                                      : 'bg-gray-500'
                                  : 'bg-yellow-500'
                              }`}></div>
                              <div>
                                <div className="font-medium text-sm">vs {game.opponent}</div>
                                <div className="text-xs text-gray-600">
                                  {new Date(game.gameDate).toLocaleDateString()}
                                </div>
                              </div>
                            </div>
                            <div className="text-right">
                              <div className="font-bold text-sm">
                                {game.teamScore} - {game.opponentScore}
                              </div>
                              <div className="text-xs text-gray-600">
                                {game.teamScore !== null && game.opponentScore !== null 
                                  ? game.teamScore > game.opponentScore 
                                    ? 'Win' 
                                    : game.teamScore < game.opponentScore 
                                      ? 'Loss' 
                                      : 'Tie'
                                  : 'Unknown'}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}