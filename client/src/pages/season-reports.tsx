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
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>("all");


  // Fetch players with team information
  const { data: playersWithTeams, isLoading: playersLoading, error: playersError } = useQuery<{
    players: any;
    availableTeams: string[];
  }>({
    queryKey: ["/api/teams", selectedTeam?.id, "players-with-teams"],
    enabled: !!selectedTeam?.id && !!user,
    retry: 1,
  });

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
                      Filter by Team
                    </label>
                    <Select value={selectedTeamFilter} onValueChange={setSelectedTeamFilter}>
                      <SelectTrigger data-testid="select-team-filter">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Teams</SelectItem>
                        {(playersWithTeams?.availableTeams || [selectedTeam?.name || 'Your Team', 'Opponents']).map((teamName) => (
                          <SelectItem key={teamName} value={teamName}>
                            {teamName}
                          </SelectItem>
                        ))}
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
                <TeamPlayerPitchingStats 
                  teamId={selectedTeam?.id} 
                  selectedTeamFilter={selectedTeamFilter}
                  playersWithTeams={playersWithTeams}
                />
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

// Team Player Pitching Statistics Component
function TeamPlayerPitchingStats({ 
  teamId, 
  selectedTeamFilter, 
  playersWithTeams 
}: { 
  teamId?: string; 
  selectedTeamFilter: string;
  playersWithTeams?: { players: any; availableTeams: string[] };
}) {
  // Always try the fallback API regardless of main API status
  const { data: fallbackPitchData, isLoading: fallbackLoading, error: fallbackError } = useQuery<any>({
    queryKey: ["/api/teams", teamId, "pitch-effectiveness"],
    enabled: !!teamId,
    retry: 2, // Increased retry count
    staleTime: 30000, // Cache for 30 seconds
  });

  // Filter players based on selected team
  const filteredPlayers = useMemo(() => {
    const sourceData = playersWithTeams?.players || fallbackPitchData || {};
    
    if (selectedTeamFilter === 'all') {
      return sourceData;
    }
    
    const filtered: any = {};
    for (const [playerId, playerData] of Object.entries(sourceData)) {
      const data = playerData as any;
      // For fallback data without team info, show all players
      if (!data.team || data.team === selectedTeamFilter) {
        filtered[playerId] = playerData;
      }
    }
    return filtered;
  }, [playersWithTeams, fallbackPitchData, selectedTeamFilter]);

  if (!teamId) return null;

  // Show loading only when fallback is still loading AND we have no data
  const hasData = playersWithTeams?.players || fallbackPitchData;
  const isLoading = fallbackLoading && !hasData;

  if (isLoading) {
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

  if (!filteredPlayers || Object.keys(filteredPlayers).length === 0) {
    // Enhanced error messaging for debugging
    let errorMessage = "No pitching statistics available for the selected team.";
    
    if (fallbackError) {
      errorMessage = `API Error: ${fallbackError instanceof Error ? fallbackError.message : 'Failed to load player data'}`;
    } else if (!playersWithTeams && !fallbackPitchData) {
      errorMessage = "Unable to load player data from both primary and backup sources.";
    } else if (selectedTeamFilter !== 'all' && Object.keys(playersWithTeams?.players || fallbackPitchData || {}).length > 0) {
      errorMessage = `No players found for "${selectedTeamFilter}". Try selecting "All Teams" to see available data.`;
    }
    
    return (
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>
            <i className="fas fa-users mr-2 text-green-600"></i>
            Player Pitching Statistics
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-4">
            <p className="text-gray-600">{errorMessage}</p>
            {(playersWithTeams || fallbackPitchData) && (
              <p className="text-sm text-gray-500 mt-2">
                Available data: {Object.keys(playersWithTeams?.players || fallbackPitchData || {}).length} players
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    );
  }

  const playersWithStats = Object.entries(filteredPlayers).map(([playerId, stats]) => {
    const playerData = stats as any;
    const sortedPitchTypes = Object.entries(playerData.pitchTypes || {})
      .sort(([,a], [,b]) => (b as any).count - (a as any).count);
    
    return {
      playerId,
      playerName: playerData.playerName,
      totalPitches: playerData.totalPitches,
      overallStats: playerData.overallStats || { strikePercentage: 0 },
      pitchTypes: playerData.pitchTypes || {},
      sortedPitchTypes,
      primaryPitchType: sortedPitchTypes[0]?.[0] || 'N/A',
    };
  });

  return (
    <div className="mb-6">
      <div className="mb-4">
        <h2 className="text-2xl font-bold text-gray-900 flex items-center">
          <i className="fas fa-users mr-3 text-green-600"></i>
          Player Pitching Statistics
        </h2>
        <p className="text-gray-600 mt-1">Individual pitcher effectiveness and pitch repertoire analysis filtered by selected team</p>
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {playersWithStats.map((player) => (
          <Card key={player.playerId} className="hover:shadow-lg transition-shadow duration-200" data-testid={`card-pitcher-${player.playerId}`}>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between">
                <span className="text-lg font-bold text-gray-900" data-testid={`text-pitcher-name-${player.playerId}`}>
                  {player.playerName}
                </span>
                <div className="text-sm text-gray-500">
                  <i className="fas fa-baseball-ball mr-1"></i>
                  {player.totalPitches} pitches
                </div>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Overall Statistics */}
              <div className="bg-gray-50 rounded-lg p-3">
                <h4 className="font-semibold text-gray-700 mb-2">Overall Performance</h4>
                <div className="grid grid-cols-2 gap-2 text-sm mb-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Strike Rate:</span>
                    <span className="font-medium text-green-600" data-testid={`text-strike-rate-${player.playerId}`}>
                      {player.overallStats?.strikePercentage || 0}%
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Pitch Types:</span>
                    <span className="font-medium" data-testid={`text-pitch-types-count-${player.playerId}`}>
                      {player.sortedPitchTypes.length}
                    </span>
                  </div>
                </div>
                {(player.overallStats?.strikeouts > 0 || player.overallStats?.walks > 0) && (
                  <div className="grid grid-cols-2 gap-2 text-sm pt-2 border-t border-gray-200">
                    <div className="flex justify-between">
                      <span className="text-gray-600">Strikeouts:</span>
                      <span className="font-medium text-red-600" data-testid={`text-strikeouts-${player.playerId}`}>
                        {player.overallStats?.strikeouts || 0}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-600">Walks:</span>
                      <span className="font-medium text-orange-600" data-testid={`text-walks-${player.playerId}`}>
                        {player.overallStats?.walks || 0}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Pitch Arsenal */}
              <div>
                <h4 className="font-semibold text-gray-700 mb-2">Pitch Arsenal</h4>
                <div className="space-y-2">
                  {player.sortedPitchTypes.map(([pitchType, stats], index) => (
                    <div key={pitchType} className={`p-2 rounded border-l-4 ${
                      index === 0 ? 'border-l-green-500 bg-green-50' : 
                      index === 1 ? 'border-l-blue-500 bg-blue-50' :
                      'border-l-gray-400 bg-gray-50'
                    }`} data-testid={`pitch-type-${pitchType}-${player.playerId}`}>
                      <div className="flex justify-between items-center mb-1">
                        <span className="font-medium text-gray-800 capitalize">
                          {pitchType}
                          {index === 0 && <span className="text-xs text-green-600 ml-1">(Primary)</span>}
                        </span>
                        <span className="text-sm text-gray-600">
                          {stats.count} pitches
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Strike %:</span>
                          <span className="font-medium" data-testid={`text-${pitchType}-strike-rate-${player.playerId}`}>
                            {stats.strikePercentage}%
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">BAA:</span>
                          <span className="font-medium" data-testid={`text-${pitchType}-baa-${player.playerId}`}>
                            {stats.battingAvgAgainst > 0 ? stats.battingAvgAgainst.toFixed(3) : '0.000'}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Primary Pitch Highlight */}
              {player.sortedPitchTypes.length > 0 && (
                <div className="bg-gradient-to-r from-green-500 to-green-600 text-white rounded-lg p-3">
                  <h4 className="font-semibold mb-1">Go-To Pitch</h4>
                  <div className="text-sm">
                    <span className="capitalize font-medium">
                      {player.primaryPitchType}
                    </span>
                    <span className="ml-2 opacity-90">
                      ({Math.round((player.sortedPitchTypes[0]?.[1]?.count / player.totalPitches) * 100)}% of repertoire)
                    </span>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function SeasonReportsOld() {
  const { user } = useAuth();
  const { selectedTeam } = useTeam();
  const { toast } = useToast();
  const [selectedTeamFilter, setSelectedTeamFilter] = useState<string>("all");

  // Fetch players with team information
  const { data: playersWithTeams, isLoading: playersLoading } = useQuery<{
    players: any;
    availableTeams: string[];
  }>({
    queryKey: ["/api/teams", selectedTeam?.id, "players-with-teams"],
    enabled: !!selectedTeam?.id && !!user,
    retry: false,
  });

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
                      Filter by Team
                    </label>
                    <Select value={selectedTeamFilter} onValueChange={setSelectedTeamFilter}>
                      <SelectTrigger data-testid="select-team-filter">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All Teams</SelectItem>
                        {(playersWithTeams?.availableTeams || [selectedTeam?.name || 'Your Team', 'Opponents']).map((teamName) => (
                          <SelectItem key={teamName} value={teamName}>
                            {teamName}
                          </SelectItem>
                        ))}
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