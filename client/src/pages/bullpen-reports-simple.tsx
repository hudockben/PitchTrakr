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
    if (!playerId) return "Unknown Player";
    const player = players?.find(p => p.playerId === playerId || p.id === playerId);
    if (player && player.playerName) {
      return player.playerName;
    }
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
      const selectedSession = completedSessions.find(s => s.id === selectedSessionId);
      const csv = [
        `Bullpen Report - ${selectedSession?.title || 'Practice Session'}${selectedTeam?.id ? ` (${selectedTeam.name})` : ''}`,
        `Date: ${selectedSession ? new Date(selectedSession.sessionDate).toLocaleDateString() : 'Unknown'}`,
        `Description: ${selectedSession?.description || 'N/A'}`,
        '',
        'PRACTICE STATISTICS',
        `Total Pitches,${sessionStats.totalPitches || 0}`,
        `Strike Percentage,${sessionStats.strikePercentage ? Math.round(sessionStats.strikePercentage) : 0}%`,
        '',
        'PITCH TYPE BREAKDOWN',
        ...(sessionStats.pitchTypeBreakdown ? Object.entries(sessionStats.pitchTypeBreakdown).map(([type, pct]) => 
          `${type.charAt(0).toUpperCase() + type.slice(1)},${pct}%`
        ) : ['No pitch data available']),
      ];
      
      const csvContent = csv.join('\n');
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
                  {sessionStats && sessionStats.totalPitches > 0 && (
                    <Card className="mb-6">
                      <CardHeader>
                        <CardTitle>
                          <i className="fas fa-brain mr-2 text-blue-600"></i>
                          Practice Insights & Trends
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {(() => {
                          if (!sessionStats || sessionStats.totalPitches === 0) {
                            return (
                              <div className="text-center py-8 text-gray-500">
                                <i className="fas fa-chart-line text-3xl mb-2"></i>
                                <p>No pitch data available for insights analysis.</p>
                              </div>
                            );
                          }

                          // Generate simple insights from the available data
                          const insights = [];
                          
                          // Pitch type insights
                          if (sessionStats.pitchTypeBreakdown && Object.keys(sessionStats.pitchTypeBreakdown).length > 0) {
                            const mostUsedPitch = Object.entries(sessionStats.pitchTypeBreakdown)
                              .sort(([,a], [,b]) => (b as number) - (a as number))[0];
                            
                            if (mostUsedPitch) {
                              insights.push({
                                icon: 'fas fa-bullseye',
                                color: 'text-orange-600',
                                title: 'Most Used Pitch',
                                content: `${mostUsedPitch[1]}% of pitches were ${mostUsedPitch[0]}s`
                              });
                            }
                          }
                          
                          // Strike percentage insight
                          if (sessionStats.strikePercentage) {
                            const strikePercentage = Math.round(sessionStats.strikePercentage);
                            insights.push({
                              icon: 'fas fa-target',
                              color: strikePercentage >= 65 ? 'text-green-600' : strikePercentage >= 55 ? 'text-yellow-600' : 'text-red-600',
                              title: 'Strike Zone Command',
                              content: `${strikePercentage}% strike rate ${strikePercentage >= 65 ? '(Excellent)' : strikePercentage >= 55 ? '(Good)' : '(Needs Work)'}`
                            });
                          }
                          
                          // Quality insights
                          if (sessionStats.qualityBreakdown && Object.keys(sessionStats.qualityBreakdown).length > 0) {
                            const excellent = sessionStats.qualityBreakdown.excellent || 0;
                            const total = Object.values(sessionStats.qualityBreakdown).reduce((a, b) => a + b, 0);
                            if (total > 0) {
                              const excellentPercentage = Math.round((excellent / total) * 100);
                              insights.push({
                                icon: 'fas fa-star',
                                color: 'text-purple-600',
                                title: 'Pitch Quality',
                                content: `${excellentPercentage}% of pitches rated as excellent`
                              });
                            }
                          }
                          
                          // Total pitches insight
                          insights.push({
                            icon: 'fas fa-chart-bar',
                            color: 'text-blue-600',
                            title: 'Volume',
                            content: `${sessionStats.totalPitches} total pitches thrown in practice`
                          });

                          return (
                            <div className="grid md:grid-cols-2 gap-4">
                              {insights.map((insight, index) => (
                                <div
                                  key={index}
                                  className="p-4 bg-gray-50 rounded-lg border-l-4 border-blue-500"
                                >
                                  <div className="flex items-start space-x-3">
                                    <i className={`${insight.icon} ${insight.color} text-lg mt-0.5 flex-shrink-0`}></i>
                                    <div className="flex-1 min-w-0">
                                      <h4 className="text-sm font-semibold text-gray-900 mb-1">{insight.title}</h4>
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

                  {/* Practice Summary Card */}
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
                            {sessionStats.pitchTypeBreakdown ? Object.keys(sessionStats.pitchTypeBreakdown).length : 0}
                          </div>
                          <div className="text-sm text-gray-600">Pitch Types Used</div>
                        </div>
                        <div className="text-center p-4 bg-orange-50 rounded-lg">
                          <div className="text-2xl font-bold text-orange-600">
                            {sessionStats.qualityBreakdown ? Object.values(sessionStats.qualityBreakdown).reduce((a, b) => a + b, 0) : 0}
                          </div>
                          <div className="text-sm text-gray-600">Quality Ratings</div>
                        </div>
                      </div>

                      {sessionStats.pitchTypeBreakdown && Object.keys(sessionStats.pitchTypeBreakdown).length > 0 && (
                        <div className="mt-6">
                          <h4 className="text-lg font-semibold mb-3">Pitch Type Breakdown</h4>
                          <div className="grid md:grid-cols-3 gap-3">
                            {Object.entries(sessionStats.pitchTypeBreakdown).map(([type, percentage]) => (
                              <div key={type} className="flex items-center justify-between p-3 bg-gray-50 rounded">
                                <span className="font-medium capitalize">{type}</span>
                                <span className="font-bold text-gray-700">{percentage}%</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {sessionStats.qualityBreakdown && Object.keys(sessionStats.qualityBreakdown).length > 0 && (
                        <div className="mt-6">
                          <h4 className="text-lg font-semibold mb-3">Pitch Quality Breakdown</h4>
                          <div className="grid md:grid-cols-4 gap-3">
                            {Object.entries(sessionStats.qualityBreakdown).map(([quality, count]) => (
                              <div key={quality} className="text-center p-3 bg-gray-50 rounded">
                                <div className="text-xl font-bold text-gray-700">{count}</div>
                                <div className="text-sm text-gray-600 capitalize">{quality}</div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Individual Pitcher Breakdown */}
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
                      qualityRatings: Record<string, number>;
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
                          qualityRatings: {}
                        };
                      }

                      const stats = pitcherStats[pitcherName];
                      stats.totalAtBats++;

                      // Analyze each pitch
                      pitches.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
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
                        
                        // Quality ratings
                        if (pitch.quality) {
                          stats.qualityRatings[pitch.quality] = (stats.qualityRatings[pitch.quality] || 0) + 1;
                        }
                      });
                    });

                    const pitchers = Object.keys(pitcherStats);
                    
                    if (pitchers.length === 0) return null;

                    return (
                      <Card className="mb-6">
                        <CardHeader>
                          <CardTitle>
                            <i className="fas fa-baseball-ball mr-2 text-green-600"></i>
                            Individual Pitcher Breakdown
                          </CardTitle>
                        </CardHeader>
                        <CardContent>
                          <div className="space-y-6">
                            {pitchers.map((pitcherName) => {
                              const stats = pitcherStats[pitcherName];
                              const strikePercentage = stats.totalPitches > 0 ? Math.round((stats.strikes + stats.fouls) / stats.totalPitches * 100) : 0;
                              const firstPitchStrikePercentage = stats.totalAtBats > 0 ? Math.round(stats.firstPitchStrikes / stats.totalAtBats * 100) : 0;
                              const avgVelocity = stats.velocities.length > 0 ? Math.round(stats.velocities.reduce((a, b) => a + b, 0) / stats.velocities.length) : 0;
                              
                              return (
                                <div key={pitcherName} className="p-6 border rounded-lg bg-gray-50">
                                  <h3 className="text-xl font-bold text-gray-900 mb-4 flex items-center">
                                    <i className="fas fa-user text-blue-600 mr-2"></i>
                                    {pitcherName}
                                  </h3>
                                  
                                  {/* Pitcher Overview Stats */}
                                  <div className="grid md:grid-cols-5 gap-4 mb-6">
                                    <div className="text-center p-3 bg-white rounded-lg shadow-sm">
                                      <div className="text-lg font-bold text-blue-600">{stats.totalPitches}</div>
                                      <div className="text-xs text-gray-600">Total Pitches</div>
                                    </div>
                                    <div className="text-center p-3 bg-white rounded-lg shadow-sm">
                                      <div className="text-lg font-bold text-green-600">{strikePercentage}%</div>
                                      <div className="text-xs text-gray-600">Strike %</div>
                                    </div>
                                    <div className="text-center p-3 bg-white rounded-lg shadow-sm">
                                      <div className="text-lg font-bold text-purple-600">{firstPitchStrikePercentage}%</div>
                                      <div className="text-xs text-gray-600">1st Pitch Strike %</div>
                                    </div>
                                    <div className="text-center p-3 bg-white rounded-lg shadow-sm">
                                      <div className="text-lg font-bold text-orange-600">{avgVelocity}{avgVelocity > 0 ? ' mph' : ''}</div>
                                      <div className="text-xs text-gray-600">Avg Velocity</div>
                                    </div>
                                    <div className="text-center p-3 bg-white rounded-lg shadow-sm">
                                      <div className="text-lg font-bold text-red-600">{stats.totalAtBats}</div>
                                      <div className="text-xs text-gray-600">At-Bats</div>
                                    </div>
                                  </div>

                                  <div className="grid md:grid-cols-2 gap-6">
                                    {/* Pitch Types */}
                                    {Object.keys(stats.pitchTypes).length > 0 && (
                                      <div>
                                        <h4 className="text-md font-semibold mb-3 text-gray-700">Pitch Types</h4>
                                        <div className="space-y-2">
                                          {Object.entries(stats.pitchTypes).map(([type, count]) => {
                                            const percentage = Math.round((count / stats.totalPitches) * 100);
                                            return (
                                              <div key={type} className="flex items-center justify-between p-2 bg-white rounded">
                                                <span className="font-medium capitalize text-sm">{type}</span>
                                                <div className="flex items-center space-x-2">
                                                  <span className="text-sm text-gray-600">{count}</span>
                                                  <span className="font-bold text-sm text-gray-700">{percentage}%</span>
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      </div>
                                    )}

                                    {/* Quality Ratings */}
                                    {Object.keys(stats.qualityRatings).length > 0 && (
                                      <div>
                                        <h4 className="text-md font-semibold mb-3 text-gray-700">Pitch Quality</h4>
                                        <div className="space-y-2">
                                          {Object.entries(stats.qualityRatings).map(([quality, count]) => (
                                            <div key={quality} className="flex items-center justify-between p-2 bg-white rounded">
                                              <span className="font-medium capitalize text-sm">{quality}</span>
                                              <span className="font-bold text-sm text-gray-700">{count}</span>
                                            </div>
                                          ))}
                                        </div>
                                      </div>
                                    )}
                                  </div>

                                  {/* Strike/Ball Breakdown */}
                                  <div className="mt-4 p-3 bg-white rounded-lg">
                                    <h4 className="text-md font-semibold mb-2 text-gray-700">Pitch Results</h4>
                                    <div className="grid grid-cols-3 gap-4 text-center">
                                      <div>
                                        <div className="text-green-600 font-bold">{stats.strikes}</div>
                                        <div className="text-xs text-gray-600">Strikes</div>
                                      </div>
                                      <div>
                                        <div className="text-yellow-600 font-bold">{stats.fouls}</div>
                                        <div className="text-xs text-gray-600">Fouls</div>
                                      </div>
                                      <div>
                                        <div className="text-red-600 font-bold">{stats.balls}</div>
                                        <div className="text-xs text-gray-600">Balls</div>
                                      </div>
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