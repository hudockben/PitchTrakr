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
  const [pitchType, setPitchType] = useState('');
  const [velocity, setVelocity] = useState('');
  const [umpireCall, setUmpireCall] = useState('');
  const [location_zone, setLocationZone] = useState('');

  // Create practice at-bat mutation
  const createPracticeAtBatMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', `/api/practice-sessions/${practiceId}/at-bats`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/practice-sessions/${practiceId}/at-bats`] });
      queryClient.invalidateQueries({ queryKey: [`/api/practice-sessions/${practiceId}/pitches`] });
    },
  });

  // Create practice pitch mutation
  const createPracticePitchMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest('POST', `/api/practice-at-bats/${data.practiceAtBatId}/pitches`, data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/practice-sessions/${practiceId}/at-bats`] });
      queryClient.invalidateQueries({ queryKey: [`/api/practice-sessions/${practiceId}/pitches`] });
      // Reset form after successful pitch
      setPitchType('');
      setVelocity('');
      setUmpireCall('');
      setLocationZone('');
    },
  });

  // End practice session mutation
  const endPracticeSessionMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("PATCH", `/api/practice-sessions/${practiceId}`, {
        status: "completed",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/practice-sessions/${practiceId}`] });
      toast({
        title: "Practice Session Ended",
        description: "Practice session has been completed successfully.",
      });
      // Navigate back to practice mode after ending session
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

  const handlePitchSubmit = async () => {
    if (!currentBatter || !currentPitcher || !pitchType || !umpireCall) {
      alert('Please fill in all required fields');
      return;
    }

    // First, create or get current at-bat
    // Handle team players vs guest players
    const selectedBatter = players?.find(p => p.id === currentBatter);
    const selectedPitcher = players?.find(p => p.id === currentPitcher);
    
    const atBatData = {
      batterId: currentBatter.includes('guest-') ? null : selectedBatter?.playerId || null,
      batterName: currentBatter.includes('guest-') ? currentBatter.replace('guest-', '') : selectedBatter?.playerName || null,
      pitcherId: currentPitcher.includes('guest-') ? null : selectedPitcher?.playerId || null,
      pitcherName: currentPitcher.includes('guest-') ? currentPitcher.replace('guest-', '') : selectedPitcher?.playerName || null,
      scenario: 'practice',
    };
    
    console.log('At-bat data:', atBatData);

    try {
      const atBat: any = await createPracticeAtBatMutation.mutateAsync(atBatData);
      console.log('Created at-bat:', atBat);

      // Then create the pitch
      const pitchData = {
        practiceAtBatId: atBat.id,
        pitchNumber: 1, // For now, simple pitch numbering
        pitchType,
        velocity: velocity ? parseFloat(velocity) : null,
        location: location_zone,
        umpireCall,
      };
      
      console.log('Pitch data:', pitchData);

      await createPracticePitchMutation.mutateAsync(pitchData);
      
      // Show success feedback
      toast({
        title: "Pitch Recorded!",
        description: `${pitchType} - ${umpireCall}${velocity ? ` (${velocity} MPH)` : ''}`,
        duration: 2000,
      });
    } catch (error) {
      console.error('Error creating practice pitch:', error);
      toast({
        title: "Error",
        description: "Failed to record pitch. Please try again.",
        variant: "destructive",
      });
    }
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
                Back to Practice Mode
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
              
              {/* Session Actions */}
              {practiceSession.status === 'active' && (
                <div className="flex gap-2">
                  <Button 
                    variant="outline"
                    onClick={() => endPracticeSessionMutation.mutate()}
                    disabled={endPracticeSessionMutation.isPending}
                    className="text-red-600 border-red-200 hover:bg-red-50"
                    data-testid="button-end-session"
                  >
                    <i className="fas fa-stop mr-2"></i>
                    {endPracticeSessionMutation.isPending ? 'Ending...' : 'End Session'}
                  </Button>
                </div>
              )}
            </div>

            {/* Pitch Tracking Interface */}
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Pitch Input Form */}
              <Card>
                <CardHeader>
                  <CardTitle>Record Practice Pitch</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <Label htmlFor="batter">Batter</Label>
                      <Select value={currentBatter} onValueChange={setCurrentBatter}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select batter" />
                        </SelectTrigger>
                        <SelectContent>
                          {players?.map((player: any) => (
                            <SelectItem key={player.id} value={player.id}>
                              {player.playerName || `${player.firstName || ''} ${player.lastName || ''}`.trim()}
                            </SelectItem>
                          ))}
                          <SelectItem value="guest-Guest Batter">Guest Batter</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="pitcher">Pitcher</Label>
                      <Select value={currentPitcher} onValueChange={setCurrentPitcher}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select pitcher" />
                        </SelectTrigger>
                        <SelectContent>
                          {players?.map((player: any) => (
                            <SelectItem key={player.id} value={player.id}>
                              {player.playerName || `${player.firstName || ''} ${player.lastName || ''}`.trim()}
                            </SelectItem>
                          ))}
                          <SelectItem value="guest-Guest Pitcher">Guest Pitcher</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <Label htmlFor="pitchType">Pitch Type</Label>
                      <Select value={pitchType} onValueChange={setPitchType}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select pitch type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="fastball">Fastball</SelectItem>
                          <SelectItem value="curveball">Curveball</SelectItem>
                          <SelectItem value="slider">Slider</SelectItem>
                          <SelectItem value="changeup">Changeup</SelectItem>
                          <SelectItem value="knuckleball">Knuckleball</SelectItem>
                          <SelectItem value="cutter">Cutter</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="velocity">Velocity (MPH)</Label>
                      <Input
                        id="velocity"
                        type="number"
                        placeholder="e.g. 85"
                        value={velocity}
                        onChange={(e) => setVelocity(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    <div>
                      <Label htmlFor="umpireCall">Call</Label>
                      <Select value={umpireCall} onValueChange={setUmpireCall}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select call" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="strike">Strike</SelectItem>
                          <SelectItem value="ball">Ball</SelectItem>
                          <SelectItem value="foul">Foul</SelectItem>
                          <SelectItem value="in_play">In Play</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="location">Strike Zone</Label>
                      <Select value={location_zone} onValueChange={setLocationZone}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select location" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="1">1 - High Inside</SelectItem>
                          <SelectItem value="2">2 - High Middle</SelectItem>
                          <SelectItem value="3">3 - High Outside</SelectItem>
                          <SelectItem value="4">4 - Middle Inside</SelectItem>
                          <SelectItem value="5">5 - Middle</SelectItem>
                          <SelectItem value="6">6 - Middle Outside</SelectItem>
                          <SelectItem value="7">7 - Low Inside</SelectItem>
                          <SelectItem value="8">8 - Low Middle</SelectItem>
                          <SelectItem value="9">9 - Low Outside</SelectItem>
                          <SelectItem value="outside">Outside Zone</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <Button 
                    onClick={handlePitchSubmit}
                    disabled={createPracticePitchMutation.isPending || !currentBatter || !currentPitcher || !pitchType || !umpireCall}
                    className="w-full bg-orange-600 hover:bg-orange-700"
                  >
                    <i className="fas fa-crosshairs mr-2"></i>
                    {createPracticePitchMutation.isPending ? 'Recording...' : 'Record Pitch'}
                  </Button>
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
                          <div className="text-lg font-bold text-green-600">{practiceStats.strikePercentage || 0}%</div>
                          <div className="text-xs text-green-600">Strikes</div>
                        </div>
                      </div>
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
                              pitch.umpireCall === 'strike' ? 'bg-red-500' : 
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