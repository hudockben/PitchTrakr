import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Game } from "@shared/schema";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import PitchLoggingModal from "./pitch-logging-modal";

interface LiveGameTrackerProps {
  teamId: string;
}

export default function LiveGameTracker({ teamId }: LiveGameTrackerProps) {
  const [isPitchModalOpen, setIsPitchModalOpen] = useState(false);

  const { data: liveGames } = useQuery<Game[]>({
    queryKey: ["/api/teams", teamId, "games", "live"],
    retry: false,
  });

  const currentGame = liveGames?.[0];

  if (!currentGame) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Live Game Tracking
            <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-sm font-medium">
              <i className="fas fa-pause text-xs mr-1"></i>No Live Game
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8">
            <i className="fas fa-baseball-ball text-4xl text-gray-300 mb-4"></i>
            <h3 className="text-lg font-semibold text-gray-900 mb-2">No Active Game</h3>
            <p className="text-gray-600">Start a game to begin live pitch tracking.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            Live Game Tracking
            <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-medium">
              <i className="fas fa-circle text-xs mr-1"></i>Live
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="p-6">
          {/* Game Header */}
          <div className="bg-gradient-to-r from-baseball-green-600 to-baseball-green-700 rounded-lg p-4 mb-6 text-white">
            <div className="flex justify-between items-center">
              <div>
                <h3 className="font-bold text-lg" data-testid={`text-home-team-${currentGame.id}`}>
                  {currentGame.homeTeam ? "Home" : "Away"}
                </h3>
                <p className="text-green-100">
                  vs <span data-testid={`text-opponent-${currentGame.id}`}>{currentGame.opponent}</span>
                </p>
              </div>
              <div className="text-right">
                <div className="text-2xl font-bold font-mono" data-testid={`text-score-${currentGame.id}`}>
                  {currentGame.finalScore || "0-0"}
                </div>
                <div className="text-green-100 text-sm" data-testid={`text-inning-${currentGame.id}`}>
                  {currentGame.halfInning === "top" ? "Top" : "Bottom"} {currentGame.inning}
                </div>
              </div>
            </div>
          </div>

          {/* Current At-Bat */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-semibold text-gray-900">Current At-Bat</h4>
              <Button
                onClick={() => setIsPitchModalOpen(true)}
                className="bg-baseball-green-600 text-white hover:bg-baseball-green-700 transition-colors"
                data-testid="button-log-pitch"
              >
                <i className="fas fa-plus mr-1"></i>Log Pitch
              </Button>
            </div>
            <div className="bg-gray-50 rounded-lg p-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-600">Outs:</span>
                  <span className="font-mono font-medium ml-2" data-testid={`text-outs-${currentGame.id}`}>
                    {currentGame.outs || 0}
                  </span>
                </div>
                <div>
                  <span className="text-gray-600">Status:</span>
                  <span className="font-medium ml-2 capitalize" data-testid={`text-status-${currentGame.id}`}>
                    {currentGame.status}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <PitchLoggingModal
        isOpen={isPitchModalOpen}
        onClose={() => setIsPitchModalOpen(false)}
        gameId={currentGame.id}
      />
    </>
  );
}
