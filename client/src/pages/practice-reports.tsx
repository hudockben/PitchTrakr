import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";

export default function PracticeReports() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { selectedTeam } = useTeam();
  const [selectedSessionId, setSelectedSessionId] = useState<string>("");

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

  // Fetch practice sessions
  const { data: practiceSessions, isLoading: sessionsLoading } = useQuery<any[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Fetch selected practice session stats
  const { data: sessionStats, isLoading: statsLoading } = useQuery<{
    totalPitches: number;
    pitchTypeBreakdown: Record<string, number>;
    strikePercentage: number;
    qualityBreakdown: Record<string, number>;
  }>({
    queryKey: [`/api/practice-sessions/${selectedSessionId}/stats`],
    enabled: !!selectedSessionId,
    retry: false,
  });

  // Fetch practice session pitches for detailed report
  const { data: sessionPitches } = useQuery<any[]>({
    queryKey: [`/api/practice-sessions/${selectedSessionId}/pitches`],
    enabled: !!selectedSessionId,
    retry: false,
  });

  // Get selected session details
  const selectedSession = practiceSessions?.find(session => session.id === selectedSessionId);

  // Calculate additional stats from pitch data
  const calculateAdvancedStats = () => {
    if (!sessionPitches || sessionPitches.length === 0) return null;

    const firstPitchStrikes = sessionPitches.filter((_, index) => 
      index === 0 || sessionPitches[index - 1]?.pitchNumber !== sessionPitches[index]?.pitchNumber - 1
    ).filter(pitch => pitch.umpireCall === 'strike' || pitch.umpireCall === 'called_strike');

    const firstPitchCount = sessionPitches.filter((_, index) => 
      index === 0 || sessionPitches[index - 1]?.pitchNumber !== sessionPitches[index]?.pitchNumber - 1
    ).length;

    const firstPitchStrikePercentage = firstPitchCount > 0 ? 
      Math.round((firstPitchStrikes.length / firstPitchCount) * 100) : 0;

    const velocityData = sessionPitches
      .filter(pitch => pitch.velocity && pitch.velocity > 0)
      .map(pitch => Number(pitch.velocity));

    const averageVelocity = velocityData.length > 0 ? 
      Math.round(velocityData.reduce((sum, vel) => sum + vel, 0) / velocityData.length) : 0;

    const maxVelocity = velocityData.length > 0 ? Math.max(...velocityData) : 0;

    return {
      firstPitchStrikePercentage,
      averageVelocity,
      maxVelocity,
      totalAtBats: new Set(sessionPitches.map(p => p.practiceAtBatId)).size,
    };
  };

  const advancedStats = calculateAdvancedStats();

  // Get completed sessions (exclude active ones)
  const completedSessions = practiceSessions?.filter(session => session.status !== 'active') || [];

  const downloadReport = () => {
    if (!selectedSession || !sessionStats || !sessionPitches) return;

    const reportData = {
      session: {
        title: selectedSession.title,
        date: selectedSession.sessionDate,
        status: selectedSession.status,
      },
      stats: sessionStats,
      advancedStats,
      pitches: sessionPitches.map(pitch => ({
        pitchNumber: pitch.pitchNumber,
        pitchType: pitch.pitchType,
        velocity: pitch.velocity,
        location: pitch.location,
        umpireCall: pitch.umpireCall,
        batterName: pitch.practiceAtBat?.batterName,
        pitcherName: pitch.practiceAtBat?.pitcherName,
      })),
    };

    const dataStr = JSON.stringify(reportData, null, 2);
    const dataUri = 'data:application/json;charset=utf-8,'+ encodeURIComponent(dataStr);
    
    const exportFileDefaultName = `practice-report-${selectedSession.title.replace(/\s+/g, '-')}-${format(new Date(selectedSession.sessionDate), 'yyyy-MM-dd')}.json`;
    
    const linkElement = document.createElement('a');
    linkElement.setAttribute('href', dataUri);
    linkElement.setAttribute('download', exportFileDefaultName);
    linkElement.click();
  };

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-screen">Loading...</div>;
  }

  if (!selectedTeam) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p>Please select a team to view practice reports.</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 p-6">
          <div className="max-w-6xl mx-auto space-y-6">
            <div className="flex justify-between items-center">
              <h1 className="text-3xl font-bold text-gray-900">Practice Mode Reports</h1>
            </div>

            {/* Session Selector */}
            <Card>
              <CardHeader>
                <CardTitle>Select Practice Session</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 items-end">
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Practice Session
                    </label>
                    <Select 
                      value={selectedSessionId} 
                      onValueChange={setSelectedSessionId}
                      data-testid="select-practice-session"
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Choose a practice session" />
                      </SelectTrigger>
                      <SelectContent>
                        {completedSessions.map((session) => (
                          <SelectItem key={session.id} value={session.id}>
                            {session.title} - {format(new Date(session.sessionDate), 'MMM dd, yyyy')}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  {selectedSessionId && sessionStats && (
                    <Button 
                      onClick={downloadReport}
                      data-testid="button-download-practice-report"
                      className="bg-baseball-green-600 hover:bg-baseball-green-700"
                    >
                      <i className="fas fa-download mr-2"></i>
                      Download Report
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Practice Session Report */}
            {selectedSessionId && selectedSession && (
              <div className="space-y-6">
                {/* Session Summary */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <i className="fas fa-dumbbell text-baseball-green-600"></i>
                      {selectedSession.title}
                    </CardTitle>
                    <p className="text-sm text-gray-600">
                      {format(new Date(selectedSession.sessionDate), 'MMMM dd, yyyy')} • {selectedSession.status === 'completed' ? 'Completed' : 'Active'}
                    </p>
                  </CardHeader>
                </Card>

                {/* Statistics Grid */}
                {sessionStats && (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    <Card>
                      <CardContent className="pt-6">
                        <div className="text-center">
                          <div className="text-3xl font-bold text-blue-600">
                            {sessionStats.totalPitches}
                          </div>
                          <div className="text-sm text-gray-600">Total Pitches</div>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardContent className="pt-6">
                        <div className="text-center">
                          <div className="text-3xl font-bold text-green-600">
                            {sessionStats.strikePercentage}%
                          </div>
                          <div className="text-sm text-gray-600">Strike Percentage</div>
                        </div>
                      </CardContent>
                    </Card>

                    {advancedStats && (
                      <>
                        <Card>
                          <CardContent className="pt-6">
                            <div className="text-center">
                              <div className="text-3xl font-bold text-purple-600">
                                {advancedStats.firstPitchStrikePercentage}%
                              </div>
                              <div className="text-sm text-gray-600">First Pitch Strikes</div>
                            </div>
                          </CardContent>
                        </Card>

                        <Card>
                          <CardContent className="pt-6">
                            <div className="text-center">
                              <div className="text-3xl font-bold text-orange-600">
                                {advancedStats.totalAtBats}
                              </div>
                              <div className="text-sm text-gray-600">Total At-Bats</div>
                            </div>
                          </CardContent>
                        </Card>
                      </>
                    )}
                  </div>
                )}

                {/* Pitch Type Breakdown */}
                {sessionStats && Object.keys(sessionStats.pitchTypeBreakdown).length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Pitch Type Breakdown</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        {Object.entries(sessionStats.pitchTypeBreakdown).map(([type, percentage]) => (
                          <div key={type} className="text-center p-4 bg-gray-50 rounded-lg">
                            <div className="text-2xl font-bold text-gray-800">
                              {percentage}%
                            </div>
                            <div className="text-sm text-gray-600 capitalize">
                              {type.replace('_', ' ')}
                            </div>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Velocity Stats */}
                {advancedStats && advancedStats.averageVelocity > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Velocity Analysis</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="grid grid-cols-2 gap-6">
                        <div className="text-center p-4 bg-blue-50 rounded-lg">
                          <div className="text-2xl font-bold text-blue-600">
                            {advancedStats.averageVelocity} MPH
                          </div>
                          <div className="text-sm text-blue-600">Average Velocity</div>
                        </div>
                        <div className="text-center p-4 bg-red-50 rounded-lg">
                          <div className="text-2xl font-bold text-red-600">
                            {advancedStats.maxVelocity} MPH
                          </div>
                          <div className="text-sm text-red-600">Max Velocity</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                {/* Recent Pitches */}
                {sessionPitches && sessionPitches.length > 0 && (
                  <Card>
                    <CardHeader>
                      <CardTitle>Pitch Log</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b">
                              <th className="text-left p-2">Pitch #</th>
                              <th className="text-left p-2">Batter</th>
                              <th className="text-left p-2">Pitcher</th>
                              <th className="text-left p-2">Type</th>
                              <th className="text-left p-2">Velocity</th>
                              <th className="text-left p-2">Location</th>
                              <th className="text-left p-2">Call</th>
                            </tr>
                          </thead>
                          <tbody>
                            {sessionPitches.slice(0, 20).map((pitch, index) => (
                              <tr key={index} className="border-b hover:bg-gray-50">
                                <td className="p-2">{pitch.pitchNumber}</td>
                                <td className="p-2">{pitch.practiceAtBat?.batterName || 'Unknown'}</td>
                                <td className="p-2">{pitch.practiceAtBat?.pitcherName || 'Unknown'}</td>
                                <td className="p-2 capitalize">{pitch.pitchType?.replace('_', ' ')}</td>
                                <td className="p-2">{pitch.velocity ? `${pitch.velocity} MPH` : '-'}</td>
                                <td className="p-2">{pitch.location || '-'}</td>
                                <td className="p-2">
                                  <span className={`px-2 py-1 rounded text-xs ${
                                    pitch.umpireCall === 'strike' || pitch.umpireCall === 'called_strike'
                                      ? 'bg-red-100 text-red-800'
                                      : pitch.umpireCall === 'ball'
                                      ? 'bg-blue-100 text-blue-800'
                                      : 'bg-gray-100 text-gray-800'
                                  }`}>
                                    {pitch.umpireCall?.replace('_', ' ') || 'Unknown'}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                        {sessionPitches.length > 20 && (
                          <p className="text-sm text-gray-600 mt-2 text-center">
                            Showing first 20 of {sessionPitches.length} pitches
                          </p>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                )}
              </div>
            )}

            {/* No Session Selected */}
            {!selectedSessionId && completedSessions.length > 0 && (
              <Card>
                <CardContent className="pt-6">
                  <div className="text-center text-gray-500">
                    <i className="fas fa-chart-bar text-4xl mb-4"></i>
                    <p>Select a practice session above to view detailed reports and analytics.</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* No Sessions Available */}
            {completedSessions.length === 0 && !sessionsLoading && (
              <Card>
                <CardContent className="pt-6">
                  <div className="text-center text-gray-500">
                    <i className="fas fa-dumbbell text-4xl mb-4"></i>
                    <p>No completed practice sessions found.</p>
                    <p className="text-sm mt-2">Practice sessions will appear here after they are completed.</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}