import { useState, useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Game, TeamPlayer } from "@shared/schema";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// Helper functions for formatting outcomes (reused from reports.tsx)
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

export default function SeasonReports() {
  const { user } = useAuth();
  const { selectedTeam } = useTeam();
  const { toast } = useToast();
  const [viewMode, setViewMode] = useState<"team" | "opponent">("team");

  // Fetch all completed games for the team
  const { data: allGames, isLoading: gamesLoading, error: gamesError } = useQuery<Game[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "games"],
    enabled: !!selectedTeam?.id && !!user,
    retry: false,
  });

  // Fetch season statistics from the new API endpoint
  const { data: seasonStats, isLoading: seasonStatsLoading, error: seasonStatsError } = useQuery<{
    totalGames: number;
    wins: number;
    losses: number;
    winPercentage: number;
    gameResults: Array<{
      id: string;
      opponent: string;
      gameDate: string;
      teamScore: number | null;
      opponentScore: number | null;
    }>;
    seasonPitching?: {
      totalPitches: number;
      strikePercentage: number;
      pitchTypeBreakdown: Record<string, number>;
    };
    seasonBatting?: {
      outcomeStats: Record<string, number>;
      playerStats: Array<{
        playerName: string;
        atBats: number;
        hits: number;
        walks: number;
        strikeouts: number;
        battingAverage: number;
        onBasePercentage: number;
      }>;
    };
  }>({
    queryKey: ["/api/teams", selectedTeam?.id, "season-stats"],
    enabled: !!selectedTeam?.id && !!user,
    retry: false,
  });

  // Handle authentication errors
  if (gamesError && isUnauthorizedError(gamesError)) {
    toast({
      title: "Authentication required",
      description: "Please log in to view season reports.",
      variant: "destructive",
    });
  }

  if (seasonStatsError && isUnauthorizedError(seasonStatsError)) {
    toast({
      title: "Authentication required", 
      description: "Please log in to view season statistics.",
      variant: "destructive",
    });
  }

  // Filter to only completed games
  const completedGames = useMemo(() => {
    return allGames?.filter(game => game.status === 'completed') || [];
  }, [allGames]);

  // Use aggregated statistics from API instead of local computation
  const displayStats = seasonStats || {
    totalGames: completedGames.length,
    wins: 0,
    losses: 0,
    winPercentage: 0
  };

  const downloadSeasonReport = () => {
    if (!completedGames.length) return;

    // Create CSV content for season summary
    const csvRows = [
      ['Season Summary Report'],
      [''],
      ['Team:', selectedTeam?.name || 'Unknown'],
      ['Total Games:', displayStats.totalGames.toString()],
      ['Wins:', displayStats.wins.toString()],
      ['Losses:', displayStats.losses.toString()],
      ['Win Percentage:', displayStats.winPercentage ? displayStats.winPercentage.toFixed(1) + '%' : '0%'],
      [''],
      ['Game Results:'],
      ['Date', 'Opponent', 'Score', 'Result']
    ];

    completedGames.forEach(game => {
      const gameDate = new Date(game.gameDate).toLocaleDateString();
      const score = `${game.teamScore || 0} - ${game.opponentScore || 0}`;
      const result = game.teamScore !== null && game.opponentScore !== null 
        ? (game.teamScore > game.opponentScore ? 'W' : 'L')
        : 'N/A';
      
      csvRows.push([gameDate, game.opponent, score, result]);
    });

    const csvContent = csvRows.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `${selectedTeam?.name || 'team'}-season-report.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  return (
    <>
      <Header />
      <div className="flex">
        <Sidebar />
        <div className="flex-1 p-6 bg-gray-50 min-h-screen">
          <div className="max-w-7xl mx-auto">
            <div className="mb-6">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                <i className="fas fa-trophy mr-3 text-yellow-600"></i>
                Season Reports
              </h1>
              <p className="text-gray-600">
                Comprehensive statistics and analysis across all completed games
              </p>
            </div>

            {/* Controls Card */}
            <Card className="mb-6">
              <CardContent className="pt-6">
                <div className="flex flex-col md:flex-row gap-4 items-start md:items-end">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      View Perspective
                    </label>
                    <Select value={viewMode} onValueChange={(value: "team" | "opponent") => setViewMode(value)}>
                      <SelectTrigger data-testid="select-season-view-mode">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="team">Team Performance</SelectItem>
                        <SelectItem value="opponent">Opponent Performance</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    onClick={downloadSeasonReport}
                    disabled={!completedGames.length}
                    className="bg-baseball-green-600 hover:bg-baseball-green-700"
                    data-testid="button-download-season-report"
                  >
                    <i className="fas fa-download mr-2"></i>
                    Download Season Report
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Loading State */}
            {(gamesLoading || seasonStatsLoading) && (
              <Card>
                <CardContent className="py-8">
                  <div className="text-center">
                    <i className="fas fa-spinner fa-spin text-2xl text-baseball-green-600 mb-2"></i>
                    <p className="text-gray-600">Loading season data...</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* No Games State */}
            {!gamesLoading && !seasonStatsLoading && completedGames.length === 0 && (
              <Card>
                <CardContent className="py-8">
                  <div className="text-center">
                    <i className="fas fa-chart-bar text-3xl text-gray-400 mb-4"></i>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Completed Games</h3>
                    <p className="text-gray-600">
                      Complete some games to see season statistics and analysis.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Season Overview */}
            {!gamesLoading && !seasonStatsLoading && displayStats && completedGames.length > 0 && (
              <>
                <Card className="mb-6">
                  <CardHeader>
                    <CardTitle>
                      <i className="fas fa-chart-line mr-2 text-blue-600"></i>
                      Season Overview
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-baseball-green-600">
                          {displayStats.totalGames}
                        </div>
                        <div className="text-sm text-gray-500">Total Games</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-green-600">
                          {displayStats.wins}
                        </div>
                        <div className="text-sm text-gray-500">Wins</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-red-600">
                          {displayStats.losses}
                        </div>
                        <div className="text-sm text-gray-500">Losses</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-blue-600">
                          {displayStats.winPercentage ? displayStats.winPercentage.toFixed(1) : '0.0'}%
                        </div>
                        <div className="text-sm text-gray-500">Win Rate</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Game Results Table */}
                <Card className="mb-6">
                  <CardHeader>
                    <CardTitle>
                      <i className="fas fa-list mr-2 text-purple-600"></i>
                      Game Results
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left py-2">Date</th>
                            <th className="text-left py-2">Opponent</th>
                            <th className="text-center py-2">Score</th>
                            <th className="text-center py-2">Result</th>
                          </tr>
                        </thead>
                        <tbody>
                          {completedGames.map((game) => {
                            const gameDate = new Date(game.gameDate).toLocaleDateString();
                            const isWin = game.teamScore !== null && game.opponentScore !== null 
                              ? game.teamScore > game.opponentScore
                              : null;
                            
                            return (
                              <tr key={game.id} className="border-b hover:bg-gray-50">
                                <td className="py-2">{gameDate}</td>
                                <td className="py-2">{game.opponent}</td>
                                <td className="text-center py-2">
                                  {game.teamScore !== null && game.opponentScore !== null 
                                    ? `${game.teamScore} - ${game.opponentScore}`
                                    : 'N/A'
                                  }
                                </td>
                                <td className="text-center py-2">
                                  {isWin !== null ? (
                                    <span className={`font-bold ${isWin ? 'text-green-600' : 'text-red-600'}`}>
                                      {isWin ? 'W' : 'L'}
                                    </span>
                                  ) : (
                                    <span className="text-gray-500">N/A</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>

                {/* Season Analytics Section */}
                {seasonStats?.seasonPitching && (
                  <Card className="mb-6">
                    <CardHeader>
                      <CardTitle>
                        <i className="fas fa-baseball-ball mr-2 text-red-600"></i>
                        Season Pitching Analytics
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                        <div className="text-center">
                          <div className="text-2xl font-bold text-blue-600">
                            {seasonStats.seasonPitching.totalPitches}
                          </div>
                          <div className="text-sm text-gray-500">Total Pitches</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-green-600">
                            {seasonStats.seasonPitching.strikePercentage.toFixed(1)}%
                          </div>
                          <div className="text-sm text-gray-500">Strike %</div>
                        </div>
                        <div className="text-center">
                          <div className="text-2xl font-bold text-purple-600">
                            {Object.keys(seasonStats.seasonPitching.pitchTypeBreakdown).length}
                          </div>
                          <div className="text-sm text-gray-500">Pitch Types</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Team Player Pitching Statistics */}
                <TeamPlayerPitchingStats teamId={selectedTeam?.id} />
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// Team Player Pitching Statistics Component
function TeamPlayerPitchingStats({ teamId }: { teamId?: string }) {
  const { data: players, isLoading: playersLoading } = useQuery<TeamPlayer[]>({
    queryKey: ["/api/teams", teamId, "players"],
    enabled: !!teamId,
    retry: false,
  });

  // Get pitching stats for all team players who have pitched
  const { data: playerPitchingStats, isLoading: statsLoading } = useQuery<{
    [playerId: string]: {
      playerName: string;
      totalPitches: number;
      strikePercentage: number;
      pitchTypes: Record<string, {
        count: number;
        strikePercentage: number;
        battingAvgAgainst: number;
      }>;
    };
  }>({
    queryKey: ["/api/teams", teamId, "pitch-effectiveness"],
    enabled: !!teamId && !!players,
    retry: false,
  });

  if (!teamId) return null;

  if (playersLoading || statsLoading) {
    return (
      <Card className="mb-6">
        <CardContent className="py-8">
          <div className="text-center">
            <i className="fas fa-spinner fa-spin text-2xl text-baseball-green-600 mb-2"></i>
            <p className="text-gray-600">Loading player pitching statistics...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!playerPitchingStats || Object.keys(playerPitchingStats).length === 0) {
    return (
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>
            <i className="fas fa-users mr-2 text-green-600"></i>
            Team Player Pitching Statistics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">
            <p className="text-gray-600">No pitching statistics available for team players.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const playersWithStats = Object.entries(playerPitchingStats).map(([playerId, stats]) => ({
    playerId,
    ...stats,
    primaryPitchType: Object.entries(stats.pitchTypes || {})
      .sort(([,a], [,b]) => b.count - a.count)[0]?.[0] || 'N/A',
    primaryPitchCount: Object.entries(stats.pitchTypes || {})
      .sort(([,a], [,b]) => b.count - a.count)[0]?.[1]?.count || 0,
    primaryPitchStrikeRate: Object.entries(stats.pitchTypes || {})
      .sort(([,a], [,b]) => b.count - a.count)[0]?.[1]?.strikePercentage || 0,
    primaryPitchBAA: Object.entries(stats.pitchTypes || {})
      .sort(([,a], [,b]) => b.count - a.count)[0]?.[1]?.battingAvgAgainst || 0,
  }));

  return (
    <Card className="mb-6">
      <CardHeader>
        <CardTitle>
          <i className="fas fa-users mr-2 text-green-600"></i>
          Team Player Pitching Statistics
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-2">Pitcher</th>
                <th className="text-center py-2">Total Pitches</th>
                <th className="text-center py-2">Strike %</th>
                <th className="text-center py-2">Primary Pitch</th>
                <th className="text-center py-2">Primary Strike %</th>
                <th className="text-center py-2">Primary BAA</th>
              </tr>
            </thead>
            <tbody>
              {playersWithStats.map((player) => (
                <tr key={player.playerId} className="border-b hover:bg-gray-50">
                  <td className="py-2 font-medium">{player.playerName}</td>
                  <td className="text-center py-2">{player.totalPitches}</td>
                  <td className="text-center py-2">{player.strikePercentage}%</td>
                  <td className="text-center py-2">
                    {player.primaryPitchType} ({player.primaryPitchCount})
                  </td>
                  <td className="text-center py-2">{player.primaryPitchStrikeRate}%</td>
                  <td className="text-center py-2">
                    {player.primaryPitchBAA > 0 ? player.primaryPitchBAA.toFixed(3) : '0.000'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function SeasonReportsOld() {
  const { user } = useAuth();
  const { selectedTeam } = useTeam();
  const { toast } = useToast();
  const [viewMode, setViewMode] = useState<"team" | "opponent">("team");

  // Fetch all completed games for the team
  const { data: allGames, isLoading: gamesLoading, error: gamesError } = useQuery<Game[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "games"],
    enabled: !!selectedTeam?.id && !!user,
    retry: false,
  });

  // Fetch season statistics from the new API endpoint
  const { data: seasonStats, isLoading: seasonStatsLoading, error: seasonStatsError } = useQuery<{
    totalGames: number;
    wins: number;
    losses: number;
    winPercentage: number;
    gameResults: Array<{
      id: string;
      opponent: string;
      gameDate: string;
      teamScore: number | null;
      opponentScore: number | null;
    }>;
    seasonPitching?: {
      totalPitches: number;
      strikePercentage: number;
      pitchTypeBreakdown: Record<string, number>;
    };
    seasonBatting?: {
      outcomeStats: Record<string, number>;
      playerStats: Array<{
        playerName: string;
        atBats: number;
        hits: number;
        walks: number;
        strikeouts: number;
        battingAverage: number;
        onBasePercentage: number;
      }>;
    };
  }>({
    queryKey: ["/api/teams", selectedTeam?.id, "season-stats"],
    enabled: !!selectedTeam?.id && !!user,
    retry: false,
  });

  // Handle authentication errors
  if (gamesError && isUnauthorizedError(gamesError)) {
    toast({
      title: "Authentication required",
      description: "Please log in to view season reports.",
      variant: "destructive",
    });
  }

  if (seasonStatsError && isUnauthorizedError(seasonStatsError)) {
    toast({
      title: "Authentication required", 
      description: "Please log in to view season statistics.",
      variant: "destructive",
    });
  }

  // Filter to only completed games
  const completedGames = useMemo(() => {
    return allGames?.filter(game => game.status === 'completed') || [];
  }, [allGames]);

  // Use aggregated statistics from API instead of local computation
  const displayStats = seasonStats || {
    totalGames: completedGames.length,
    wins: 0,
    losses: 0,
    winPercentage: 0
  };

  const downloadSeasonReport = () => {
    if (!completedGames.length) return;

    // Create CSV content for season summary
    const csvRows = [
      ['Season Summary Report'],
      [''],
      ['Team:', selectedTeam?.name || 'Unknown'],
      ['Total Games:', displayStats.totalGames.toString()],
      ['Wins:', displayStats.wins.toString()],
      ['Losses:', displayStats.losses.toString()],
      ['Win Percentage:', displayStats.winPercentage ? displayStats.winPercentage.toFixed(1) + '%' : '0%'],
      [''],
      ['Game Results:'],
      ['Date', 'Opponent', 'Score', 'Result']
    ];

    completedGames.forEach(game => {
      const gameDate = new Date(game.gameDate).toLocaleDateString();
      const score = `${game.teamScore || 0} - ${game.opponentScore || 0}`;
      const result = game.teamScore !== null && game.opponentScore !== null 
        ? (game.teamScore > game.opponentScore ? 'W' : 'L')
        : 'N/A';
      
      csvRows.push([gameDate, game.opponent, score, result]);
    });

    const csvContent = csvRows.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    
    if (link.download !== undefined) {
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `${selectedTeam?.name || 'team'}-season-report.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    }
  };

  return (
    <>
      <Header />
      <div className="flex">
        <Sidebar />
        <div className="flex-1 p-6 bg-gray-50 min-h-screen">
          <div className="max-w-7xl mx-auto">
            <div className="mb-6">
              <h1 className="text-3xl font-bold text-gray-900 mb-2">
                <i className="fas fa-trophy mr-3 text-yellow-600"></i>
                Season Reports
              </h1>
              <p className="text-gray-600">
                Comprehensive statistics and analysis across all completed games
              </p>
            </div>

            {/* Controls Card */}
            <Card className="mb-6">
              <CardContent className="pt-6">
                <div className="flex flex-col md:flex-row gap-4 items-start md:items-end">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      View Perspective
                    </label>
                    <Select value={viewMode} onValueChange={(value: "team" | "opponent") => setViewMode(value)}>
                      <SelectTrigger data-testid="select-season-view-mode">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="team">Team Performance</SelectItem>
                        <SelectItem value="opponent">Opponent Performance</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <Button
                    onClick={downloadSeasonReport}
                    disabled={!completedGames.length}
                    className="bg-baseball-green-600 hover:bg-baseball-green-700"
                    data-testid="button-download-season-report"
                  >
                    <i className="fas fa-download mr-2"></i>
                    Download Season Report
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Loading State */}
            {(gamesLoading || seasonStatsLoading) && (
              <Card>
                <CardContent className="py-8">
                  <div className="text-center">
                    <i className="fas fa-spinner fa-spin text-2xl text-baseball-green-600 mb-2"></i>
                    <p className="text-gray-600">Loading season data...</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* No Games State */}
            {!gamesLoading && completedGames.length === 0 && (
              <Card>
                <CardContent className="py-8">
                  <div className="text-center">
                    <i className="fas fa-chart-bar text-3xl text-gray-400 mb-4"></i>
                    <h3 className="text-lg font-medium text-gray-900 mb-2">No Completed Games</h3>
                    <p className="text-gray-600">
                      Complete some games to see season statistics and analysis.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Season Overview */}
            {!gamesLoading && !seasonStatsLoading && displayStats && completedGames.length > 0 && (
              <>
                <Card className="mb-6">
                  <CardHeader>
                    <CardTitle>
                      <i className="fas fa-chart-line mr-2 text-blue-600"></i>
                      Season Overview
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-baseball-green-600">
                          {displayStats.totalGames}
                        </div>
                        <div className="text-sm text-gray-500">Total Games</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-green-600">
                          {displayStats.wins}
                        </div>
                        <div className="text-sm text-gray-500">Wins</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-red-600">
                          {displayStats.losses}
                        </div>
                        <div className="text-sm text-gray-500">Losses</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-blue-600">
                          {displayStats.winPercentage ? displayStats.winPercentage.toFixed(1) : '0.0'}%
                        </div>
                        <div className="text-sm text-gray-500">Win Rate</div>
                      </div>
                    </div>
                  </CardContent>
                </Card>

                {/* Game Results Table */}
                <Card className="mb-6">
                  <CardHeader>
                    <CardTitle>
                      <i className="fas fa-list mr-2 text-purple-600"></i>
                      Game Results
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b">
                            <th className="text-left py-2">Date</th>
                            <th className="text-left py-2">Opponent</th>
                            <th className="text-center py-2">Score</th>
                            <th className="text-center py-2">Result</th>
                          </tr>
                        </thead>
                        <tbody>
                          {completedGames.map((game) => {
                            const gameDate = new Date(game.gameDate).toLocaleDateString();
                            const isWin = game.teamScore !== null && game.opponentScore !== null 
                              ? game.teamScore > game.opponentScore
                              : null;
                            
                            return (
                              <tr key={game.id} className="border-b hover:bg-gray-50">
                                <td className="py-2">{gameDate}</td>
                                <td className="py-2">{game.opponent}</td>
                                <td className="text-center py-2">
                                  {game.teamScore !== null && game.opponentScore !== null 
                                    ? `${game.teamScore} - ${game.opponentScore}`
                                    : 'N/A'
                                  }
                                </td>
                                <td className="text-center py-2">
                                  {isWin !== null ? (
                                    <span className={`font-bold ${isWin ? 'text-green-600' : 'text-red-600'}`}>
                                      {isWin ? 'W' : 'L'}
                                    </span>
                                  ) : (
                                    <span className="text-gray-500">N/A</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </CardContent>
                </Card>

                {/* Future Enhancement Section */}
                <Card>
                  <CardHeader>
                    <CardTitle>
                      <i className="fas fa-chart-bar mr-2 text-orange-600"></i>
                      Detailed Season Analytics
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-center py-8 text-gray-500">
                      <i className="fas fa-cogs text-3xl mb-4"></i>
                      <h3 className="text-lg font-medium text-gray-900 mb-2">Coming Soon</h3>
                      <p className="text-gray-600">
                        Detailed player statistics, pitch analytics, and performance trends across all games will be available here.
                      </p>
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}