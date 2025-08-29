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
                {/* Overview Stats */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Total Pitches</p>
                          <p className="text-2xl font-bold text-gray-900">
                            {statsLoading ? "..." : stats?.totalPitches || 0}
                          </p>
                        </div>
                        <i className="fas fa-baseball-ball text-blue-600 text-xl"></i>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Strike %</p>
                          <p className="text-2xl font-bold text-gray-900">
                            {statsLoading ? "..." : `${Math.round((stats?.strikePercentage || 0) * 100)}%`}
                          </p>
                        </div>
                        <i className="fas fa-bullseye text-green-600 text-xl"></i>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Avg Velocity</p>
                          <p className="text-2xl font-bold text-gray-900">
                            {statsLoading ? "..." : stats?.avgVelocity ? `${Math.round(stats.avgVelocity)} mph` : "N/A"}
                          </p>
                        </div>
                        <i className="fas fa-tachometer-alt text-orange-600 text-xl"></i>
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm font-medium text-gray-600">Pitchers</p>
                          <p className="text-2xl font-bold text-gray-900">
                            {statsLoading ? "..." : Object.keys(stats?.pitcherStats || {}).length}
                          </p>
                        </div>
                        <i className="fas fa-users text-purple-600 text-xl"></i>
                      </div>
                    </CardContent>
                  </Card>
                </div>

                {/* Pitch Type Breakdown */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <i className="fas fa-chart-pie text-blue-600"></i>
                      Pitch Type Breakdown
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {statsLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                        {Object.entries(stats?.pitchTypeBreakdown || {}).map(([type, count]) => (
                          <div key={type} className="text-center">
                            <Badge variant="outline" className="mb-2">
                              {formatPitchType(type)}
                            </Badge>
                            <p className="text-lg font-semibold">{count}</p>
                            <p className="text-sm text-gray-600">
                              {Math.round((count / (stats?.totalPitches || 1)) * 100)}%
                            </p>
                          </div>
                        ))}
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
                                  {Math.round((pitcherData.strikes / pitcherData.pitches) * 100)}%
                                </td>
                                <td className="text-center py-3">
                                  {pitcherData.avgVelocity ? `${Math.round(pitcherData.avgVelocity)} mph` : "N/A"}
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