import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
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

// Helper function to get recent outcomes for a specific batter-pitcher matchup
const getRecentOutcomes = (batter: string, pitcher: string, pitchSequences: any) => {
  if (!pitchSequences) return [];
  
  const allSequences = [
    ...(pitchSequences.teamHitters || []),
    ...(pitchSequences.teamPitchers || [])
  ];
  
  return allSequences
    .filter(seq => seq.batter === batter && seq.pitcher === pitcher)
    .map(seq => seq.result)
    .filter(result => result && result !== null)
    .slice(-3); // Show last 3 outcomes
};

export default function BullpenReports() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { selectedTeam } = useTeam();
  const [location] = useLocation();
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");
  const [viewMode, setViewMode] = useState<"team" | "opponent">("team");

  // Check for session parameter in URL
  useEffect(() => {
    const urlParams = new URLSearchParams(location.split('?')[1] || '');
    const sessionParam = urlParams.get('session');
    if (sessionParam) {
      setSelectedSessionId(sessionParam);
    }
  }, [location]);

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

  const { data: practiceSessions, isLoading: sessionsLoading } = useQuery<Array<{
    id: string;
    teamId: string;
    title: string;
    description: string | null;
    sessionDate: string;
    status: string;
    participants: any;
    createdAt: string;
  }>>({
    queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  const { data: players } = useQuery<Array<{ id: string; playerId: string | null; playerName: string | null; position: string | null }>>({
    queryKey: ["/api/teams", selectedTeam?.id, "players"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  const { data: sessionStats, isLoading: statsLoading } = useQuery<{
    totalPitches: number;
    pitchTypeBreakdown: Record<string, number>;
    strikePercentage: number;
    qualityBreakdown?: Record<string, number>;
  }>({
    queryKey: ["/api/practice-sessions", selectedSessionId, "stats"],
    enabled: !!selectedSessionId,
    retry: false,
  });

  // Get practice pitches for detailed analysis
  const { data: practicePitches } = useQuery<Array<{
    id: string;
    practiceAtBatId: string;
    pitchType: string;
    velocity: number | null;
    location: string;
    umpireCall: string;
    quality: string | null;
    createdAt: string;
  }>>({
    queryKey: ["/api/practice-sessions", selectedSessionId, "pitches"],
    enabled: !!selectedSessionId,
    retry: false,
  });

  // Get practice at-bats for pitcher/batter context
  const { data: practiceAtBats } = useQuery<Array<{
    id: string;
    practiceSessionId: string;
    batterId: string | null;
    batterName: string | null;
    pitcherId: string | null;
    pitcherName: string | null;
    result: string | null;
    createdAt: string;
  }>>({
    queryKey: ["/api/practice-sessions", selectedSessionId, "at-bats"],
    enabled: !!selectedSessionId,
    retry: false,
  });

  const completedSessions = practiceSessions?.filter(session => session.status === "completed") || [];

  // Helper function to get player name from ID
  const getPlayerName = (playerId: string) => {
    // First try to find in team players by playerId or id field
    const player = players?.find(p => p.playerId === playerId || p.id === playerId);
    if (player && player.playerName) {
      return player.playerName;
    }
    
    // Return the original value if it's already a readable name
    return playerId;
  };

  const downloadExcel = async () => {
    if (!selectedSessionId || !sessionStats) {
      toast({
        title: "Error",
        description: "Please select a practice session first",
        variant: "destructive",
      });
      return;
    }

    try {
      // Create CSV content
      const csvContent = generateSessionReportCSV(sessionStats, selectedSessionId);
      
      // Create and download file
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `bullpen-report-${selectedSessionId}.csv`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast({
        title: "Success",
        description: "Bullpen report downloaded successfully",
      });
    } catch (error) {
      toast({
        title: "Error",
        description: "Failed to download report",
        variant: "destructive",
      });
    }
  };

  const generateSessionReportCSV = (stats: any, sessionId: string) => {
    const selectedSession = completedSessions.find(s => s.id === sessionId);
    const csv = [
      // Header
      `Bullpen Report - ${selectedSession?.title || 'Practice Session'}${selectedTeam?.id ? ` (${selectedTeam.name})` : ''}`,
      `Date: ${selectedSession ? new Date(selectedSession.sessionDate).toLocaleDateString() : 'Unknown'}`,
      `Description: ${selectedSession?.description || 'N/A'}`,
      '',
      'PRACTICE STATISTICS',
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
      'Batter,Pitcher,Result,Pitch Sequence',
      ...(stats.pitchSequences?.teamHitters ? stats.pitchSequences.teamHitters.map((atBat: any) => {
        const sequence = atBat.pitches.map((p: any) => `${p.pitchType}(${p.umpireCall})`).join(' → ');
        return `${getPlayerName(atBat.batter)},${getPlayerName(atBat.pitcher)},${atBat.result || 'Unknown'},${sequence}`;
      }) : ['No team hitter sequences available']),
      '',
      'TEAM PITCHER SEQUENCES',
      'Pitcher,Batter,Result,Pitch Sequence',
      ...(stats.pitchSequences?.teamPitchers ? stats.pitchSequences.teamPitchers.map((atBat: any) => {
        const sequence = atBat.pitches.map((p: any) => `${p.pitchType}(${p.umpireCall})`).join(' → ');
        return `${getPlayerName(atBat.pitcher)},${getPlayerName(atBat.batter)},${atBat.result || 'Unknown'},${sequence}`;
      }) : ['No team pitcher sequences available'])
    ];
    
    return csv.join('\n');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-dumbbell animate-spin text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading bullpen reports...</p>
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
              <p className="text-gray-600 mb-6">Create your first team to view bullpen reports.</p>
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
                <h1 className="text-3xl font-bold text-gray-900 mb-2" data-testid="text-bullpen-reports-title">Bullpen Reports</h1>
                <p className="text-gray-600">Analyze completed practice sessions and export detailed statistics</p>
              </div>
            </div>

            <div className="grid gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Select Practice Session for Analysis</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-4 items-end">
                    <div className="flex-1">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Completed Practice Sessions
                      </label>
                      <Select value={selectedSessionId} onValueChange={setSelectedSessionId}>
                        <SelectTrigger data-testid="select-practice-session">
                          <SelectValue placeholder="Choose a completed practice session" />
                        </SelectTrigger>
                        <SelectContent>
                          {completedSessions.length === 0 ? (
                            <SelectItem value="no-sessions" disabled>No completed practice sessions available</SelectItem>
                          ) : (
                            completedSessions.map((session) => (
                              <SelectItem key={session.id} value={session.id}>
                                {session.title} - {new Date(session.sessionDate).toLocaleDateString()}
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                    {selectedSessionId && (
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
                            <SelectItem value="opponent">Practice Partners</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                    <Button
                      onClick={downloadExcel}
                      disabled={!selectedSessionId || statsLoading}
                      className="bg-baseball-green-600 hover:bg-baseball-green-700"
                      data-testid="button-download-report"
                    >
                      <i className="fas fa-download mr-2"></i>
                      Download CSV Report
                    </Button>
                  </div>
                </CardContent>
              </Card>

              {selectedSessionId && sessionStats && (
                <>
                  {/* Practice Insights Section */}
                  {sessionStats.pitchSequences && (sessionStats.pitchSequences.teamPitchers?.length > 0 || sessionStats.pitchSequences.teamHitters?.length > 0) && (
                    <Card className="mb-6">
                      <CardHeader>
                        <CardTitle>
                          <i className="fas fa-brain mr-2 text-blue-600"></i>
                          Practice Insights & Trends
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {(() => {
                          // Separate team and practice partner data for distinct analysis
                          const teamPitcherSequences = sessionStats.pitchSequences?.teamPitchers || [];
                          const teamHitterSequences = sessionStats.pitchSequences?.teamHitters || [];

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
                            const firstPitchTotals: Record<string, number> = {};
                            const velocityData: number[] = [];
                            const pitchesPerAtBat: number[] = [];
                            const countStrategies: Record<string, Record<string, number>> = { 
                              '0-0': {}, '0-1': {}, '0-2': {}, '1-0': {}, '1-1': {}, '1-2': {}, '2-0': {}, '2-1': {}, '2-2': {}, '3-0': {}, '3-1': {}, '3-2': {} 
                            };

                            sequences.forEach(atBat => {
                              // First pitch analysis
                              if (atBat.pitches.length > 0) {
                                const firstPitch = atBat.pitches[0];
                                firstPitchTotals[firstPitch.pitchType] = (firstPitchTotals[firstPitch.pitchType] || 0) + 1;
                              }
                              
                              // Velocity analysis
                              atBat.pitches.forEach(pitch => {
                                if (pitch.velocity) velocityData.push(pitch.velocity);
                              });
                              
                              // Pitches per at-bat
                              pitchesPerAtBat.push(atBat.pitches.length);
                              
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
                                else if (pitch.umpireCall === 'strike' || pitch.umpireCall === 'foul') strikes++;
                                else if (pitch.umpireCall === 'in_play') break;
                              }
                            });

                            // Calculate insights for this group
                            const insights = [];

                            // First-pitch tendency insight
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

                            // Average velocity insight
                            if (velocityData.length > 0) {
                              const avgVelocity = velocityData.reduce((a, b) => a + b, 0) / velocityData.length;
                              const maxVelocity = Math.max(...velocityData);
                              const minVelocity = Math.min(...velocityData);
                              
                              insights.push({
                                type: 'velocity',
                                title: 'Velocity Analysis',
                                content: `Average: ${avgVelocity.toFixed(1)} mph (Range: ${minVelocity.toFixed(1)}-${maxVelocity.toFixed(1)} mph)`,
                                icon: 'fas fa-tachometer-alt',
                                color: 'text-green-600'
                              });
                            }

                            // Efficiency insight
                            if (pitchesPerAtBat.length > 0) {
                              const avgPitches = pitchesPerAtBat.reduce((a, b) => a + b, 0) / pitchesPerAtBat.length;
                              
                              insights.push({
                                type: 'efficiency',
                                title: 'Practice Efficiency',
                                content: `Average ${avgPitches.toFixed(1)} pitches per at-bat`,
                                icon: 'fas fa-stopwatch',
                                color: avgPitches <= 4 ? 'text-green-600' : avgPitches <= 6 ? 'text-yellow-600' : 'text-red-600'
                              });
                            }

                            // Count-specific strategy insight
                            const twoStrikeCounts = ['0-2', '1-2', '2-2', '3-2'];
                            const twoStrikePitches: Record<string, number> = {};
                            
                            twoStrikeCounts.forEach(count => {
                              if (countStrategies[count]) {
                                Object.entries(countStrategies[count]).forEach(([pitchType, pitchCount]) => {
                                  twoStrikePitches[pitchType] = (twoStrikePitches[pitchType] || 0) + pitchCount;
                                });
                              }
                            });

                            const favoredTwoStrikePitch = Object.entries(twoStrikePitches)
                              .sort(([,a], [,b]) => (b as number) - (a as number))[0];

                            if (favoredTwoStrikePitch && Object.values(twoStrikePitches).reduce((a, b) => a + b, 0) >= 3) {
                              const percentage = Math.round((favoredTwoStrikePitch[1] / Object.values(twoStrikePitches).reduce((a, b) => a + b, 0)) * 100);
                              insights.push({
                                type: 'strategy',
                                title: 'Two-Strike Strategy',
                                content: `${percentage}% ${favoredTwoStrikePitch[0]}s in two-strike counts`,
                                icon: 'fas fa-chess-pawn',
                                color: 'text-purple-600'
                              });
                            }

                            return insights;
                          };

                          // Analyze both team perspectives
                          const teamInsights = teamPitcherSequences.length > 0 ? analyzeSequences(teamPitcherSequences, "Pitching") : [];
                          const hittingInsights = teamHitterSequences.length > 0 ? analyzeSequences(teamHitterSequences, "Hitting") : [];

                          const allInsights = [
                            ...teamInsights.map(insight => ({ ...insight, perspective: 'Pitching' })),
                            ...hittingInsights.map(insight => ({ ...insight, perspective: 'Hitting' }))
                          ];

                          if (allInsights.length === 0) {
                            return (
                              <div className="text-center py-8 text-gray-500">
                                <i className="fas fa-chart-line text-3xl mb-2"></i>
                                <p>Insufficient data for meaningful insights analysis.</p>
                              </div>
                            );
                          }

                          return (
                            <div className="grid md:grid-cols-2 gap-4">
                              {allInsights.map((insight, index) => (
                                <div
                                  key={index}
                                  className="p-4 bg-gray-50 rounded-lg border-l-4 border-blue-500"
                                >
                                  <div className="flex items-start space-x-3">
                                    <i className={`${insight.icon} ${insight.color} text-lg mt-0.5 flex-shrink-0`}></i>
                                    <div className="flex-1 min-w-0">
                                      <div className="flex items-center justify-between mb-1">
                                        <h4 className="text-sm font-semibold text-gray-900">{insight.title}</h4>
                                        <span className="text-xs font-medium text-gray-500 bg-gray-200 px-2 py-1 rounded">
                                          {insight.perspective}
                                        </span>
                                      </div>
                                      <p className="text-sm text-gray-700">{insight.content}</p>
                                    </div>
                                  </div>
                                </div>
                              ))}
                            </div>
                          );
                        })()}
                      </CardContent>
                    </Card>
                  )}

                  {/* Individual Pitcher Breakdowns */}
                  {practicePitches && practiceAtBats && practicePitches.length > 0 && (() => {
                    // Group pitchers and calculate individual stats
                    const pitcherStats: Record<string, {
                      totalPitches: number;
                      strikes: number;
                      balls: number;
                      fouls: number;
                      firstPitchStrikes: number;
                      totalAtBats: number;
                      pitchTypes: Record<string, number>;
                      velocities: number[];
                      atBats: Array<{
                        batter: string;
                        result: string;
                        pitches: any[];
                      }>;
                    }> = {};

                    // Create a map of at-bats for quick lookup
                    const atBatMap: Record<string, any> = {};
                    practiceAtBats.forEach(atBat => {
                      atBatMap[atBat.id] = atBat;
                    });

                    // Group pitches by at-bat and then by pitcher
                    const pitchesByAtBat: Record<string, any[]> = {};
                    practicePitches.forEach(pitch => {
                      if (!pitchesByAtBat[pitch.practiceAtBatId]) {
                        pitchesByAtBat[pitch.practiceAtBatId] = [];
                      }
                      pitchesByAtBat[pitch.practiceAtBatId].push(pitch);
                    });

                    // Calculate stats for each pitcher
                    Object.entries(pitchesByAtBat).forEach(([atBatId, pitches]) => {
                      const atBat = atBatMap[atBatId];
                      if (!atBat) return;

                      const pitcherName = atBat.pitcherName || getPlayerName(atBat.pitcherId) || 'Unknown Pitcher';
                      const batterName = atBat.batterName || getPlayerName(atBat.batterId) || 'Unknown Batter';
                      
                      if (!pitcherStats[pitcherName]) {
                        pitcherStats[pitcherName] = {
                          totalPitches: 0,
                          strikes: 0,
                          balls: 0,
                          fouls: 0,
                          firstPitchStrikes: 0,
                          totalAtBats: 0,
                          pitchTypes: {},
                          velocities: [],
                          atBats: []
                        };
                      }

                      const stats = pitcherStats[pitcherName];
                      stats.totalAtBats++;
                      stats.atBats.push({
                        batter: batterName,
                        result: atBat.result || 'In Progress',
                        pitches: pitches
                      });

                      // Analyze each pitch
                      pitches.forEach((pitch, index) => {
                        stats.totalPitches++;
                        
                        // Count pitch types
                        stats.pitchTypes[pitch.pitchType] = (stats.pitchTypes[pitch.pitchType] || 0) + 1;
                        
                        // Count strikes/balls/fouls
                        if (pitch.umpireCall === 'strike') stats.strikes++;
                        else if (pitch.umpireCall === 'ball') stats.balls++;
                        else if (pitch.umpireCall === 'foul') stats.fouls++;
                        
                        // First pitch strikes
                        if (index === 0 && (pitch.umpireCall === 'strike' || pitch.umpireCall === 'foul')) {
                          stats.firstPitchStrikes++;
                        }
                        
                        // Velocity data
                        if (pitch.velocity) stats.velocities.push(pitch.velocity);
                      });
                    });

                    const pitchers = Object.keys(pitcherStats);
                    
                    if (pitchers.length === 0) return null;

                    return (
                      <>
                        {/* Overall Session Summary */}
                        <Card className="mb-6">
                          <CardHeader>
                            <CardTitle>
                              <i className="fas fa-dumbbell mr-2 text-orange-600"></i>
                              Practice Session Summary
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="grid md:grid-cols-4 gap-4">
                              <div className="text-center p-4 bg-blue-50 rounded-lg">
                                <div className="text-2xl font-bold text-blue-600">{sessionStats.totalPitches || 0}</div>
                                <div className="text-sm text-gray-600">Total Pitches</div>
                              </div>
                              <div className="text-center p-4 bg-green-50 rounded-lg">
                                <div className="text-2xl font-bold text-green-600">
                                  {sessionStats.strikePercentage ? Math.round(sessionStats.strikePercentage) : 0}%
                                </div>
                                <div className="text-sm text-gray-600">Strike Percentage</div>
                              </div>
                              <div className="text-center p-4 bg-purple-50 rounded-lg">
                                <div className="text-2xl font-bold text-purple-600">
                                  {sessionStats.firstPitchStrikePercentage ? Math.round(sessionStats.firstPitchStrikePercentage) : 0}%
                                </div>
                                <div className="text-sm text-gray-600">First Pitch Strike %</div>
                              </div>
                              <div className="text-center p-4 bg-orange-50 rounded-lg">
                                <div className="text-2xl font-bold text-orange-600">{pitchers.length}</div>
                                <div className="text-sm text-gray-600">Pitchers</div>
                              </div>
                            </div>
                          </CardContent>
                        </Card>

                        {/* Individual Pitcher Cards */}
                        <div className="space-y-6 mb-6">
                          <h2 className="text-2xl font-bold text-gray-900 flex items-center">
                            <i className="fas fa-user-circle mr-3 text-blue-600"></i>
                            Individual Pitcher Breakdowns
                          </h2>
                          
                          {pitchers.map(pitcherName => {
                            const stats = pitcherStats[pitcherName];
                            const strikePercentage = stats.totalPitches > 0 ? Math.round(((stats.strikes + stats.fouls) / stats.totalPitches) * 100) : 0;
                            const firstPitchStrikePercentage = stats.totalAtBats > 0 ? Math.round((stats.firstPitchStrikes / stats.totalAtBats) * 100) : 0;
                            const avgVelocity = stats.velocities.length > 0 ? (stats.velocities.reduce((a, b) => a + b, 0) / stats.velocities.length).toFixed(1) : 'N/A';
                            const maxVelocity = stats.velocities.length > 0 ? Math.max(...stats.velocities).toFixed(1) : 'N/A';
                            
                            return (
                              <Card key={pitcherName} className="border-l-4 border-blue-500">
                                <CardHeader>
                                  <CardTitle className="flex items-center justify-between">
                                    <div className="flex items-center">
                                      <i className="fas fa-baseball-ball mr-3 text-blue-600"></i>
                                      <span className="text-xl">{pitcherName}</span>
                                    </div>
                                    <Badge variant="outline" className="text-blue-600 border-blue-300">
                                      {stats.totalAtBats} At-Bats
                                    </Badge>
                                  </CardTitle>
                                </CardHeader>
                                <CardContent>
                                  {/* Pitcher Stats Grid */}
                                  <div className="grid md:grid-cols-5 gap-4 mb-6">
                                    <div className="text-center p-3 bg-blue-50 rounded-lg">
                                      <div className="text-xl font-bold text-blue-600">{stats.totalPitches}</div>
                                      <div className="text-xs text-gray-600">Total Pitches</div>
                                    </div>
                                    <div className="text-center p-3 bg-green-50 rounded-lg">
                                      <div className="text-xl font-bold text-green-600">{strikePercentage}%</div>
                                      <div className="text-xs text-gray-600">Strike %</div>
                                    </div>
                                    <div className="text-center p-3 bg-purple-50 rounded-lg">
                                      <div className="text-xl font-bold text-purple-600">{firstPitchStrikePercentage}%</div>
                                      <div className="text-xs text-gray-600">1st Pitch Strike %</div>
                                    </div>
                                    <div className="text-center p-3 bg-orange-50 rounded-lg">
                                      <div className="text-xl font-bold text-orange-600">{avgVelocity}</div>
                                      <div className="text-xs text-gray-600">Avg Velocity</div>
                                    </div>
                                    <div className="text-center p-3 bg-red-50 rounded-lg">
                                      <div className="text-xl font-bold text-red-600">{maxVelocity}</div>
                                      <div className="text-xs text-gray-600">Max Velocity</div>
                                    </div>
                                  </div>

                                  {/* Pitch Type Breakdown */}
                                  {Object.keys(stats.pitchTypes).length > 0 && (
                                    <div className="mb-6">
                                      <h4 className="text-lg font-semibold mb-3 flex items-center">
                                        <i className="fas fa-chart-pie mr-2 text-gray-600"></i>
                                        Pitch Type Usage
                                      </h4>
                                      <div className="grid md:grid-cols-4 gap-3">
                                        {Object.entries(stats.pitchTypes)
                                          .sort(([,a], [,b]) => (b as number) - (a as number))
                                          .map(([type, count]) => {
                                            const percentage = Math.round((count / stats.totalPitches) * 100);
                                            return (
                                              <div key={type} className="flex items-center justify-between p-2 bg-gray-50 rounded text-sm">
                                                <span className="font-medium capitalize">{type}</span>
                                                <div className="text-right">
                                                  <div className="font-bold text-gray-700">{percentage}%</div>
                                                  <div className="text-xs text-gray-500">({count})</div>
                                                </div>
                                              </div>
                                            );
                                          })}
                                      </div>
                                    </div>
                                  )}

                                  {/* Recent At-Bats */}
                                  <div>
                                    <h4 className="text-lg font-semibold mb-3 flex items-center">
                                      <i className="fas fa-history mr-2 text-gray-600"></i>
                                      Recent At-Bats
                                    </h4>
                                    <div className="space-y-2 max-h-64 overflow-y-auto">
                                      {stats.atBats.slice(-5).reverse().map((atBat, index) => (
                                        <div key={index} className="p-3 bg-gray-50 rounded-lg border-l-4 border-blue-300">
                                          <div className="flex justify-between items-start mb-2">
                                            <div className="font-medium text-gray-700">vs {atBat.batter}</div>
                                            <span className={`px-2 py-1 rounded text-xs font-medium ${getOutcomeColor(atBat.result)} bg-white`}>
                                              {formatOutcome(atBat.result)}
                                            </span>
                                          </div>
                                          <div className="flex flex-wrap gap-1">
                                            {atBat.pitches.map((pitch, pitchIndex) => (
                                              <span
                                                key={pitchIndex}
                                                className={`px-2 py-1 rounded text-xs font-mono ${
                                                  pitch.umpireCall === 'strike' || pitch.umpireCall === 'foul'
                                                    ? 'bg-red-100 text-red-700'
                                                    : pitch.umpireCall === 'ball'
                                                    ? 'bg-blue-100 text-blue-700'
                                                    : 'bg-yellow-100 text-yellow-700'
                                                }`}
                                              >
                                                {pitch.pitchType}
                                                {pitch.velocity && ` ${pitch.velocity}`}
                                              </span>
                                            ))}
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                </CardContent>
                              </Card>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}

                  {/* Strike Zone Analysis */}
                  {sessionStats.strikeZoneData && sessionStats.strikeZoneData.length > 0 && (
                    <Card className="mb-6">
                      <CardHeader>
                        <CardTitle>
                          <i className="fas fa-bullseye mr-2 text-red-600"></i>
                          Strike Zone Analysis (Session Overview)
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="grid md:grid-cols-3 gap-4">
                          {sessionStats.strikeZoneData.map((zone) => (
                            <div key={zone.zone} className="text-center p-4 bg-red-50 rounded-lg">
                              <div className="text-xl font-bold text-red-600">{zone.count}</div>
                              <div className="text-sm text-gray-600">Zone {zone.zone}</div>
                            </div>
                          ))}
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Hitter vs Pitcher Matchups */}
                  {sessionStats.hitterVsPitcherStats && sessionStats.hitterVsPitcherStats.length > 0 && (
                    <Card className="mb-6">
                      <CardHeader>
                        <CardTitle>
                          <i className="fas fa-users mr-2 text-indigo-600"></i>
                          Practice Partner Matchups
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm">
                            <thead>
                              <tr className="border-b">
                                <th className="text-left py-2">Batter</th>
                                <th className="text-left py-2">Pitcher</th>
                                <th className="text-center py-2">At Bats</th>
                                <th className="text-center py-2">Hits</th>
                                <th className="text-center py-2">K's</th>
                                <th className="text-center py-2">BB's</th>
                                <th className="text-center py-2">Total Pitches</th>
                                <th className="text-center py-2">Strike %</th>
                                <th className="text-center py-2">Avg</th>
                                <th className="text-center py-2">Recent</th>
                              </tr>
                            </thead>
                            <tbody>
                              {sessionStats.hitterVsPitcherStats.map((matchup, index) => {
                                const battingAvg = matchup.atBats > 0 ? (matchup.hits / matchup.atBats).toFixed(3) : '.000';
                                const strikePercentage = matchup.totalPitches > 0 ? Math.round((matchup.strikes / matchup.totalPitches) * 100) : 0;
                                const recentOutcomes = getRecentOutcomes(matchup.batter, matchup.pitcher, sessionStats.pitchSequences);
                                
                                return (
                                  <tr key={index} className="border-b hover:bg-gray-50">
                                    <td className="py-2 font-medium">{getPlayerName(matchup.batter)}</td>
                                    <td className="py-2 font-medium">{getPlayerName(matchup.pitcher)}</td>
                                    <td className="text-center py-2">{matchup.atBats}</td>
                                    <td className="text-center py-2">{matchup.hits}</td>
                                    <td className="text-center py-2">{matchup.strikeouts}</td>
                                    <td className="text-center py-2">{matchup.walks}</td>
                                    <td className="text-center py-2">{matchup.totalPitches}</td>
                                    <td className="text-center py-2">{strikePercentage}%</td>
                                    <td className="text-center py-2 font-mono">{battingAvg}</td>
                                    <td className="text-center py-2">
                                      <div className="flex justify-center space-x-1">
                                        {recentOutcomes.map((outcome, idx) => (
                                          <span
                                            key={idx}
                                            className={`px-1 py-0.5 text-xs rounded ${getOutcomeColor(outcome)} bg-gray-100`}
                                          >
                                            {formatOutcome(outcome)}
                                          </span>
                                        ))}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </CardContent>
                    </Card>
                  )}

                  {/* Pitch Sequences */}
                  {sessionStats.pitchSequences && (
                    <div className="grid md:grid-cols-2 gap-6">
                      {/* Team Hitters */}
                      {sessionStats.pitchSequences.teamHitters && sessionStats.pitchSequences.teamHitters.length > 0 && (
                        <Card>
                          <CardHeader>
                            <CardTitle>
                              <i className="fas fa-baseball-ball mr-2 text-green-600"></i>
                              Team Hitter Practice Sequences
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="space-y-3 max-h-96 overflow-y-auto">
                              {sessionStats.pitchSequences.teamHitters.map((atBat, index) => (
                                <div key={index} className="p-3 bg-green-50 rounded-lg border-l-4 border-green-500">
                                  <div className="flex justify-between items-start mb-2">
                                    <div>
                                      <div className="font-semibold text-green-700">
                                        {getPlayerName(atBat.batter)} vs {getPlayerName(atBat.pitcher)}
                                      </div>
                                    </div>
                                    <span className={`px-2 py-1 rounded text-xs font-medium ${getOutcomeColor(atBat.result)} bg-white`}>
                                      {formatOutcome(atBat.result)}
                                    </span>
                                  </div>
                                  <div className="text-sm text-gray-600">
                                    <strong>Pitch Sequence:</strong>
                                  </div>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {atBat.pitches.map((pitch, pitchIndex) => (
                                      <span
                                        key={pitchIndex}
                                        className={`px-2 py-1 rounded text-xs font-mono ${
                                          pitch.umpireCall === 'strike' || pitch.umpireCall === 'foul'
                                            ? 'bg-red-100 text-red-700'
                                            : pitch.umpireCall === 'ball'
                                            ? 'bg-blue-100 text-blue-700'
                                            : 'bg-yellow-100 text-yellow-700'
                                        }`}
                                      >
                                        {pitch.pitchType} ({pitch.umpireCall})
                                        {pitch.velocity && ` ${pitch.velocity}mph`}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      )}

                      {/* Team Pitchers */}
                      {sessionStats.pitchSequences.teamPitchers && sessionStats.pitchSequences.teamPitchers.length > 0 && (
                        <Card>
                          <CardHeader>
                            <CardTitle>
                              <i className="fas fa-baseball-ball mr-2 text-blue-600"></i>
                              Team Pitcher Practice Sequences
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <div className="space-y-3 max-h-96 overflow-y-auto">
                              {sessionStats.pitchSequences.teamPitchers.map((atBat, index) => (
                                <div key={index} className="p-3 bg-blue-50 rounded-lg border-l-4 border-blue-500">
                                  <div className="flex justify-between items-start mb-2">
                                    <div>
                                      <div className="font-semibold text-blue-700">
                                        {getPlayerName(atBat.pitcher)} vs {getPlayerName(atBat.batter)}
                                      </div>
                                    </div>
                                    <span className={`px-2 py-1 rounded text-xs font-medium ${getOutcomeColor(atBat.result)} bg-white`}>
                                      {formatOutcome(atBat.result)}
                                    </span>
                                  </div>
                                  <div className="text-sm text-gray-600">
                                    <strong>Pitch Sequence:</strong>
                                  </div>
                                  <div className="flex flex-wrap gap-1 mt-1">
                                    {atBat.pitches.map((pitch, pitchIndex) => (
                                      <span
                                        key={pitchIndex}
                                        className={`px-2 py-1 rounded text-xs font-mono ${
                                          pitch.umpireCall === 'strike' || pitch.umpireCall === 'foul'
                                            ? 'bg-red-100 text-red-700'
                                            : pitch.umpireCall === 'ball'
                                            ? 'bg-blue-100 text-blue-700'
                                            : 'bg-yellow-100 text-yellow-700'
                                        }`}
                                      >
                                        {pitch.pitchType} ({pitch.umpireCall})
                                        {pitch.velocity && ` ${pitch.velocity}mph`}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  )}
                </>
              )}

              {!selectedSessionId && (
                <Card>
                  <CardContent className="text-center py-12">
                    <i className="fas fa-dumbbell text-6xl text-gray-300 mb-4"></i>
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">Select a Practice Session</h3>
                    <p className="text-gray-500">Choose a completed practice session from the dropdown above to view detailed analytics and insights.</p>
                  </CardContent>
                </Card>
              )}

              {selectedSessionId && statsLoading && (
                <Card>
                  <CardContent className="text-center py-12">
                    <i className="fas fa-spinner fa-spin text-4xl text-baseball-green-600 mb-4"></i>
                    <p className="text-gray-600">Loading practice session statistics...</p>
                  </CardContent>
                </Card>
              )}

              {selectedSessionId && !statsLoading && !sessionStats && (
                <Card>
                  <CardContent className="text-center py-12">
                    <i className="fas fa-exclamation-triangle text-6xl text-yellow-500 mb-4"></i>
                    <h3 className="text-xl font-semibold text-gray-700 mb-2">No Data Available</h3>
                    <p className="text-gray-500">No statistics found for this practice session. Make sure the session has recorded pitch data.</p>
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