import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTeam } from '@/contexts/TeamContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';

export default function PitchEffectivenessAnalysis() {
  const { selectedTeam } = useTeam();
  const [selectedPlayer, setSelectedPlayer] = useState<string>('all');

  // Get team players
  const { data: players } = useQuery<any[]>({
    queryKey: [`/api/teams/${selectedTeam?.id}/players`],
    enabled: !!selectedTeam?.id,
  });

  // Get pitch effectiveness analysis
  const { data: analysis, isLoading } = useQuery<any>({
    queryKey: [`/api/teams/${selectedTeam?.id}/pitch-effectiveness`],
    enabled: !!selectedTeam?.id,
  });

  // Get individual player analysis when specific player is selected
  const { data: playerAnalysis } = useQuery<any>({
    queryKey: [`/api/teams/${selectedTeam?.id}/players/${selectedPlayer}/pitch-effectiveness`],
    enabled: !!selectedTeam?.id && selectedPlayer !== 'all',
  });

  const displayData = selectedPlayer === 'all' ? analysis : playerAnalysis;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-center py-12">
          <div className="text-center">
            <i className="fas fa-chart-line animate-pulse text-4xl text-orange-600 mb-4"></i>
            <p className="text-gray-600">Analyzing pitch effectiveness...</p>
          </div>
        </div>
      </div>
    );
  }

  if (!displayData || Object.keys(displayData).length === 0) {
    return (
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold text-gray-900">
              <i className="fas fa-chart-line text-orange-600 mr-3"></i>
              Pitch Effectiveness Analysis
            </h2>
            <p className="text-gray-600 mt-1">
              Analyze which pitch types are most effective for each player
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            <Select value={selectedPlayer} onValueChange={setSelectedPlayer}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Select player" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Players</SelectItem>
                {players?.map((player: any) => (
                  <SelectItem key={player.id} value={player.id}>
                    {player.firstName} {player.lastName}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* No Data State */}
        <Card>
          <CardContent className="text-center py-12">
            <i className="fas fa-chart-line text-4xl text-gray-300 mb-4"></i>
            <h3 className="text-lg font-medium text-gray-900 mb-2">No Pitch Data Available</h3>
            <p className="text-gray-600 mb-4">
              Start recording practice pitches to see effectiveness analysis.
            </p>
            <Button 
              onClick={() => window.location.href = '/practice'}
              className="bg-orange-600 hover:bg-orange-700"
            >
              <i className="fas fa-plus mr-2"></i>
              Record Practice Session
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">
            <i className="fas fa-chart-line text-orange-600 mr-3"></i>
            Pitch Effectiveness Analysis
          </h2>
          <p className="text-gray-600 mt-1">
            Analyze which pitch types are most effective for each player
          </p>
        </div>
        
        <div className="flex items-center gap-3">
          <Select value={selectedPlayer} onValueChange={setSelectedPlayer}>
            <SelectTrigger className="w-48">
              <SelectValue placeholder="Select player" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Players</SelectItem>
              {players?.map((player: any) => (
                <SelectItem key={player.id} value={player.id}>
                  {player.firstName} {player.lastName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Analysis Results */}
      <div className="space-y-6">
        {Object.entries(displayData).map(([playerKey, playerData]: [string, any]) => (
          <Card key={playerKey} className="overflow-hidden">
            <CardHeader className="bg-gray-50">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">
                  {playerData.playerName || 'Unknown Player'}
                </CardTitle>
                <div className="flex items-center gap-4 text-sm text-gray-600">
                  <div className="flex items-center gap-2">
                    <i className="fas fa-baseball-ball"></i>
                    <span>{playerData.totalPitches} total pitches</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <i className="fas fa-crosshairs"></i>
                    <span>{playerData.overallStats.strikePercentage}% strikes</span>
                  </div>
                  {playerData.overallStats.averageVelocity > 0 && (
                    <div className="flex items-center gap-2">
                      <i className="fas fa-tachometer-alt"></i>
                      <span>{playerData.overallStats.averageVelocity} MPH avg</span>
                    </div>
                  )}
                </div>
              </div>
            </CardHeader>
            
            <CardContent className="p-6">
              {/* Pitch Type Analysis */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                {Object.entries(playerData.pitchTypes)
                  .sort(([,a]: [string, any], [,b]: [string, any]) => b.effectivenessScore - a.effectivenessScore)
                  .map(([pitchType, pitchData]: [string, any]) => (
                  <Card key={pitchType} className="border-l-4 border-l-orange-500">
                    <CardHeader className="pb-3">
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-base capitalize">
                          {pitchType}
                        </CardTitle>
                        <Badge 
                          variant={
                            pitchData.effectivenessScore >= 80 ? "default" :
                            pitchData.effectivenessScore >= 60 ? "secondary" : "outline"
                          }
                          className={
                            pitchData.effectivenessScore >= 80 ? "bg-green-100 text-green-800" :
                            pitchData.effectivenessScore >= 60 ? "bg-yellow-100 text-yellow-800" : 
                            "bg-red-100 text-red-800"
                          }
                        >
                          {pitchData.effectivenessScore}% effective
                        </Badge>
                      </div>
                    </CardHeader>
                    
                    <CardContent className="space-y-4">
                      {/* Statistics */}
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div className="text-center p-2 bg-blue-50 rounded">
                          <div className="font-semibold text-blue-600">{pitchData.count}</div>
                          <div className="text-blue-600">Thrown</div>
                        </div>
                        <div className="text-center p-2 bg-green-50 rounded">
                          <div className="font-semibold text-green-600">{pitchData.strikePercentage}%</div>
                          <div className="text-green-600">Strikes</div>
                        </div>
                      </div>

                      {/* Strike Percentage Progress */}
                      <div>
                        <div className="flex justify-between text-sm mb-1">
                          <span>Strike %</span>
                          <span>{pitchData.strikePercentage}%</span>
                        </div>
                        <Progress value={pitchData.strikePercentage} className="h-2" />
                      </div>

                      {/* Velocity (if available) */}
                      {pitchData.averageVelocity > 0 && (
                        <div className="text-center p-2 bg-orange-50 rounded text-sm">
                          <div className="font-semibold text-orange-600">{pitchData.averageVelocity} MPH</div>
                          <div className="text-orange-600">Avg Velocity</div>
                        </div>
                      )}

                      {/* Call Breakdown */}
                      <div className="space-y-2">
                        <div className="text-xs font-medium text-gray-600">Call Breakdown:</div>
                        <div className="grid grid-cols-2 gap-1 text-xs">
                          <div className="flex justify-between">
                            <span>Strikes:</span>
                            <span className="text-red-600">{pitchData.strikes}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Balls:</span>
                            <span className="text-blue-600">{pitchData.balls}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>Fouls:</span>
                            <span className="text-yellow-600">{pitchData.fouls}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>In Play:</span>
                            <span className="text-green-600">{pitchData.inPlay}</span>
                          </div>
                        </div>
                      </div>

                      {/* Quality Distribution */}
                      {Object.values(pitchData.qualityDistribution).some((val: any) => val > 0) && (
                        <div className="space-y-2">
                          <div className="text-xs font-medium text-gray-600">Quality Ratings:</div>
                          <div className="space-y-1">
                            {pitchData.qualityDistribution.excellent > 0 && (
                              <div className="flex justify-between text-xs">
                                <span>Excellent:</span>
                                <span className="text-green-600">{pitchData.qualityDistribution.excellent}</span>
                              </div>
                            )}
                            {pitchData.qualityDistribution.good > 0 && (
                              <div className="flex justify-between text-xs">
                                <span>Good:</span>
                                <span className="text-blue-600">{pitchData.qualityDistribution.good}</span>
                              </div>
                            )}
                            {pitchData.qualityDistribution.average > 0 && (
                              <div className="flex justify-between text-xs">
                                <span>Average:</span>
                                <span className="text-yellow-600">{pitchData.qualityDistribution.average}</span>
                              </div>
                            )}
                            {pitchData.qualityDistribution.needs_work > 0 && (
                              <div className="flex justify-between text-xs">
                                <span>Needs Work:</span>
                                <span className="text-red-600">{pitchData.qualityDistribution.needs_work}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}