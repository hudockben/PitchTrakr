import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { Game, TeamPlayer } from "@shared/schema";

interface StrikeZoneHeatmapProps {
  teamId: string;
  gameId?: string;
  onChangePitcher?: () => void;
  sharedPitcherState?: string;
}

export default function StrikeZoneHeatmap({ teamId, gameId, onChangePitcher, sharedPitcherState }: StrikeZoneHeatmapProps) {
  const queryClient = useQueryClient();
  // Get live games to check if there's a current game
  const { data: liveGames } = useQuery<Game[]>({
    queryKey: ["/api/teams", teamId, "games", "live"],
    retry: false,
  });

  const currentGame = liveGames?.[0];

  // Get team players for pitcher name resolution
  const { data: players } = useQuery<TeamPlayer[]>({
    queryKey: ["/api/teams", teamId, "players"],
    enabled: !!teamId,
    retry: false,
  });

  // Get all game pitches for context-sensitive filtering
  const { data: allPitches } = useQuery<Array<{
    id: string;
    atBatId: string;
    pitchNumber: number;
    pitchType: string;
    velocity?: number;
    umpireCall: string;
    result?: string;
    location?: string;
    atBat: {
      batterName?: string;
      batterId?: string;
    };
  }>>({
    queryKey: ["/api/games", gameId, "pitches"],
    enabled: !!gameId,
    retry: false,
  });


  // Use live game stats if there's a live game, otherwise use team stats
  const { data: stats } = useQuery<{
    gamesPlayed: number;
    totalPitches: number;
    pitchTypeBreakdown: Record<string, number>;
    strikePercentage: number;
    firstPitchStrikePercentage: number;
    strikeZoneData?: Array<{ zone: string; count: number }>;
  }>({
    queryKey: currentGame 
      ? ["/api/games", currentGame.id, "stats"]
      : ["/api/teams", teamId, "stats"],
    retry: false,
  });

  // Determine who's currently pitching based on batting context
  const isTeamBatting = () => {
    if (!currentGame) return true;
    
    if ((currentGame as any).homeTeam) {
      return (currentGame as any).halfInning === "bottom";
    } else {
      return (currentGame as any).halfInning === "top";
    }
  };

  // Get current pitcher name for context-sensitive zone display
  // Invalidate queries when shared pitcher state changes to refresh analytics
  useEffect(() => {
    if (sharedPitcherState && gameId) {
      // Invalidate both pitches and stats queries to force refresh
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "pitches"] });
      queryClient.invalidateQueries({ queryKey: ["/api/games", gameId, "stats"] });
    }
  }, [sharedPitcherState, gameId, queryClient]);

  const getCurrentPitcherName = () => {
    if (!currentGame) return "Unknown Pitcher";
    
    const teamBatting = isTeamBatting();
    
    if (teamBatting) {
      // Team is batting, show opponent pitcher name - use shared state if available
      return sharedPitcherState || (currentGame as any).currentPitcher || "Opponent Pitcher";
    } else {
      // Opponent is batting, show team pitcher name
      const teamPitcher = players?.find(p => p.id === (currentGame as any).currentPitcher);
      return teamPitcher?.playerName || (currentGame as any).currentPitcher || "Team Pitcher";
    }
  };

  // Convert real strike zone data to heatmap format - context sensitive
  const generateHeatmapData = () => {
    if (!allPitches || !currentGame) {
      return Array.from({ length: 9 }, (_, i) => ({
        zone: i + 1,
        count: 0,
        intensity: "very-low"
      }));
    }

    // Determine who's currently pitching based on batting context
    const teamBatting = isTeamBatting();
    
    // Default to empty array to ensure we only show correct pitcher data
    let contextualPitches: any[] = [];
    
    // Only filter if we have specific pitcher context
    if (sharedPitcherState && teamBatting) {
      // If we have a specific opponent pitcher set, filter for that
      contextualPitches = allPitches.filter(pitch => 
        (pitch.atBat as any)?.pitcherName === sharedPitcherState
      );
    } else if (players) {
      // Filter by team/opponent if we have pitcher names
      contextualPitches = allPitches.filter(pitch => {
        const pitcherName = (pitch.atBat as any)?.pitcherName;
        if (!pitcherName) return false;
        
        const isTeamPitcher = players.some(p => 
          p.playerName === pitcherName || 
          p.id === pitcherName
        );
        
        // Show team pitchers when opponent is batting, opponent pitchers when team is batting
        return teamBatting ? !isTeamPitcher : isTeamPitcher;
      });
    }

    // Count pitches by zone
    const zoneCounts: Record<string, number> = {};
    contextualPitches.forEach(pitch => {
      if (pitch.location) {
        zoneCounts[pitch.location] = (zoneCounts[pitch.location] || 0) + 1;
      }
    });

    const maxCount = Math.max(...Object.values(zoneCounts), 1);
    
    return Array.from({ length: 9 }, (_, i) => {
      const zoneNumber = i + 1;
      const count = zoneCounts[zoneNumber.toString()] || 0;
      
      let intensity = "very-low";
      if (count > 0) {
        const ratio = count / maxCount;
        if (ratio >= 0.8) intensity = "very-high";
        else if (ratio >= 0.6) intensity = "high";
        else if (ratio >= 0.4) intensity = "medium";
        else if (ratio >= 0.2) intensity = "low";
      }
      
      return { zone: zoneNumber, count, intensity };
    });
  };

  const heatmapData = generateHeatmapData();

  // Calculate first pitch type breakdown
  const getFirstPitchTypeBreakdown = () => {
    if (!allPitches || !currentGame) {
      return {};
    }

    // Get the same contextual pitches used for heatmap with permissive filtering
    const teamBatting = isTeamBatting();
    
    let contextualPitches = allPitches;
    
    // Only filter if we have specific pitcher context
    if (sharedPitcherState && teamBatting) {
      const filteredPitches = allPitches.filter(pitch => 
        (pitch.atBat as any)?.pitcherName === sharedPitcherState
      );
      if (filteredPitches.length > 0) {
        contextualPitches = filteredPitches;
      }
    } else if (players) {
      const filteredPitches = allPitches.filter(pitch => {
        const pitcherName = (pitch.atBat as any)?.pitcherName;
        if (!pitcherName) return false;
        
        const isTeamPitcher = players.some(p => 
          p.playerName === pitcherName || 
          p.id === pitcherName
        );
        
        return teamBatting ? !isTeamPitcher : isTeamPitcher;
      });
      
      if (filteredPitches.length > 0) {
        contextualPitches = filteredPitches;
      }
    }

    // Filter for only first pitches (pitchNumber === 1)
    const firstPitches = contextualPitches.filter(pitch => pitch.pitchNumber === 1);
    
    if (firstPitches.length === 0) return {};

    // Count pitch types
    const typeCounts: Record<string, number> = {};
    firstPitches.forEach(pitch => {
      if (pitch.pitchType) {
        typeCounts[pitch.pitchType] = (typeCounts[pitch.pitchType] || 0) + 1;
      }
    });

    // Convert to percentages
    const typePercentages: Record<string, number> = {};
    Object.entries(typeCounts).forEach(([type, count]) => {
      typePercentages[type] = Math.round((count / firstPitches.length) * 100);
    });

    return typePercentages;
  };

  const firstPitchTypeBreakdown = getFirstPitchTypeBreakdown();

  // Calculate contextual pitcher statistics using the same filtering logic
  const getContextualPitcherStats = () => {
    if (!allPitches || !currentGame) {
      return {
        strikePercentage: 0,
        firstPitchStrikePercentage: 0,
        totalPitches: 0,
        pitchTypeBreakdown: {},
        swingMissBreakdown: {},
        strikePercentageByType: {}
      };
    }

    const teamBatting = isTeamBatting();
    
    // Use a more permissive filtering logic - include all pitches if pitcher filtering fails
    let contextualPitches = allPitches;
    
    // Only filter if we have specific pitcher context
    if (sharedPitcherState && teamBatting) {
      // If we have a specific opponent pitcher set, filter for that
      const filteredPitches = allPitches.filter(pitch => 
        (pitch.atBat as any)?.pitcherName === sharedPitcherState
      );
      if (filteredPitches.length > 0) {
        contextualPitches = filteredPitches;
      }
    } else if (players) {
      // Only filter by team/opponent if we have pitcher names
      const filteredPitches = allPitches.filter(pitch => {
        const pitcherName = (pitch.atBat as any)?.pitcherName;
        if (!pitcherName) return false;
        
        const isTeamPitcher = players.some(p => 
          p.playerName === pitcherName || 
          p.id === pitcherName
        );
        
        // Show team pitchers when opponent is batting, opponent pitchers when team is batting
        return teamBatting ? !isTeamPitcher : isTeamPitcher;
      });
      
      if (filteredPitches.length > 0) {
        contextualPitches = filteredPitches;
      }
    }

    if (contextualPitches.length === 0) {
      return {
        strikePercentage: 0,
        firstPitchStrikePercentage: 0,
        totalPitches: 0,
        pitchTypeBreakdown: {},
        swingMissBreakdown: {},
        strikePercentageByType: {}
      };
    }

    // Calculate statistics
    const strikes = contextualPitches.filter(p => 
      p.umpireCall === 'called_strike' || p.umpireCall === 'swinging_strike' || p.umpireCall === 'foul' || p.umpireCall === 'in_play'
    ).length;
    
    const strikePercentage = Math.round((strikes / contextualPitches.length) * 100);
    
    const firstPitches = contextualPitches.filter(p => p.pitchNumber === 1);
    const firstPitchStrikes = firstPitches.filter(p => 
      p.umpireCall === 'called_strike' || p.umpireCall === 'swinging_strike' || p.umpireCall === 'foul' || p.umpireCall === 'in_play'
    ).length;
    
    const firstPitchStrikePercentage = firstPitches.length > 0 
      ? Math.round((firstPitchStrikes / firstPitches.length) * 100)
      : 0;

    // Calculate pitch type breakdown
    const typeCounts: Record<string, number> = {};
    contextualPitches.forEach(pitch => {
      if (pitch.pitchType) {
        typeCounts[pitch.pitchType] = (typeCounts[pitch.pitchType] || 0) + 1;
      }
    });

    const pitchTypeBreakdown: Record<string, number> = {};
    Object.entries(typeCounts).forEach(([type, count]) => {
      pitchTypeBreakdown[type] = Math.round((count / contextualPitches.length) * 100);
    });

    // Calculate swing & miss breakdown by pitch type
    const swingMissPitches = contextualPitches.filter(p => p.umpireCall === 'swinging_strike');
    const swingMissBreakdown: Record<string, number> = {};
    
    if (swingMissPitches.length > 0) {
      const swingMissTypeCounts: Record<string, number> = {};
      swingMissPitches.forEach(pitch => {
        if (pitch.pitchType) {
          swingMissTypeCounts[pitch.pitchType] = (swingMissTypeCounts[pitch.pitchType] || 0) + 1;
        }
      });

      Object.entries(swingMissTypeCounts).forEach(([type, count]) => {
        swingMissBreakdown[type] = Math.round((count / swingMissPitches.length) * 100);
      });
    }

    // Calculate strike percentage by pitch type
    const strikePercentageByType: Record<string, { total: number; strikes: number; strikePercentage: number }> = {};
    
    Object.keys(typeCounts).forEach(pitchType => {
      const pitchesOfType = contextualPitches.filter(p => p.pitchType === pitchType);
      const strikesOfType = pitchesOfType.filter(p => 
        p.umpireCall === 'called_strike' || p.umpireCall === 'swinging_strike' || p.umpireCall === 'foul' || p.umpireCall === 'in_play'
      ).length;
      
      strikePercentageByType[pitchType] = {
        total: pitchesOfType.length,
        strikes: strikesOfType,
        strikePercentage: pitchesOfType.length > 0 ? Math.round((strikesOfType / pitchesOfType.length) * 100) : 0
      };
    });

    return {
      strikePercentage,
      firstPitchStrikePercentage,
      totalPitches: contextualPitches.length,
      pitchTypeBreakdown,
      swingMissBreakdown,
      strikePercentageByType
    };
  };

  const contextualStats = getContextualPitcherStats();

  const getZoneColor = (intensity: string) => {
    switch (intensity) {
      case "very-high":
        return "bg-red-500 text-white";
      case "high":
        return "bg-red-400 text-white";
      case "medium":
        return "bg-yellow-300 text-black";
      case "low":
        return "bg-green-200 text-black";
      case "very-low":
        return "bg-green-100 text-black";
      default:
        return "bg-gray-200 text-black";
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h4 className="font-semibold text-gray-900 mb-4">
          Pitcher Zone Tendencies ({getCurrentPitcherName()})
        </h4>
        <div className="bg-gradient-to-br from-baseball-green-50 to-blue-50 rounded-lg p-4">
          <div className="grid grid-cols-3 gap-1 w-32 mx-auto" data-testid="strike-zone-heatmap">
            {heatmapData.map((zone) => (
              <div
                key={zone.zone}
                className={`w-10 h-10 rounded border-2 border-gray-300 flex items-center justify-center text-xs font-bold ${getZoneColor(zone.intensity)}`}
                data-testid={`zone-${zone.zone}`}
                title={`Zone ${zone.zone}: ${zone.count} pitches by ${getCurrentPitcherName()}`}
              >
                {zone.count}
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-gray-600 mt-2">
            {getCurrentPitcherName()}'s zone usage this game
          </p>
        </div>
      </div>

      <div>
        <div className="flex justify-between items-center mb-4">
          <h4 className="font-semibold text-gray-900">
            Key Stats {currentGame ? "(This Game)" : "(All Time)"}
          </h4>
          
          {/* Change Pitcher Button - Show only when team is batting (opponent pitching) */}
          {currentGame && (currentGame.homeTeam 
            ? currentGame.halfInning === "bottom" 
            : currentGame.halfInning === "top") && (
            <button
              onClick={() => {
                // This will be passed as a prop
                if (onChangePitcher) onChangePitcher();
              }}
              className="text-xs px-2 py-1 bg-orange-600 text-white rounded hover:bg-orange-700 transition-colors"
              data-testid="button-change-pitcher-right"
            >
              <i className="fas fa-hand-paper mr-1"></i>Change
            </button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold font-mono text-baseball-green-600" data-testid="text-strike-percentage-detail">
              {contextualStats.strikePercentage}%
            </div>
            <div className="text-xs text-gray-600">Strike %</div>
          </div>
          <div className="text-center">
            <div className="text-xs font-bold font-mono text-blue-600" data-testid="text-pitch-breakdown">
              {contextualStats.pitchTypeBreakdown && Object.keys(contextualStats.pitchTypeBreakdown).length > 0 ? (
                Object.entries(contextualStats.pitchTypeBreakdown)
                  .filter(([_, percentage]) => percentage > 0)
                  .map(([pitchType, percentage]) => (
                    <div key={pitchType} className="leading-tight">
                      {percentage}% {pitchType.charAt(0).toUpperCase() + pitchType.slice(1)}
                    </div>
                  ))
              ) : (
                <div className="text-gray-400">No Data</div>
              )}
            </div>
            <div className="text-xs text-gray-600">Pitch Mix</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold font-mono text-warning-amber" data-testid="text-first-pitch-strikes">
              {contextualStats.firstPitchStrikePercentage}%
            </div>
            <div className="text-xs text-gray-600">First Pitch Strike %</div>
          </div>
          <div className="text-center">
            <div className="text-xs font-bold font-mono text-orange-600" data-testid="text-first-pitch-types">
              {firstPitchTypeBreakdown && Object.keys(firstPitchTypeBreakdown).length > 0 ? (
                Object.entries(firstPitchTypeBreakdown)
                  .filter(([_, percentage]) => percentage > 0)
                  .map(([pitchType, percentage]) => (
                    <div key={pitchType} className="leading-tight">
                      {percentage}% {pitchType.charAt(0).toUpperCase() + pitchType.slice(1)}
                    </div>
                  ))
              ) : (
                <div className="text-gray-400">No Data</div>
              )}
            </div>
            <div className="text-xs text-gray-600">First Pitch Type</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold font-mono text-purple-600" data-testid="text-total-pitches-detail">
              {contextualStats.totalPitches}
            </div>
            <div className="text-xs text-gray-600">Total Pitches</div>
          </div>
        </div>
        
        {/* Strike % by Pitch Type */}
        {contextualStats.strikePercentageByType && Object.keys(contextualStats.strikePercentageByType).length > 0 && (
          <div className="mt-4 pt-4 border-t">
            <div className="text-center mb-3">
              <div className="text-sm font-semibold text-gray-700">Strike % by Pitch Type</div>
            </div>
            <div className="space-y-2">
              {Object.entries(contextualStats.strikePercentageByType)
                .sort(([,a], [,b]) => (b as any).strikePercentage - (a as any).strikePercentage)
                .map(([pitchType, data]: [string, any]) => (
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
                      }`} data-testid={`strike-pct-${pitchType.toLowerCase()}`}>{data.strikePercentage}%</span>
                    </div>
                  </div>
              ))}
            </div>
          </div>
        )}

        {/* Swing & Miss Breakdown */}
        {contextualStats.swingMissBreakdown && Object.keys(contextualStats.swingMissBreakdown).length > 0 && (
          <div className="mt-4 pt-4 border-t">
            <div className="text-center mb-3">
              <div className="text-sm font-semibold text-gray-700">Swing & Miss by Pitch Type</div>
              <div className="text-xs text-gray-500">Effectiveness for generating swinging strikes</div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(contextualStats.swingMissBreakdown)
                .sort(([,a], [,b]) => (b as number) - (a as number))
                .map(([pitchType, percentage]) => (
                  <div key={pitchType} className="text-center bg-red-50 border border-red-200 rounded-lg p-2">
                    <div className="text-lg font-bold font-mono text-red-600" data-testid={`swing-miss-${pitchType.toLowerCase()}`}>
                      {percentage}%
                    </div>
                    <div className="text-xs text-gray-600">{pitchType.charAt(0).toUpperCase() + pitchType.slice(1)}</div>
                  </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
