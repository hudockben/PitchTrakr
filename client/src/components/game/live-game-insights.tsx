import { useQuery } from "@tanstack/react-query";

interface LiveGameInsightsProps {
  gameId: string;
}

export default function LiveGameInsights({ gameId }: LiveGameInsightsProps) {
  // Fetch live game pitch data
  const { data: gameStats, isLoading } = useQuery<{
    pitchSequences?: {
      teamHitters: Array<{
        atBatId: string;
        batter: string;
        pitcher: string;
        inning: number;
        halfInning: string;
        result: string;
        pitches: Array<{
          pitchNumber: number;
          pitchType: string;
          velocity: number | null;
          location: string;
          umpireCall: string;
          result: string | null;
        }>;
      }>;
      teamPitchers: Array<{
        atBatId: string;
        batter: string;
        pitcher: string;
        inning: number;
        halfInning: string;
        result: string;
        pitches: Array<{
          pitchNumber: number;
          pitchType: string;
          velocity: number | null;
          location: string;
          umpireCall: string;
          result: string | null;
        }>;
      }>;
    };
  }>({
    queryKey: ["/api/games", gameId, "stats"],
    enabled: !!gameId,
    refetchInterval: 5000, // Refresh every 5 seconds for live updates
    retry: false,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
        <span className="ml-2 text-gray-600">Loading insights...</span>
      </div>
    );
  }

  if (!gameStats?.pitchSequences) {
    return (
      <div className="text-center py-8 text-gray-500">
        <i className="fas fa-baseball-ball text-3xl mb-2"></i>
        <p>Start logging pitches to see live trends and insights!</p>
      </div>
    );
  }

  // Separate team and opponent data for distinct analysis
  const teamPitcherSequences = gameStats.pitchSequences?.teamPitchers || [];
  const teamHitterSequences = gameStats.pitchSequences?.teamHitters || [];

  if (teamPitcherSequences.length === 0 && teamHitterSequences.length === 0) {
    return (
      <div className="text-center py-8 text-gray-500">
        <i className="fas fa-chart-line text-3xl mb-2"></i>
        <p>No pitch data available yet. Start logging to see live insights!</p>
      </div>
    );
  }

  // Function to analyze patterns for a given set of sequences
  const analyzeSequences = (sequences: typeof teamPitcherSequences, label: string) => {
    const firstPitchByInning: Record<number, Record<string, number>> = {};
    const velocityByInning: Record<number, number[]> = {};
    const pitchesPerAtBatByInning: Record<number, number[]> = {};
    const countStrategies: Record<string, Record<string, number>> = { 
      '0-0': {}, '0-1': {}, '0-2': {}, '1-0': {}, '1-1': {}, '1-2': {}, '2-0': {}, '2-1': {}, '2-2': {}, '3-0': {}, '3-1': {}, '3-2': {} 
    };

    sequences.forEach(atBat => {
      const inning = atBat.inning;
      
      // First pitch analysis
      if (atBat.pitches.length > 0) {
        const firstPitch = atBat.pitches[0];
        if (!firstPitchByInning[inning]) firstPitchByInning[inning] = {};
        firstPitchByInning[inning][firstPitch.pitchType] = (firstPitchByInning[inning][firstPitch.pitchType] || 0) + 1;
      }
      
      // Velocity analysis
      if (!velocityByInning[inning]) velocityByInning[inning] = [];
      atBat.pitches.forEach(pitch => {
        if (pitch.velocity) velocityByInning[inning].push(pitch.velocity);
      });
      
      // Pitches per at-bat
      if (!pitchesPerAtBatByInning[inning]) pitchesPerAtBatByInning[inning] = [];
      pitchesPerAtBatByInning[inning].push(atBat.pitches.length);
      
      // Count-specific analysis
      let balls = 0, strikes = 0;
      for (let idx = 0; idx < atBat.pitches.length; idx++) {
        const pitch = atBat.pitches[idx];
        const count = `${balls}-${strikes}`;
        if (countStrategies[count] && idx < atBat.pitches.length - 1) {
          countStrategies[count][pitch.pitchType] = (countStrategies[count][pitch.pitchType] || 0) + 1;
        }
        
        // Update count (for live ball/strike count, not statistics)
        if (pitch.umpireCall === 'ball') balls++;
        else if (pitch.umpireCall === 'called_strike' || pitch.umpireCall === 'swinging_strike' || pitch.umpireCall === 'foul') strikes++;
        else if (pitch.umpireCall === 'in_play') break;
      }
    });

    // Calculate insights for this group
    const insights = [];

    // First-pitch tendency insight
    const firstPitchTotals: Record<string, number> = {};
    Object.values(firstPitchByInning).forEach(inningData => {
      Object.entries(inningData).forEach(([pitchType, count]) => {
        firstPitchTotals[pitchType] = (firstPitchTotals[pitchType] || 0) + count;
      });
    });

    const mostCommonFirstPitch = Object.entries(firstPitchTotals)
      .sort(([,a], [,b]) => (b as number) - (a as number))[0];

    if (mostCommonFirstPitch) {
      const percentage = Math.round((mostCommonFirstPitch[1] / Object.values(firstPitchTotals).reduce((a, b) => a + b, 0)) * 100);
      insights.push({
        type: 'first-pitch',
        title: `${label} First-Pitch`,
        content: `${percentage}% ${mostCommonFirstPitch[0]}s`,
        icon: 'fas fa-bullseye',
        color: percentage >= 50 ? 'text-orange-600' : 'text-blue-600',
        priority: 'high' as const
      });
    }

    // Recent velocity trend (last few innings vs earlier)
    const velocityEntries = Object.entries(velocityByInning)
      .filter(([, velocities]) => Array.isArray(velocities) && velocities.length > 0)
      .map(([inning, velocities]) => ({
        inning: parseInt(inning),
        avgVelocity: (velocities as number[]).reduce((a, b) => a + b, 0) / (velocities as number[]).length
      }))
      .sort((a, b) => a.inning - b.inning);

    if (velocityEntries.length >= 2) {
      const recent = velocityEntries.slice(-2); // Last 2 innings
      const early = velocityEntries.slice(0, 2); // First 2 innings
      
      if (early.length > 0 && recent.length > 0) {
        const earlyAvg = early.reduce((sum, data) => sum + data.avgVelocity, 0) / early.length;
        const recentAvg = recent.reduce((sum, data) => sum + data.avgVelocity, 0) / recent.length;
        const velocityDiff = recentAvg - earlyAvg;
        
        if (Math.abs(velocityDiff) >= 1) {
          insights.push({
            type: 'velocity',
            title: `${label} Velocity`,
            content: `${velocityDiff > 0 ? '+' : ''}${velocityDiff.toFixed(1)} mph recently`,
            icon: velocityDiff > 0 ? 'fas fa-arrow-up' : 'fas fa-arrow-down',
            color: velocityDiff > 0 ? 'text-green-600' : 'text-red-600',
            priority: Math.abs(velocityDiff) >= 2 ? 'high' as const : 'medium' as const
          });
        }
      }
    }

    // Count strategy insight
    const countInsights = Object.entries(countStrategies)
      .filter(([, strategies]) => Object.keys(strategies as Record<string, number>).length > 0)
      .map(([count, strategies]) => {
        const strategiesObj = strategies as Record<string, number>;
        const total = Object.values(strategiesObj).reduce((a, b) => a + b, 0);
        const dominant = Object.entries(strategiesObj)
          .sort(([,a], [,b]) => b - a)[0];
        return {
          count,
          dominantPitch: dominant[0],
          percentage: Math.round((dominant[1] / total) * 100),
          total
        };
      })
      .filter(item => item.percentage >= 60 && item.total >= 2);

    if (countInsights.length > 0) {
      const strongestPattern = countInsights.sort((a, b) => b.percentage - a.percentage)[0];
      insights.push({
        type: 'count-strategy',
        title: `${label} ${strongestPattern.count} Count`,
        content: `${strongestPattern.percentage}% ${strongestPattern.dominantPitch}s`,
        icon: 'fas fa-chess',
        color: 'text-purple-600',
        priority: strongestPattern.percentage >= 75 ? 'high' as const : 'medium' as const
      });
    }

    // Efficiency for this group
    const totalAtBats = sequences.length;
    const totalPitches = sequences.reduce((sum, ab) => sum + ab.pitches.length, 0);
    const avgPitchesPerAB = totalAtBats > 0 ? (totalPitches / totalAtBats).toFixed(1) : "0";

    if (totalAtBats > 0) {
      insights.push({
        type: 'efficiency',
        title: `${label} Efficiency`,
        content: `${avgPitchesPerAB} pitches/AB`,
        icon: 'fas fa-tachometer-alt',
        color: parseFloat(avgPitchesPerAB) <= 4 ? 'text-green-600' : parseFloat(avgPitchesPerAB) >= 6 ? 'text-red-600' : 'text-blue-600',
        priority: 'medium' as const
      });
    }

    return { insights, totalAtBats, totalPitches, firstPitchTotals, velocityByInning };
  };

  // Analyze team pitching (vs opponent hitters)
  const teamPitchingAnalysis = analyzeSequences(teamPitcherSequences, "Our Pitching");
  
  // Analyze team hitting (vs opponent pitchers)  
  const teamHittingAnalysis = analyzeSequences(teamHitterSequences, "Opponent Pitching");

  // Combine insights, prioritizing team pitching insights first
  const allInsights = [
    ...teamPitchingAnalysis.insights,
    ...teamHittingAnalysis.insights
  ];

  // Sort insights by priority
  const priorityOrder = { high: 3, medium: 2, low: 1 };
  allInsights.sort((a, b) => priorityOrder[b.priority] - priorityOrder[a.priority]);

  const totalAtBats = teamPitchingAnalysis.totalAtBats + teamHittingAnalysis.totalAtBats;
  const totalPitches = teamPitchingAnalysis.totalPitches + teamHittingAnalysis.totalPitches;

  return (
    <div className="space-y-6">
      {/* Team Analysis Tabs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Our Team Pitching Insights */}
        {teamPitcherSequences.length > 0 && (
          <div className="bg-gradient-to-r from-green-50 to-emerald-50 rounded-lg p-4 border border-green-200">
            <div className="flex items-center mb-3">
              <i className="fas fa-baseball-ball text-green-600 mr-2"></i>
              <h4 className="font-semibold text-green-800">Our Pitching Analysis</h4>
            </div>
            <div className="space-y-2">
              {teamPitchingAnalysis.insights.map((insight, index) => (
                <div key={index} className="bg-white rounded p-3 border border-green-100">
                  <div className="flex items-start space-x-2">
                    <div className={`${insight.color} text-sm flex-shrink-0`}>
                      <i className={insight.icon}></i>
                    </div>
                    <div className="min-w-0">
                      <h6 className="font-medium text-gray-900 text-xs mb-1">
                        {insight.title}
                      </h6>
                      <p className="text-xs text-gray-700">
                        {insight.content}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
              {teamPitchingAnalysis.insights.length === 0 && (
                <p className="text-sm text-green-700">No patterns detected yet. Keep pitching!</p>
              )}
            </div>
          </div>
        )}

        {/* Opponent Pitching Insights */}
        {teamHitterSequences.length > 0 && (
          <div className="bg-gradient-to-r from-red-50 to-rose-50 rounded-lg p-4 border border-red-200">
            <div className="flex items-center mb-3">
              <i className="fas fa-crosshairs text-red-600 mr-2"></i>
              <h4 className="font-semibold text-red-800">Opponent Pitching Analysis</h4>
            </div>
            <div className="space-y-2">
              {teamHittingAnalysis.insights.map((insight, index) => (
                <div key={index} className="bg-white rounded p-3 border border-red-100">
                  <div className="flex items-start space-x-2">
                    <div className={`${insight.color} text-sm flex-shrink-0`}>
                      <i className={insight.icon}></i>
                    </div>
                    <div className="min-w-0">
                      <h6 className="font-medium text-gray-900 text-xs mb-1">
                        {insight.title}
                      </h6>
                      <p className="text-xs text-gray-700">
                        {insight.content}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
              {teamHittingAnalysis.insights.length === 0 && (
                <p className="text-sm text-red-700">No patterns detected yet. Keep hitting!</p>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Overall Game Stats */}
      <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-4 border border-blue-200">
        <h4 className="font-semibold text-blue-800 mb-3 flex items-center">
          <i className="fas fa-chart-bar mr-2"></i>
          Game Overview
        </h4>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
          <div>
            <div className="text-lg font-bold text-blue-600">{totalAtBats}</div>
            <div className="text-xs text-gray-600">Total At-Bats</div>
          </div>
          <div>
            <div className="text-lg font-bold text-blue-600">{totalPitches}</div>
            <div className="text-xs text-gray-600">Total Pitches</div>
          </div>
          <div>
            <div className="text-lg font-bold text-blue-600">{teamPitcherSequences.length}</div>
            <div className="text-xs text-gray-600">Our ABs Pitched</div>
          </div>
          <div>
            <div className="text-lg font-bold text-blue-600">{teamHitterSequences.length}</div>
            <div className="text-xs text-gray-600">Our ABs Hit</div>
          </div>
        </div>
      </div>

      {totalAtBats === 0 && (
        <div className="text-center py-8 text-gray-500">
          <i className="fas fa-search text-3xl mb-2"></i>
          <p>Keep logging pitches to see more detailed trends and patterns!</p>
        </div>
      )}
    </div>
  );
}