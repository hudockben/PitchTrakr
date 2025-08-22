import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import StrikeZoneHeatmap from "./strike-zone-heatmap";
import type { Game } from "@shared/schema";

interface ComprehensiveHeatmapsProps {
  teamId: string;
}

export default function ComprehensiveHeatmaps({ teamId }: ComprehensiveHeatmapsProps) {
  const [selectedPlayer, setSelectedPlayer] = useState<string>("");

  // Get live games to check if there's a current game
  const { data: liveGames } = useQuery<Game[]>({
    queryKey: ["/api/teams", teamId, "games", "live"],
    retry: false,
  });

  const { data: players } = useQuery<any[]>({
    queryKey: ["/api/teams", teamId, "players"],
    enabled: !!teamId,
    retry: false,
  });

  // Get pitches for current game
  const { data: gamePitches } = useQuery<any[]>({
    queryKey: ["/api/games", liveGames?.[0]?.id, "pitches"],
    enabled: !!liveGames?.[0]?.id,
    retry: false,
  });

  const currentGame = liveGames?.[0];

  // Generate player-specific heatmap data
  const generatePlayerHeatmapData = (playerName: string) => {
    if (!gamePitches || !playerName) {
      return Array.from({ length: 9 }, (_, i) => ({
        zone: i + 1,
        count: 0,
        intensity: "very-low"
      }));
    }

    const playerPitches = gamePitches.filter(pitch => 
      pitch.atBat?.batterName === playerName
    );

    // Count pitches by zone
    const zoneCounts: Record<string, number> = {};
    playerPitches.forEach(pitch => {
      if (pitch.location) {
        zoneCounts[pitch.location] = (zoneCounts[pitch.location] || 0) + 1;
      }
    });

    const maxCount = Math.max(...Object.values(zoneCounts), 1);
    
    return Array.from({ length: 9 }, (_, i) => {
      const zoneNumber = i + 1;
      const count = zoneCounts[zoneNumber.toString()] || 0;
      
      // Calculate intensity based on count relative to max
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

  const getZoneColor = (intensity: string) => {
    switch (intensity) {
      case "very-high": return "bg-red-500 text-white";
      case "high": return "bg-red-400 text-white";
      case "medium": return "bg-yellow-300 text-black";
      case "low": return "bg-green-200 text-black";
      case "very-low": return "bg-green-100 text-black";
      default: return "bg-gray-200 text-black";
    }
  };

  const playerHeatmapData = generatePlayerHeatmapData(selectedPlayer);

  return (
    <div className="space-y-6">
      <Tabs defaultValue="team" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="team" data-testid="heatmap-tab-team">Team Overall</TabsTrigger>
          <TabsTrigger value="player" data-testid="heatmap-tab-player">By Player</TabsTrigger>
          <TabsTrigger value="game" data-testid="heatmap-tab-game">Current Game</TabsTrigger>
        </TabsList>
        
        <TabsContent value="team" className="space-y-4">
          <div>
            <h4 className="font-medium text-gray-900 mb-4">Team Strike Zone Performance</h4>
            <StrikeZoneHeatmap teamId={teamId} />
          </div>
        </TabsContent>
        
        <TabsContent value="player" className="space-y-4">
          <div>
            <h4 className="font-medium text-gray-900 mb-4">Player-Specific Analysis</h4>
            
            {currentGame && players?.length ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Player
                  </label>
                  <select 
                    value={selectedPlayer}
                    onChange={(e) => setSelectedPlayer(e.target.value)}
                    className="block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-baseball-green-500 focus:border-baseball-green-500"
                    data-testid="select-player-heatmap"
                  >
                    <option value="">Choose a player...</option>
                    {players.map(player => (
                      <option key={player.id} value={player.playerName}>
                        {player.playerName}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedPlayer && (
                  <div className="bg-gradient-to-br from-blue-50 to-purple-50 rounded-lg p-4">
                    <h5 className="font-medium text-gray-900 mb-3">{selectedPlayer} - Strike Zone Activity</h5>
                    <div className="grid grid-cols-3 gap-1 w-32 mx-auto" data-testid="player-strike-zone-heatmap">
                      {playerHeatmapData.map((zone) => (
                        <div
                          key={zone.zone}
                          className={`w-10 h-10 rounded border-2 border-gray-300 flex items-center justify-center text-xs font-bold ${getZoneColor(zone.intensity)}`}
                          data-testid={`player-zone-${zone.zone}`}
                          title={`Zone ${zone.zone}: ${zone.count} pitches to ${selectedPlayer}`}
                        >
                          {zone.count}
                        </div>
                      ))}
                    </div>
                    <p className="text-center text-xs text-gray-600 mt-2">
                      Pitches to {selectedPlayer} this game
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-center py-8">
                <i className="fas fa-user-slash text-4xl text-gray-300 mb-4"></i>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Active Game</h3>
                <p className="text-gray-600">Player analysis requires an active game with pitch data</p>
              </div>
            )}
          </div>
        </TabsContent>
        
        <TabsContent value="game" className="space-y-4">
          <div>
            <h4 className="font-medium text-gray-900 mb-4">Current Game Heat Map</h4>
            {currentGame ? (
              <div className="space-y-4">
                <div className="bg-gradient-to-r from-baseball-green-50 to-blue-50 rounded-lg p-4">
                  <div className="flex justify-between items-center mb-4">
                    <div>
                      <h5 className="font-medium text-gray-900">Live Game Analysis</h5>
                      <p className="text-sm text-gray-600">
                        {currentGame.homeTeam ? "Home" : "Away"} vs {currentGame.opponent}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-lg font-bold text-baseball-green-600">
                        {currentGame.halfInning === "top" ? "Top" : "Bottom"} {currentGame.inning}
                      </div>
                      <div className="text-sm text-gray-600">
                        {gamePitches?.length || 0} total pitches
                      </div>
                    </div>
                  </div>
                </div>
                
                {/* Use the team heatmap but with current game context */}
                <StrikeZoneHeatmap teamId={teamId} />
              </div>
            ) : (
              <div className="text-center py-8">
                <i className="fas fa-baseball-ball text-4xl text-gray-300 mb-4"></i>
                <h3 className="text-lg font-medium text-gray-900 mb-2">No Active Game</h3>
                <p className="text-gray-600">Start a game to see live heat map analysis</p>
              </div>
            )}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}