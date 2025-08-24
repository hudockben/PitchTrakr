import { useQuery } from "@tanstack/react-query";
import type { Game } from "@shared/schema";

interface StrikeZoneHeatmapProps {
  teamId: string;
}

export default function StrikeZoneHeatmap({ teamId }: StrikeZoneHeatmapProps) {
  // Get live games to check if there's a current game
  const { data: liveGames } = useQuery<Game[]>({
    queryKey: ["/api/teams", teamId, "games", "live"],
    retry: false,
  });

  const currentGame = liveGames?.[0];

  // Debug logging
  console.log("StrikeZoneHeatmap - liveGames:", liveGames);
  console.log("StrikeZoneHeatmap - currentGame:", currentGame);
  console.log("StrikeZoneHeatmap - teamId:", teamId);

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

  // Convert real strike zone data to heatmap format
  const generateHeatmapData = () => {
    if (!stats?.strikeZoneData) {
      // Default empty zones if no data
      return Array.from({ length: 9 }, (_, i) => ({
        zone: i + 1,
        count: 0,
        intensity: "very-low"
      }));
    }

    const zoneData = stats.strikeZoneData;
    const maxCount = Math.max(...zoneData.map(z => z.count), 1);
    
    return Array.from({ length: 9 }, (_, i) => {
      const zoneNumber = i + 1;
      const zoneEntry = zoneData.find(z => z.zone === zoneNumber.toString());
      const count = zoneEntry?.count || 0;
      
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

  const heatmapData = generateHeatmapData();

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
        <h4 className="font-semibold text-gray-900 mb-4">Strike Zone Activity</h4>
        <div className="bg-gradient-to-br from-baseball-green-50 to-blue-50 rounded-lg p-4">
          <div className="grid grid-cols-3 gap-1 w-32 mx-auto" data-testid="strike-zone-heatmap">
            {heatmapData.map((zone) => (
              <div
                key={zone.zone}
                className={`w-10 h-10 rounded border-2 border-gray-300 flex items-center justify-center text-xs font-bold ${getZoneColor(zone.intensity)}`}
                data-testid={`zone-${zone.zone}`}
                title={`Zone ${zone.zone}: ${zone.count} pitches`}
              >
                {zone.count}
              </div>
            ))}
          </div>
          <p className="text-center text-xs text-gray-600 mt-2">
            Pitches per zone {currentGame ? "this game" : "all time"}
          </p>
        </div>
      </div>

      <div>
        <h4 className="font-semibold text-gray-900 mb-4">
          Key Stats {currentGame ? "(This Game)" : "(All Time)"}
        </h4>
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold font-mono text-baseball-green-600" data-testid="text-strike-percentage-detail">
              {stats?.strikePercentage ? Math.round(stats.strikePercentage) : 0}%
            </div>
            <div className="text-xs text-gray-600">Strike %</div>
          </div>
          <div className="text-center">
            <div className="text-xs font-bold font-mono text-blue-600" data-testid="text-pitch-breakdown">
              {stats?.pitchTypeBreakdown && Object.keys(stats.pitchTypeBreakdown).length > 0 ? (
                Object.entries(stats.pitchTypeBreakdown)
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
              {stats?.firstPitchStrikePercentage ? Math.round(stats.firstPitchStrikePercentage) : 0}%
            </div>
            <div className="text-xs text-gray-600">First Pitch Strike %</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold font-mono text-purple-600" data-testid="text-total-pitches-detail">
              {stats?.totalPitches || 0}
            </div>
            <div className="text-xs text-gray-600">Total Pitches</div>
          </div>
        </div>
      </div>
    </div>
  );
}
