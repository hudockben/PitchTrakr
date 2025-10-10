import { useState, useEffect } from 'react';
import { useParams, useLocation } from 'wouter';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import Header from '@/components/layout/header';
import Sidebar from '@/components/layout/sidebar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import PracticeStrikeZone from '@/components/game/practice-strike-zone';

export default function PracticeTracker() {
  const { practiceId } = useParams<{ practiceId: string }>();
  const [location, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Get practice session details
  const { data: practiceSession, isLoading: isLoadingSession } = useQuery<any>({
    queryKey: [`/api/practice-sessions/${practiceId}`],
    enabled: !!practiceId,
  });

  // Get team players for practice
  const { data: players, isLoading: isLoadingPlayers } = useQuery<any[]>({
    queryKey: [`/api/teams/${practiceSession?.teamId}/players`],
    enabled: !!practiceSession?.teamId,
  });


  // Get practice pitches for real-time log
  const { data: practicePitches } = useQuery<any[]>({
    queryKey: [`/api/practice-sessions/${practiceId}/pitches`],
    enabled: !!practiceId,
    refetchInterval: 2000, // Refresh every 2 seconds
  });

  // Get practice session stats
  const { data: practiceStats } = useQuery<any>({
    queryKey: [`/api/practice-sessions/${practiceId}/stats`],
    enabled: !!practiceId,
    refetchInterval: 5000, // Refresh every 5 seconds
  });

  // Practice pitch tracking state
  const [currentBatter, setCurrentBatter] = useState('');
  const [currentPitcher, setCurrentPitcher] = useState('');

  // End practice session mutation
  const endPracticeSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      return apiRequest("PATCH", `/api/practice-sessions/${sessionId}`, {
        status: "completed",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/practice-sessions/${practiceId}`] });
      queryClient.invalidateQueries({ queryKey: [`/api/teams/${practiceSession?.teamId}/practice-sessions`] });
      toast({
        title: "Session Completed",
        description: "Practice session has been completed successfully.",
      });
      // Navigate back to practice page
      setLocation('/practice');
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to end practice session",
        variant: "destructive",
      });
    },
  });

  // Get batter and pitcher names for display
  const getBatterName = () => {
    if (!currentBatter) return '';
    if (currentBatter.includes('guest-')) return currentBatter.replace('guest-', '');
    return players?.find(p => p.playerId === currentBatter)?.playerName || '';
  };

  const getPitcherName = () => {
    if (!currentPitcher) return '';
    if (currentPitcher.includes('guest-')) return currentPitcher.replace('guest-', '');
    return players?.find(p => p.playerId === currentPitcher)?.playerName || '';
  };

  if (isLoadingSession || isLoadingPlayers) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <div className="flex">
          <Sidebar />
          <main className="flex-1 p-6">
            <div className="flex items-center justify-center min-h-[400px]">
              <div className="text-center">
                <i className="fas fa-crosshairs animate-pulse text-4xl text-orange-600 mb-4"></i>
                <p className="text-gray-600">Loading practice session...</p>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  if (!practiceSession) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Header />
        <div className="flex">
          <Sidebar />
          <main className="flex-1 p-6">
            <div className="text-center py-12">
              <h1 className="text-2xl font-bold text-gray-900 mb-4">Practice Session Not Found</h1>
              <Button onClick={() => setLocation('/practice')}>
                Back to Bullpen Mode
              </Button>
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
        <main className="flex-1 p-6">
          <div className="space-y-6">
            {/* Header */}
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => setLocation('/practice')}
                    className="text-gray-600 hover:text-gray-900"
                    data-testid="button-back-to-practice"
                  >
                    <i className="fas fa-arrow-left mr-2"></i>
                    Back to Practice
                  </Button>
                </div>
                <h1 className="text-3xl font-bold text-gray-900">
                  <i className="fas fa-crosshairs text-orange-600 mr-3"></i>
                  {practiceSession.title}
                </h1>
                <div className="flex items-center gap-4 mt-2">
                  <p className="text-gray-600">
                    <i className="fas fa-calendar mr-2"></i>
                    {format(new Date(practiceSession.sessionDate), "MMM d, yyyy 'at' h:mm a")}
                  </p>
                  <Badge className="bg-green-100 text-green-800">
                    <i className="fas fa-circle text-green-500 mr-1 text-xs"></i>
                    Active Session
                  </Badge>
                </div>
              </div>
              <div>
                <Button 
                  variant="destructive"
                  onClick={() => endPracticeSessionMutation.mutate(practiceId)}
                  disabled={endPracticeSessionMutation.isPending}
                  data-testid="button-end-session-tracker"
                >
                  <i className="fas fa-stop mr-2"></i>
                  {endPracticeSessionMutation.isPending ? 'Ending...' : 'End Session'}
                </Button>
              </div>
            </div>

            {/* Pitch Tracking Interface */}
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Interactive Strike Zone with Player Selection */}
              <Card>
                <CardHeader>
                  <CardTitle>Record Practice Pitch</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Player Selection */}
                  <div className="grid gap-4 md:grid-cols-2 pb-4 border-b">
                    <div>
                      <Label htmlFor="batter" className="text-gray-600">
                        Batter <span className="text-xs text-gray-400">(Optional)</span>
                      </Label>
                      <Select value={currentBatter} onValueChange={setCurrentBatter}>
                        <SelectTrigger data-testid="select-batter">
                          <SelectValue placeholder="No batter" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">No Batter</SelectItem>
                          {players?.map((player: any) => (
                            <SelectItem key={player.id} value={player.playerId || `guest-${player.playerName}`}>
                              {player.playerName}
                            </SelectItem>
                          ))}
                          <SelectItem value="guest-Guest Batter">Guest Batter</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="pitcher">Pitcher <span className="text-red-500">*</span></Label>
                      <Select value={currentPitcher} onValueChange={setCurrentPitcher}>
                        <SelectTrigger data-testid="select-pitcher">
                          <SelectValue placeholder="Select pitcher" />
                        </SelectTrigger>
                        <SelectContent>
                          {players?.map((player: any) => (
                            <SelectItem key={player.id} value={player.playerId || `guest-${player.playerName}`}>
                              {player.playerName}
                            </SelectItem>
                          ))}
                          <SelectItem value="guest-Guest Pitcher">Guest Pitcher</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {/* Interactive Strike Zone */}
                  {currentPitcher ? (
                    <PracticeStrikeZone
                      practiceId={practiceId}
                      currentBatter={currentBatter === 'none' ? '' : currentBatter}
                      currentPitcher={currentPitcher}
                      batterName={getBatterName()}
                      pitcherName={getPitcherName()}
                    />
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <i className="fas fa-baseball-ball text-3xl mb-3"></i>
                      <p className="text-sm">Select a pitcher to start recording pitches</p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Practice Session Info */}
              <Card>
                <CardHeader>
                  <CardTitle>Session Details</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {practiceSession.description && (
                    <div>
                      <Label>Description</Label>
                      <p className="text-sm text-gray-600 mt-1">{practiceSession.description}</p>
                    </div>
                  )}
                  <div>
                    <Label>Session Type</Label>
                    <p className="text-sm text-gray-600 mt-1">Practice Session</p>
                  </div>
                  <div>
                    <Label>Status</Label>
                    <Badge className="bg-green-100 text-green-800 mt-1">
                      <i className="fas fa-circle text-green-500 mr-1 text-xs"></i>
                      Active
                    </Badge>
                  </div>

                  {/* Quick Stats */}
                  {practiceStats && (
                    <div className="pt-4 border-t">
                      <Label>Session Stats</Label>
                      <div className="grid grid-cols-2 gap-3 mt-2">
                        <div className="text-center p-2 bg-blue-50 rounded">
                          <div className="text-lg font-bold text-blue-600">{practiceStats.totalPitches || 0}</div>
                          <div className="text-xs text-blue-600">Total Pitches</div>
                        </div>
                        <div className="text-center p-2 bg-green-50 rounded">
                          <div className="text-lg font-bold text-green-600">{Math.round(practiceStats.strikePercentage || 0)}%</div>
                          <div className="text-xs text-green-600">Strikes</div>
                        </div>
                      </div>
                      
                      {/* Strike % by Pitch Type */}
                      {practiceStats.strikePercentageByPitchType && Object.keys(practiceStats.strikePercentageByPitchType).length > 0 && (
                        <div className="mt-4 pt-4 border-t">
                          <Label className="text-sm">Strike % by Pitch Type</Label>
                          <div className="space-y-2 mt-2">
                            {Object.entries(practiceStats.strikePercentageByPitchType).map(([pitchType, data]: [string, any]) => (
                              <div key={pitchType} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                                <div className="flex items-center gap-2">
                                  <div className={`w-2 h-2 rounded-full ${
                                    pitchType === 'fastball' ? 'bg-red-500' :
                                    pitchType === 'slider' ? 'bg-blue-500' :
                                    pitchType === 'changeup' ? 'bg-green-500' :
                                    pitchType === 'curveball' ? 'bg-purple-500' :
                                    pitchType === 'cutter' ? 'bg-orange-500' :
                                    'bg-pink-500'
                                  }`}></div>
                                  <span className="text-sm font-medium capitalize">{pitchType}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-gray-500">{data.strikes}/{data.total}</span>
                                  <span className={`text-sm font-bold ${
                                    data.strikePercentage >= 60 ? 'text-green-600' :
                                    data.strikePercentage >= 40 ? 'text-yellow-600' :
                                    'text-red-600'
                                  }`}>{data.strikePercentage}%</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Recent Pitches Log */}
              <Card>
                <CardHeader>
                  <CardTitle>
                    <i className="fas fa-history text-orange-600 mr-2"></i>
                    Recent Pitches
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3 max-h-96 overflow-y-auto">
                    {practicePitches && practicePitches.length > 0 ? (
                      practicePitches.slice(-10).reverse().map((pitch: any, index: number) => (
                        <div key={pitch.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center gap-3">
                            <div className={`w-3 h-3 rounded-full ${
                              (pitch.umpireCall === 'called_strike' || pitch.umpireCall === 'swinging_strike') ? 'bg-red-500' : 
                              pitch.umpireCall === 'ball' ? 'bg-blue-500' : 
                              pitch.umpireCall === 'foul' ? 'bg-yellow-500' : 'bg-green-500'
                            }`}></div>
                            <div>
                              <div className="font-medium text-sm">
                                {pitch.pitchType}
                                {pitch.velocity && ` (${pitch.velocity} MPH)`}
                              </div>
                              <div className="text-xs text-gray-600 capitalize">
                                {pitch.umpireCall} - Zone {pitch.location}
                              </div>
                            </div>
                          </div>
                          <div className="text-xs text-gray-500">
                            #{practicePitches.length - index}
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8 text-gray-500">
                        <i className="fas fa-baseball-ball text-2xl mb-2"></i>
                        <p className="text-sm">No pitches recorded yet</p>
                        <p className="text-xs">Start recording to see pitch history</p>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}