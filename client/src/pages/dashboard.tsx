import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Input } from "@/components/ui/input";
import type { Game } from "@shared/schema";

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { selectedTeam } = useTeam();
  
  // State for editable scores
  const [homeScore, setHomeScore] = useState("0");
  const [awayScore, setAwayScore] = useState("0");
  
  // Get live games to show team matchup
  const { data: liveGames } = useQuery<Game[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "games", "live"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Redirect to home if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!selectedTeam) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <i className="fas fa-baseball-ball animate-spin text-4xl text-baseball-green-600 mb-4"></i>
          <p className="text-gray-600">Loading team data...</p>
        </div>
      </div>
    );
  }

  const currentGame = liveGames?.[0];
  const opponent = currentGame?.opponent || "No Game";
  const isHomeTeam = currentGame?.homeTeam || false;

  return (
    <div className="min-h-screen bg-gray-50">
      <Header />
      <div className="flex">
        <Sidebar />
        <main className="flex-1 overflow-auto">
          <div className="p-6 max-w-7xl mx-auto">
            {/* Scorebug Banner */}
            <div className="bg-gradient-to-r from-slate-800 via-slate-700 to-slate-800 rounded-lg shadow-lg mb-8 overflow-hidden">
              <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-1">
                <div className="text-white text-xs font-semibold tracking-wider">
                  LIVE GAME
                </div>
              </div>
              
              <div className="px-6 py-4">
                <div className="flex items-center justify-between">
                  {/* Away Team */}
                  <div className="flex items-center space-x-4">
                    <div className="text-center">
                      <div className="text-white text-sm font-medium mb-1">
                        {isHomeTeam ? opponent : selectedTeam.name}
                      </div>
                      <div className="text-gray-300 text-xs">
                        {isHomeTeam ? "AWAY" : "AWAY"}
                      </div>
                    </div>
                    <div className="bg-slate-600 rounded-lg px-4 py-2">
                      <Input
                        type="number"
                        value={awayScore}
                        onChange={(e) => setAwayScore(e.target.value)}
                        className="w-16 text-center text-2xl font-bold bg-transparent border-none text-white p-0 h-auto focus:ring-0"
                        min="0"
                        max="99"
                      />
                    </div>
                  </div>

                  {/* VS Separator */}
                  <div className="text-white text-xl font-bold px-4">
                    VS
                  </div>

                  {/* Home Team */}
                  <div className="flex items-center space-x-4">
                    <div className="bg-slate-600 rounded-lg px-4 py-2">
                      <Input
                        type="number"
                        value={homeScore}
                        onChange={(e) => setHomeScore(e.target.value)}
                        className="w-16 text-center text-2xl font-bold bg-transparent border-none text-white p-0 h-auto focus:ring-0"
                        min="0"
                        max="99"
                      />
                    </div>
                    <div className="text-center">
                      <div className="text-white text-sm font-medium mb-1">
                        {isHomeTeam ? selectedTeam.name : opponent}
                      </div>
                      <div className="text-gray-300 text-xs">
                        HOME
                      </div>
                    </div>
                  </div>
                </div>

                {/* Game Info */}
                <div className="mt-4 pt-3 border-t border-slate-600">
                  <div className="flex justify-center items-center space-x-6 text-gray-300 text-sm">
                    {currentGame ? (
                      <>
                        <div>
                          <span className="text-gray-400">Inning:</span> 
                          <span className="text-white ml-1 font-medium">
                            {currentGame.halfInning === "top" ? "Top" : "Bottom"} {currentGame.inning}
                          </span>
                        </div>
                        <div className="h-4 w-px bg-slate-600"></div>
                      </>
                    ) : (
                      <>
                        <div>
                          <span className="text-gray-400">Inning:</span> 
                          <span className="text-white ml-1 font-medium">-- --</span>
                        </div>
                        <div className="h-4 w-px bg-slate-600"></div>
                      </>
                    )}
                    <div className="flex items-center space-x-2">
                      <span className="text-gray-400">Outs:</span>
                      <div className="flex items-center space-x-1 ml-2">
                        {[1, 2, 3].map((dotNumber) => (
                          <div
                            key={dotNumber}
                            className={`w-3 h-3 rounded-full transition-colors duration-200 ${
                              (currentGame?.outs || 0) >= dotNumber
                                ? 'bg-red-500'
                                : 'bg-gray-500'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Strike Zone Areas */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Hitters Zone */}
              <div className="bg-white rounded-lg shadow-lg p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-4 text-center">Hitters Zone</h2>
                <div className="grid grid-cols-3 gap-2 justify-items-center">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((zone) => (
                    <button
                      key={`hitter-${zone}`}
                      onClick={() => console.log(`Hitter zone ${zone} clicked`)}
                      className="bg-blue-100 hover:bg-blue-200 border-2 border-blue-300 rounded-lg flex items-center justify-center text-lg font-bold text-blue-700 transition-colors duration-200 w-12 h-12"
                      data-testid={`hitter-zone-${zone}`}
                    >
                      {zone}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pitchers Zone */}
              <div className="bg-white rounded-lg shadow-lg p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-4 text-center">Pitchers Zone</h2>
                <div className="grid grid-cols-3 gap-2 justify-items-center">
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((zone) => (
                    <button
                      key={`pitcher-${zone}`}
                      onClick={() => console.log(`Pitcher zone ${zone} clicked`)}
                      className="bg-green-100 hover:bg-green-200 border-2 border-green-300 rounded-lg flex items-center justify-center text-lg font-bold text-green-700 transition-colors duration-200 w-12 h-12"
                      data-testid={`pitcher-zone-${zone}`}
                    >
                      {zone}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
