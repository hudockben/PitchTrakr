import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/useAuth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format, addDays, isToday, isTomorrow } from "date-fns";

type Game = {
  id: string;
  teamId: string;
  opponent: string;
  gameDate: string;
  homeTeam: boolean;
  status: "scheduled" | "live" | "completed";
  inning: number;
  halfInning: "top" | "bottom";
  outs: number;
  teamScore: number;
  opponentScore: number;
  finalScore?: string;
};

type Pitch = {
  id: string;
  gameId: string;
  atBatId: string;
  pitchType: string;
  result: string;
  x: number;
  y: number;
  velocity?: number;
  isStrike: boolean;
  createdAt?: string;
};

type WeatherData = {
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    windspeed_10m_max: number[];
    winddirection_10m_dominant: number[];
    weathercode: number[];
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation: number[];
    windspeed_10m: number[];
    winddirection_10m: number[];
    weathercode: number[];
  };
};

type Team = {
  id: string;
  name: string;
  location?: string;
};

type PitchTypeBreakdown = Record<string, number>;

const getWeatherIcon = (code: number) => {
  if (code === 0) return "☀️";
  if (code <= 3) return "⛅";
  if (code <= 48) return "🌫️";
  if (code <= 67) return "🌧️";
  if (code <= 77) return "❄️";
  if (code <= 82) return "🌦️";
  if (code <= 99) return "⛈️";
  return "🌤️";
};

const getWindDirection = (degrees: number) => {
  const directions = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return directions[Math.round(degrees / 22.5) % 16];
};

