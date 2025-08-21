import { useQuery } from "@tanstack/react-query";

interface StrikeZoneHeatmapProps {
  teamId: string;
}

export default function StrikeZoneHeatmap({ teamId }: StrikeZoneHeatmapProps) {
  const { data: stats } = useQuery<{
    gamesPlayed: number;
    totalPitches: number;
    avgVelocity: number;
    strikePercentage: number;
  }>({
    queryKey: ["/api/teams", teamId, "stats"],
    retry: false,
  });

  // Mock heatmap data - in a real implementation, this would come from pitch location analysis
  const heatmapData = [
    { zone: 1, count: 2, intensity: "low" },
    { zone: 2, count: 8, intensity: "high" },
    { zone: 3, count: 3, intensity: "low" },
    { zone: 4, count: 5, intensity: "medium" },
    { zone: 5, count: 12, intensity: "very-high" },
    { zone: 6, count: 4, intensity: "medium" },
    { zone: 7, count: 1, intensity: "very-low" },
    { zone: 8, count: 6, intensity: "medium" },
    { zone: 9, count: 1, intensity: "very-low" },
  ];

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
          <p className="text-center text-xs text-gray-600 mt-2">Pitches per zone today</p>
        </div>
      </div>

      <div>
        <h4 className="font-semibold text-gray-900 mb-4">Key Stats</h4>
        <div className="grid grid-cols-2 gap-4">
          <div className="text-center">
            <div className="text-2xl font-bold font-mono text-baseball-green-600" data-testid="text-strike-percentage-detail">
              {stats?.strikePercentage ? Math.round(stats.strikePercentage) : 0}%
            </div>
            <div className="text-xs text-gray-600">Strike %</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold font-mono text-blue-600" data-testid="text-avg-velocity-detail">
              {stats?.avgVelocity ? Number(stats.avgVelocity).toFixed(1) : "0.0"}
            </div>
            <div className="text-xs text-gray-600">Avg Velocity</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold font-mono text-warning-amber" data-testid="text-first-pitch-strikes">
              73%
            </div>
            <div className="text-xs text-gray-600">1st Pitch Strike %</div>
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
