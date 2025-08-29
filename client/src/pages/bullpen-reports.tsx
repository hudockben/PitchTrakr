import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import { isUnauthorizedError } from "@/lib/authUtils";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

interface PracticeSession {
  id: string;
  teamId: string;
  title: string;
  sessionDate: string;
  status: 'active' | 'completed';
  createdAt: string;
}

interface PracticePitch {
  id: string;
  practiceAtBatId: string;
  pitchNumber: number;
  pitchType: string;
  velocity?: number;
  location?: string;
  umpireCall: string;
  practiceAtBat: {
    batterName: string;
    pitcherName: string;
    scenario: string;
  };
}

interface PracticeStats {
  totalPitches: number;
  pitchTypeBreakdown: Record<string, number>;
  strikePercentage: number;
  avgVelocity: number;
  locationStats: Record<string, number>;
  pitcherStats: Record<string, {
    pitches: number;
    strikes: number;
    avgVelocity: number;
  }>;
}

export default function BullpenReports() {
  const { user } = useAuth();
  const { selectedTeam } = useTeam();
  const { toast } = useToast();
  const [selectedSession, setSelectedSession] = useState<string>("");

  // Fetch completed practice sessions
  const { data: sessions, isLoading: sessionsLoading, error: sessionsError } = useQuery<PracticeSession[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "practice-sessions"],
    enabled: !!selectedTeam?.id && !!user,
    retry: false,
  });

  // Fetch pitches for selected session
  const { data: pitches, isLoading: pitchesLoading } = useQuery<PracticePitch[]>({
    queryKey: ["/api/practice-sessions", selectedSession, "pitches"],
    enabled: !!selectedSession,
    retry: false,
  });

  // Fetch stats for selected session
  const { data: stats, isLoading: statsLoading } = useQuery<PracticeStats>({
    queryKey: ["/api/practice-sessions", selectedSession, "stats"],
    enabled: !!selectedSession,
    retry: false,
  });

  // Handle authentication errors
  if (sessionsError && isUnauthorizedError(sessionsError)) {
    toast({
      title: "Authentication required",
      description: "Please log in to view bullpen reports.",
      variant: "destructive",
    });
  }

  const completedSessions = sessions?.filter(session => session.status === 'completed') || [];

  const formatDate = (dateString: string) => {
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        return dateString; // Return original if invalid
      }
      return date.toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    } catch (error) {
      return dateString; // Return original if error
    }
  };

  const formatPitchType = (pitchType: string) => {
    const types: Record<string, string> = {
      'fastball': 'FB',
      'curveball': 'CB',
      'slider': 'SL',
      'changeup': 'CH',
      'knuckleball': 'KN',
      'sinker': 'SI',
      'cutter': 'CT'
    };
    return types[pitchType] || pitchType.toUpperCase();
  };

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
                <p className="text-gray-600">Analyze practice session data and pitcher performance from bullpen sessions</p>
              </div>
            </div>

            <div className="grid gap-6">
              {/* Session Selection */}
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
                      <Select value={selectedSession} onValueChange={setSelectedSession}>
                        <SelectTrigger data-testid="select-practice-session">
                          <SelectValue placeholder="Choose a completed practice session" />
                        </SelectTrigger>
                        <SelectContent>
                          {completedSessions.length === 0 ? (
                            <SelectItem value="no-sessions" disabled>No completed practice sessions available</SelectItem>
                          ) : (
                            completedSessions.map((session) => (
                              <SelectItem key={session.id} value={session.id}>
                                {session.title} - {formatDate(session.sessionDate)}
                              </SelectItem>
                            ))
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {sessionsLoading && (
                    <div className="flex items-center gap-2 mt-4 text-gray-600">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                      Loading practice sessions...
                    </div>
                  )}

                  {completedSessions.length === 0 && !sessionsLoading && (
                    <div className="mt-4 text-center py-8 text-gray-500">
                      <i className="fas fa-dumbbell text-3xl mb-2"></i>
                      <p>No completed practice sessions found.</p>
                      <p className="text-sm">Complete a practice session to view analytics here.</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Practice Session Analytics */}
              {selectedSession && (
                <>
                {/* Practice Session Summary */}
                <Card>
                  <CardHeader>
                    <CardTitle>Practice Session Summary</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="text-center">
                        <div className="text-2xl font-bold font-mono text-baseball-green-600" data-testid="text-total-pitches-bullpen">
                          {statsLoading ? "..." : stats?.totalPitches || 0}
                        </div>
                        <div className="text-xs text-gray-600">Total Pitches</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold font-mono text-blue-600" data-testid="text-strike-percentage-bullpen">
                          {statsLoading ? "..." : `${((stats?.strikePercentage || 0) * 100).toFixed(2)}%`}
                        </div>
                        <div className="text-xs text-gray-600">Strike %</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold font-mono text-orange-600" data-testid="text-avg-velocity-bullpen">
                          {statsLoading ? "..." : stats?.avgVelocity ? stats.avgVelocity.toFixed(2) : "N/A"}
                        </div>
                        <div className="text-xs text-gray-600">Avg Velocity (mph)</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold font-mono text-purple-600" data-testid="text-pitchers-count-bullpen">
                          {statsLoading ? "..." : Object.keys(stats?.pitcherStats || {}).length}
                        </div>
                        <div className="text-xs text-gray-600">Pitchers</div>
                      </div>
                    </div>
                    {stats?.pitchTypeBreakdown && Object.keys(stats.pitchTypeBreakdown).length > 0 && (
                      <div className="mt-6">
                        <h4 className="font-semibold text-gray-900 mb-3">Pitch Mix</h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                          {Object.entries(stats.pitchTypeBreakdown)
                            .filter(([, count]) => count > 0)
                            .map(([pitchType, count]) => {
                              const percentage = ((count / (stats?.totalPitches || 1)) * 100).toFixed(2);
                              return (
                                <div key={pitchType} className="bg-white border rounded-lg p-3 shadow-sm">
                                  <div className="text-center">
                                    <div className="font-bold text-lg text-baseball-green-600">{percentage}%</div>
                                    <div className="text-sm font-medium text-gray-900 mb-2">
                                      {pitchType.charAt(0).toUpperCase() + pitchType.slice(1)}
                                    </div>
                                    <div className="text-xs text-gray-600">{count} pitches</div>
                                  </div>
                                </div>
                              );
                            })}
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Pitcher Performance */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <i className="fas fa-user-baseball text-blue-600"></i>
                      Pitcher Performance
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {statsLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b">
                              <th className="text-left py-2">Pitcher</th>
                              <th className="text-center py-2">Pitches</th>
                              <th className="text-center py-2">Strikes</th>
                              <th className="text-center py-2">Strike %</th>
                              <th className="text-center py-2">Avg Velocity</th>
                            </tr>
                          </thead>
                          <tbody>
                            {Object.entries(stats?.pitcherStats || {}).map(([pitcher, pitcherData]) => (
                              <tr key={pitcher} className="border-b hover:bg-gray-50">
                                <td className="py-3 font-medium">{pitcher}</td>
                                <td className="text-center py-3">{pitcherData.pitches}</td>
                                <td className="text-center py-3">{pitcherData.strikes}</td>
                                <td className="text-center py-3">
                                  {((pitcherData.strikes / pitcherData.pitches) * 100).toFixed(2)}%
                                </td>
                                <td className="text-center py-3">
                                  {pitcherData.avgVelocity ? `${pitcherData.avgVelocity.toFixed(2)} mph` : "N/A"}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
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