export default function Homeplate() {
  const { user } = useAuth();
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  
  // Get user's teams
  const { data: teams = [] } = useQuery<Team[]>({
    queryKey: ["/api/teams"],
    enabled: !!user,
  });
  
  const selectedTeam = teams[0]; // Use first team for now

  // Get user's location for weather
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        () => {
          // Default to Chicago if location access denied
          setLocation({ lat: 41.8781, lng: -87.6298 });
        }
      );
    } else {
      // Default to Chicago
      setLocation({ lat: 41.8781, lng: -87.6298 });
    }
  }, []);

  // Fetch weather data
  const { data: weather } = useQuery<WeatherData>({
    queryKey: ["weather", location?.lat, location?.lng],
    queryFn: async () => {
      if (!location) return null;
      const response = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${location.lat}&longitude=${location.lng}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,windspeed_10m_max,winddirection_10m_dominant,weathercode&hourly=temperature_2m,precipitation,windspeed_10m,winddirection_10m,weathercode&forecast_days=7&timezone=auto`
      );
      return response.json();
    },
    enabled: !!location,
  });

  // Fetch upcoming games
  const { data: games = [] } = useQuery<Game[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "games"],
    enabled: !!selectedTeam?.id,
  });

  // Fetch live games
  const { data: liveGames = [] } = useQuery<Game[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "games", "live"],
    enabled: !!selectedTeam?.id,
  });

  // Fetch pitching statistics from recent games
  const { data: pitchingStats } = useQuery({
    queryKey: ["pitching-stats", selectedTeam?.id],
    queryFn: async () => {
      if (!selectedTeam?.id) return null;
      
      // Get recent completed games
      const recentGames = games.filter(g => g.status === "completed").slice(-10);
      
      if (recentGames.length === 0) return null;
      
      // Fetch pitches for recent games
      const allPitches: Pitch[] = [];
      for (const game of recentGames) {
        try {
          const response = await fetch(`/api/games/${game.id}/pitches`);
          if (response.ok) {
            const pitches = await response.json();
            allPitches.push(...pitches);
          }
        } catch (error) {
          console.error("Error fetching pitches for game:", game.id, error);
        }
      }
      
      if (allPitches.length === 0) return null;
      
      // Calculate statistics
      const totalPitches = allPitches.length;
      const strikes = allPitches.filter(p => p.isStrike).length;
      const strikePercentage = (strikes / totalPitches) * 100;
      
      // Group pitches by at-bat to find first pitches
      const atBatMap = new Map();
      allPitches.forEach(pitch => {
        if (!atBatMap.has(pitch.atBatId)) {
          atBatMap.set(pitch.atBatId, []);
        }
        atBatMap.get(pitch.atBatId).push(pitch);
      });
      
      // Calculate first pitch strikes
      let firstPitchStrikes = 0;
      let totalFirstPitches = 0;
      atBatMap.forEach((pitches: Pitch[]) => {
        pitches.sort((a: Pitch, b: Pitch) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());
        if (pitches.length > 0) {
          totalFirstPitches++;
          if (pitches[0].isStrike) {
            firstPitchStrikes++;
          }
        }
      });
      
      const firstPitchStrikePercentage = totalFirstPitches > 0 ? (firstPitchStrikes / totalFirstPitches) * 100 : 0;
      
      // Calculate pitch type breakdown
      const pitchTypes: PitchTypeBreakdown = {};
      allPitches.forEach(pitch => {
        pitchTypes[pitch.pitchType] = (pitchTypes[pitch.pitchType] || 0) + 1;
      });
      
      // Calculate average velocity (if available)
      const pitchesWithVelocity = allPitches.filter(p => p.velocity);
      const avgVelocity = pitchesWithVelocity.length > 0 
        ? pitchesWithVelocity.reduce((sum, p) => sum + p.velocity!, 0) / pitchesWithVelocity.length
        : null;
      
      return {
        totalPitches,
        strikePercentage,
        firstPitchStrikePercentage,
        pitchTypes,
        avgVelocity,
        gamesAnalyzed: recentGames.length
      };
    },
    enabled: !!selectedTeam?.id && games.length > 0,
  });

  // Get upcoming games (next 7 days)
  const upcomingGames = games
    .filter(game => {
      const gameDate = new Date(game.gameDate);
      const today = new Date();
      const nextWeek = addDays(today, 7);
      return game.status === "scheduled" && gameDate >= today && gameDate <= nextWeek;
    })
    .sort((a, b) => new Date(a.gameDate).getTime() - new Date(b.gameDate).getTime())
    .slice(0, 5);

  const getGameDayWeather = (gameDate: string) => {
    if (!weather) return null;
    
    const date = format(new Date(gameDate), "yyyy-MM-dd");
    const dayIndex = weather.daily.time.findIndex(d => d === date);
    
    if (dayIndex === -1) return null;
    
    return {
      temp: `${Math.round(weather.daily.temperature_2m_max[dayIndex])}°`,
      icon: getWeatherIcon(weather.daily.weathercode[dayIndex]),
      wind: `${Math.round(weather.daily.windspeed_10m_max[dayIndex])} mph`,
      precipitation: weather.daily.precipitation_sum[dayIndex]
    };
  };

  if (!selectedTeam) {
    return (
      <div className="container mx-auto px-4 py-8">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 mb-4">🏠 Homeplate Dashboard</h1>
          <p className="text-gray-600">Please select a team to view your dashboard.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">🏠 Homeplate</h1>
        <p className="text-gray-600">Your team dashboard with weather, games, and performance insights</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
        {/* Live Game Scorebug */}
        {liveGames.length > 0 && (
          <Card className="lg:col-span-2 xl:col-span-1 border-green-200 bg-green-50">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center">
                <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse mr-2"></div>
                LIVE GAME
              </CardTitle>
            </CardHeader>
            <CardContent>
              {liveGames.map(game => (
                <div key={game.id} className="space-y-3">
                  <div className="flex justify-between items-center">
                    <div className="text-lg font-bold">
                      {selectedTeam.name} vs {game.opponent}
                    </div>
                    <Badge variant="destructive">LIVE</Badge>
                  </div>
                  
                  <div className="bg-white rounded-lg p-4 space-y-2">
                    <div className="flex justify-between text-2xl font-bold">
                      <span className="text-baseball-green-600">{game.teamScore}</span>
                      <span className="text-gray-400">-</span>
                      <span className="text-red-600">{game.opponentScore}</span>
                    </div>
                    
                    <div className="text-center text-sm text-gray-600">
                      {game.halfInning === "top" ? "Top" : "Bottom"} {game.inning}
                      {game.inning === 1 ? "st" : game.inning === 2 ? "nd" : game.inning === 3 ? "rd" : "th"}
                      {" • "}{game.outs} {game.outs === 1 ? "Out" : "Outs"}
                    </div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Weather Forecast */}
        <Card className="border-blue-200 bg-blue-50">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center">
              <i className="fas fa-cloud-sun text-blue-600 mr-2"></i>
              Game Day Weather
            </CardTitle>
          </CardHeader>
          <CardContent>
            {weather && (
              <div className="space-y-4">
                {/* Today's Weather */}
                <div className="bg-white rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium">Today</div>
                      <div className="text-sm text-gray-600">
                        {Math.round(weather.daily.temperature_2m_max[0])}° / {Math.round(weather.daily.temperature_2m_min[0])}°
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl">{getWeatherIcon(weather.daily.weathercode[0])}</div>
                      <div className="text-xs text-gray-600">
                        {getWindDirection(weather.daily.winddirection_10m_dominant[0])} {Math.round(weather.daily.windspeed_10m_max[0])} mph
                      </div>
                    </div>
                  </div>
                  {weather.daily.precipitation_sum[0] > 0 && (
                    <div className="mt-2 text-xs text-blue-600">
                      <i className="fas fa-tint mr-1"></i>
                      {weather.daily.precipitation_sum[0].toFixed(1)}mm rain
                    </div>
                  )}
                </div>

                {/* 3-Day Forecast */}
                <div className="space-y-2">
                  <div className="text-sm font-medium text-gray-700">3-Day Forecast</div>
                  {weather.daily.time.slice(1, 4).map((date, index) => (
                    <div key={date} className="flex items-center justify-between text-sm bg-white rounded p-2">
                      <span>{format(new Date(date), "EEE")}</span>
                      <div className="flex items-center space-x-2">
                        <span>{getWeatherIcon(weather.daily.weathercode[index + 1])}</span>
                        <span>{Math.round(weather.daily.temperature_2m_max[index + 1])}°</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Upcoming Games */}
        <Card className="border-purple-200 bg-purple-50">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center">
              <i className="fas fa-calendar text-purple-600 mr-2"></i>
              Upcoming Games
            </CardTitle>
          </CardHeader>
          <CardContent>
            {upcomingGames.length > 0 ? (
              <div className="space-y-3">
                {upcomingGames.map(game => {
                  const gameDate = new Date(game.gameDate);
                  const weatherInfo = getGameDayWeather(game.gameDate);
                  
                  return (
                    <div key={game.id} className="bg-white rounded-lg p-3 space-y-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <div className="font-medium text-sm">vs {game.opponent}</div>
                          <div className="text-xs text-gray-600">
                            {isToday(gameDate) ? "Today" : 
                             isTomorrow(gameDate) ? "Tomorrow" : 
                             format(gameDate, "MMM d")}
                            {" • "}
                            {format(gameDate, "h:mm a")}
                          </div>
                          <div className="text-xs text-gray-500">
                            {game.homeTeam ? "Home" : "Away"}
                          </div>
                        </div>
                        {weatherInfo && (
                          <div className="text-right">
                            <div className="text-lg">{weatherInfo.icon}</div>
                            <div className="text-xs text-gray-600">{weatherInfo.temp}</div>
                            {weatherInfo.precipitation > 0 && (
                              <div className="text-xs text-blue-600">
                                <i className="fas fa-tint"></i>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center text-gray-500 py-4">
                <i className="fas fa-calendar-plus text-2xl mb-2"></i>
                <p className="text-sm">No upcoming games scheduled</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pitching Statistics */}
        <Card className="lg:col-span-2 xl:col-span-3 border-orange-200 bg-orange-50">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center">
              <i className="fas fa-chart-bar text-orange-600 mr-2"></i>
              Team Pitching Stats
              {pitchingStats && (
                <Badge variant="outline" className="ml-2">
                  Last {pitchingStats.gamesAnalyzed} games
                </Badge>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {pitchingStats ? (
              <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
                <div className="bg-white rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-green-600">
                    {pitchingStats.strikePercentage.toFixed(1)}%
                  </div>
                  <div className="text-sm text-gray-600">Strike %</div>
                </div>
                
                <div className="bg-white rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-blue-600">
                    {pitchingStats.firstPitchStrikePercentage.toFixed(1)}%
                  </div>
                  <div className="text-sm text-gray-600">First Pitch Strike %</div>
                </div>
                
                <div className="bg-white rounded-lg p-4 text-center">
                  <div className="text-2xl font-bold text-purple-600">
                    {pitchingStats.totalPitches}
                  </div>
                  <div className="text-sm text-gray-600">Total Pitches</div>
                </div>
                
                {pitchingStats.avgVelocity && (
                  <div className="bg-white rounded-lg p-4 text-center">
                    <div className="text-2xl font-bold text-red-600">
                      {pitchingStats.avgVelocity.toFixed(1)}
                    </div>
                    <div className="text-sm text-gray-600">Avg Velocity (mph)</div>
                  </div>
                )}
                
                {/* Top Pitch Types */}
                {Object.entries(pitchingStats.pitchTypes)
                  .sort(([,a], [,b]) => (b as number) - (a as number))
                  .slice(0, 2)
                  .map(([type, count]) => (
                    <div key={type} className="bg-white rounded-lg p-4 text-center">
                      <div className="text-2xl font-bold text-gray-700">
                        {count}
                      </div>
                      <div className="text-sm text-gray-600">{type}</div>
                    </div>
                  ))
                }
              </div>
            ) : (
              <div className="text-center text-gray-500 py-8">
                <i className="fas fa-chart-bar text-3xl mb-3"></i>
                <p className="text-sm">No pitching data available</p>
                <p className="text-xs text-gray-400">Complete some games to see statistics</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}