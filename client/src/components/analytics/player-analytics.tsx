import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Game } from "@shared/schema";

interface PlayerAnalyticsProps {
  teamId: string;
}

export default function PlayerAnalytics({ teamId }: PlayerAnalyticsProps) {
  const [selectedPlayer, setSelectedPlayer] = useState<string>("");

  const { data: players } = useQuery<any[]>({
    queryKey: ["/api/teams", teamId, "players"],
    enabled: !!teamId,
    retry: false,
  });

  const { data: liveGames } = useQuery<Game[]>({
    queryKey: ["/api/teams", teamId, "games", "live"],
    retry: false,
  });

  const { data: gamePitches } = useQuery<any[]>({
    queryKey: ["/api/games", liveGames?.[0]?.id, "pitches"],
    enabled: !!liveGames?.[0]?.id,
    retry: false,
  });

  // Calculate player statistics
  const getPlayerStats = (playerName: string) => {
    if (!gamePitches || !playerName) {
      return {
        totalPitches: 0,
        strikes: 0,
        balls: 0,
        atBats: 0,
        pitchTypes: {},
        zones: {}
      };
    }

    const playerPitches = gamePitches.filter(pitch => 
      pitch.atBat?.batterName === playerName
    );

    const strikes = playerPitches.filter(p => 
      p.umpireCall === 'strike' || p.umpireCall === 'foul'
    ).length;
    
    const balls = playerPitches.filter(p => p.umpireCall === 'ball').length;
    
    const atBats = new Set(playerPitches.map(p => p.atBatId)).size;

    // Pitch type breakdown
    const pitchTypes: Record<string, number> = {};
    playerPitches.forEach(pitch => {
      if (pitch.pitchType) {
        pitchTypes[pitch.pitchType] = (pitchTypes[pitch.pitchType] || 0) + 1;
      }
    });

    // Zone breakdown
    const zones: Record<string, number> = {};
    playerPitches.forEach(pitch => {
      if (pitch.location) {
        zones[pitch.location] = (zones[pitch.location] || 0) + 1;
      }
    });

    return {
      totalPitches: playerPitches.length,
      strikes,
      balls,
      atBats,
      pitchTypes,
      zones
    };
  };

  const selectedPlayerStats = getPlayerStats(selectedPlayer);
  const strikePercentage = selectedPlayerStats.totalPitches > 0 
    ? Math.round((selectedPlayerStats.strikes / selectedPlayerStats.totalPitches) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {/* Player Selection */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Select Player for Analysis
        </label>
        <select 
          value={selectedPlayer}
          onChange={(e) => setSelectedPlayer(e.target.value)}
          className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-baseball-green-500 focus:border-baseball-green-500"
          data-testid="select-player-analytics"
        >
          <option value="">Choose a player...</option>
          {players?.map(player => (
            <option key={player.id} value={player.playerName}>
              {player.playerName}
            </option>
          )) || []}
        </select>
      </div>

      {selectedPlayer ? (
        <div className="space-y-6">
          {/* Player Overview */}
          <div className="bg-gradient-to-r from-purple-50 to-blue-50 rounded-lg p-6">
            <div className="flex items-center gap-2 mb-4">
              <i className="fas fa-user-circle text-2xl text-purple-600"></i>
              <h3 className="text-lg font-semibold text-gray-900">{selectedPlayer} Performance Analysis</h3>
            </div>
            
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <div className="text-2xl font-bold text-purple-600" data-testid="player-at-bats">
                  {selectedPlayerStats.atBats}
                </div>
                <div className="text-sm text-gray-600">At Bats</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-blue-600" data-testid="player-total-pitches">
                  {selectedPlayerStats.totalPitches}
                </div>
                <div className="text-sm text-gray-600">Total Pitches</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-green-600" data-testid="player-strikes">
                  {selectedPlayerStats.strikes}
                </div>
                <div className="text-sm text-gray-600">Strikes</div>
              </div>
              <div className="text-center">
                <div className="text-2xl font-bold text-red-600" data-testid="player-balls">
                  {selectedPlayerStats.balls}
                </div>
                <div className="text-sm text-gray-600">Balls</div>
              </div>
            </div>

            <div className="mt-4 text-center">
              <div className="text-3xl font-bold text-baseball-green-600">
                {strikePercentage}%
              </div>
              <div className="text-sm text-gray-600">Strike Percentage</div>
            </div>
          </div>

          {/* Pitch Type Breakdown */}
          {Object.keys(selectedPlayerStats.pitchTypes).length > 0 && (
            <div className="bg-white rounded-lg border p-4">
              <h4 className="font-medium text-gray-900 mb-3">Pitch Types Faced</h4>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {Object.entries(selectedPlayerStats.pitchTypes).map(([pitchType, count]) => (
                  <div key={pitchType} className="bg-gray-50 rounded-lg p-3 text-center">
                    <div className="text-lg font-bold text-gray-900">{count}</div>
                    <div className="text-sm text-gray-600 capitalize">{pitchType}</div>
                    <div className="text-xs text-gray-500">
                      {Math.round((count / selectedPlayerStats.totalPitches) * 100)}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Zone Analysis */}
          {Object.keys(selectedPlayerStats.zones).length > 0 && (
            <div className="bg-white rounded-lg border p-4">
              <h4 className="font-medium text-gray-900 mb-3">Zone Distribution</h4>
              <div className="grid grid-cols-3 md:grid-cols-4 gap-3">
                {Object.entries(selectedPlayerStats.zones)
                  .sort(([a], [b]) => parseInt(a) - parseInt(b))
                  .map(([zone, count]) => (
                    <div key={zone} className="bg-blue-50 rounded-lg p-3 text-center">
                      <div className="text-lg font-bold text-blue-600">{count}</div>
                      <div className="text-sm text-gray-600">Zone {zone}</div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-12">
          <i className="fas fa-user-circle text-6xl text-purple-300 mb-4"></i>
          <h3 className="text-xl font-medium text-gray-900 mb-2">Player Performance Analytics</h3>
          <p className="text-gray-600 mb-4">Choose a player from the dropdown to view detailed performance metrics</p>
          <div className="bg-purple-50 rounded-lg p-4 max-w-md mx-auto">
            <p className="text-sm text-purple-700">
              📊 View individual batting statistics<br/>
              🎯 Analyze pitch type preferences<br/>
              📍 See strike zone patterns
            </p>
          </div>
        </div>
      )}
    </div>
  );
}