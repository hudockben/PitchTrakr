import { useEffect, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useAuth } from "@/hooks/useAuth";
import { useTeam } from "@/contexts/TeamContext";
import { useToast } from "@/hooks/use-toast";
import { useOnboarding } from "@/hooks/useOnboarding";
import { useIsMobile } from "@/hooks/use-mobile";
import Header from "@/components/layout/header";
import Sidebar from "@/components/layout/sidebar";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import type { Game, TeamPlayer } from "@shared/schema";

export default function Dashboard() {
  const { toast } = useToast();
  const { isAuthenticated, isLoading } = useAuth();
  const { selectedTeam } = useTeam();
  const { isOnboardingCompleted, startOnboarding } = useOnboarding();
  const isMobile = useIsMobile();
  
  // State for editable scores
  const [homeScore, setHomeScore] = useState("0");
  const [awayScore, setAwayScore] = useState("0");
  
  // Update scores in database  
  const updateScoresMutation = useMutation({
    mutationFn: async ({ teamScore, opponentScore }: { teamScore: number, opponentScore: number }) => {
      if (!currentGame?.id) throw new Error("No active game");
      await apiRequest("PATCH", `/api/games/${currentGame.id}`, {
        teamScore,
        opponentScore
      });
    },
    onSuccess: () => {
      // Refetch game data to update UI
      queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "games", "live"] });
    },
    onError: (error: any) => {
      console.error("Error updating scores:", error);
      toast({
        title: "Error",
        description: "Failed to update scores",
        variant: "destructive",
      });
    },
  });
  
  // State for pitch tracking
  const [selectedZone, setSelectedZone] = useState<number | null>(null);
  const [selectedPitchType, setSelectedPitchType] = useState<string>("");
  const [selectedOutcome, setSelectedOutcome] = useState<string>("");
  const [selectedVelocity, setSelectedVelocity] = useState<string>("");
  
  // State for count tracking
  const [balls, setBalls] = useState(0);
  const [strikes, setStrikes] = useState(0);
  const [outs, setOuts] = useState(0);
  
  // State for heatmap tracking
  const [heatMap, setHeatMap] = useState<Record<number, number>>({});
  const [currentInning, setCurrentInning] = useState<"top" | "bottom">("top");
  
  // State for pitch analytics
  const [pitchLog, setPitchLog] = useState<Array<{
    zone: number;
    pitchType: string;
    outcome: string;
    isFirstPitch: boolean;
  }>>([]);
  const [isFirstPitch, setIsFirstPitch] = useState(true);
  
  // State for pitcher selection
  const [currentPitcher, setCurrentPitcher] = useState("");
  const [teamPitcher, setTeamPitcher] = useState(""); // Team's pitcher
  const [opponentPitcher, setOpponentPitcher] = useState(""); // Opponent's pitcher
  
  // State for batter selection
  const [currentBatter, setCurrentBatter] = useState("");
  const [teamBatter, setTeamBatter] = useState(""); // Team's batter
  const [opponentBatter, setOpponentBatter] = useState(""); // Opponent's batter
  const [isEditingOpponentBatter, setIsEditingOpponentBatter] = useState(false); // Track if user is editing
  
  // State for adding new players
  const [isAddingTeamPlayer, setIsAddingTeamPlayer] = useState(false);
  const [isAddingOpponentPlayer, setIsAddingOpponentPlayer] = useState(false);
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerPosition, setNewPlayerPosition] = useState("");
  const [addPlayerType, setAddPlayerType] = useState<"pitcher" | "batter">("pitcher"); // Track what type of player we're adding
  
  // State for custom opponent players
  const [customOpponentPitchers, setCustomOpponentPitchers] = useState<string[]>([]);
  const [customOpponentBatters, setCustomOpponentBatters] = useState<string[]>([]);
  
  // Query client for cache invalidation
  const queryClient = useQueryClient();
  
  // Get live games to show team matchup
  const { data: liveGames } = useQuery<Game[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "games", "live"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Get team players for pitcher selection
  const { data: players } = useQuery<TeamPlayer[]>({
    queryKey: ["/api/teams", selectedTeam?.id, "players"],
    enabled: !!selectedTeam?.id,
    retry: false,
  });

  // Get current game and team info first
  const currentGame = liveGames?.[0];
  const opponent = currentGame?.opponent || "No Game";
  const isHomeTeam = currentGame?.homeTeam || false;

  // Get unique players from current game to populate opponent dropdowns
  const { data: gamePlayers } = useQuery<{ pitchers: string[]; batters: string[] }>({
    queryKey: ["/api/games", currentGame?.id, "players"],
    enabled: !!currentGame?.id,
    retry: false,
  });

  // Get pitcher-specific pitch data from database
  const { data: pitcherPitchData } = useQuery<any[]>({
    queryKey: ["/api/games", currentGame?.id, "pitches", "by-pitcher", currentPitcher],
    enabled: !!currentGame?.id && !!currentPitcher && currentPitcher !== "No Pitcher",
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (!currentGame?.id || !currentPitcher || currentPitcher === "No Pitcher") return [];
      
      // Get the actual pitcher name to send to server
      const pitcherName = isTeamPitching() 
        ? (players?.find(p => p.id === currentPitcher)?.playerName || currentPitcher)
        : currentPitcher;
      
      const response = await fetch(`/api/games/${currentGame.id}/pitches?pitcher=${encodeURIComponent(pitcherName)}`, {
        credentials: "include",
      });
      if (!response.ok) return [];
      return response.json();
    },
  });

  // Get batter-specific pitch data from database
  const { data: batterPitchData } = useQuery<any[]>({
    queryKey: ["/api/games", currentGame?.id, "pitches", "by-batter", currentBatter],
    enabled: !!currentGame?.id && !!currentBatter && currentBatter !== "No Batter",
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      if (!currentGame?.id || !currentBatter || currentBatter === "No Batter") return [];
      
      // Get the actual batter name to send to server
      const batterName = isTeamBatting() 
        ? (players?.find(p => p.id === currentBatter)?.playerName || currentBatter)
        : currentBatter;
      
      const response = await fetch(`/api/games/${currentGame.id}/pitches?batter=${encodeURIComponent(batterName)}`, {
        credentials: "include",
      });
      if (!response.ok) return [];
      return response.json();
    },
  });

  // Determine which team is currently pitching
  const isTeamPitching = () => {
    if (!currentGame) return true;
    // Team pitches when opponent bats
    // Home team bats in bottom, away team bats in top
    if (isHomeTeam) {
      return currentGame.halfInning === "top"; // Home team pitches when away team bats (top)
    } else {
      return currentGame.halfInning === "bottom"; // Away team pitches when home team bats (bottom)
    }
  };

  // Determine which team is currently batting (opposite of pitching)
  const isTeamBatting = () => {
    if (!currentGame) return false;
    // Team bats when opponent pitches
    // Home team bats in bottom, away team bats in top
    if (isHomeTeam) {
      return currentGame.halfInning === "bottom"; // Home team bats in bottom inning
    } else {
      return currentGame.halfInning === "top"; // Away team bats in top inning
    }
  };

  // Only trigger onboarding for truly first-time users (not every login)
  useEffect(() => {
    if (isAuthenticated && selectedTeam && !isOnboardingCompleted) {
      // Check if this is a brand new user (no previous onboarding record)
      const hasSeenOnboarding = localStorage.getItem('pitchtrak_onboarding_seen');
      
      if (!hasSeenOnboarding) {
        // Mark that user has seen onboarding attempt
        localStorage.setItem('pitchtrak_onboarding_seen', 'true');
        
        // Start onboarding after a brief delay to let the page load
        const timer = setTimeout(() => {
          startOnboarding();
        }, 1000);
        return () => clearTimeout(timer);
      }
    }
  }, [isAuthenticated, selectedTeam, isOnboardingCompleted, startOnboarding]);

  // Auto-select first pitcher when players load and no pitcher is selected
  useEffect(() => {
    if (players && players.length > 0 && !teamPitcher && liveGames && liveGames.length > 0) {
      // Auto-select the first pitcher in the roster for convenience
      const firstPitcher = players.find(p => p.position?.toLowerCase().includes('p')) || players[0];
      if (firstPitcher) {
        setTeamPitcher(firstPitcher.id!);
      }
    }
  }, [players, teamPitcher, liveGames]);

  // Auto-select opponent pitcher if not set
  useEffect(() => {
    if (liveGames && liveGames.length > 0 && !opponentPitcher) {
      setOpponentPitcher("Rodon");
    }
  }, [liveGames, opponentPitcher]);

  // Automatically switch pitcher based on which team is pitching
  useEffect(() => {
    if (currentGame) {
      const teamPitching = isTeamPitching();
      if (teamPitching && teamPitcher) {
        setCurrentPitcher(teamPitcher);
      } else if (!teamPitching && opponentPitcher) {
        setCurrentPitcher(opponentPitcher);
      }
    }
  }, [currentGame?.halfInning, teamPitcher, opponentPitcher, currentGame]);

  // Auto-select first batter when players load and no batter is selected
  useEffect(() => {
    if (players && players.length > 0 && !teamBatter && liveGames && liveGames.length > 0) {
      // Auto-select the first non-pitcher for convenience
      const firstBatter = players.find(p => !p.position?.toLowerCase().includes('p')) || players[0];
      if (firstBatter) {
        setTeamBatter(firstBatter.id!);
      }
    }
  }, [players, teamBatter, liveGames]);

  // Auto-select opponent batter if not set (only when not actively editing)
  useEffect(() => {
    if (liveGames && liveGames.length > 0 && !opponentBatter && !isEditingOpponentBatter) {
      setOpponentBatter("Rodriguez");
    }
  }, [liveGames, opponentBatter, isEditingOpponentBatter]);

  // Automatically switch batter based on which team is batting
  useEffect(() => {
    if (currentGame) {
      const teamBatting = isTeamBatting();
      if (teamBatting && teamBatter) {
        setCurrentBatter(teamBatter);
      } else if (!teamBatting && opponentBatter) {
        setCurrentBatter(opponentBatter);
      }
    }
  }, [currentGame?.halfInning, teamBatter, opponentBatter, currentGame]);

  // Reset count when inning changes
  useEffect(() => {
    if (currentGame) {
      setBalls(0);
      setStrikes(0);
    }
  }, [currentGame?.inning, currentGame?.halfInning]);

  // Function to handle adding new team player
  const handleAddTeamPlayer = async () => {
    if (!newPlayerName.trim() || !selectedTeam?.id) return;
    
    try {
      const playerData = {
        playerName: newPlayerName.trim(),
        position: newPlayerPosition.trim() || "Unknown",
      };
      
      const response = await apiRequest("POST", `/api/teams/${selectedTeam.id}/players`, playerData);
      const newPlayer = await response.json();
      
      // Invalidate the players query to refetch the updated list
      queryClient.invalidateQueries({
        queryKey: ["/api/teams", selectedTeam.id, "players"],
      });
      
      // Set the new player as the current selection
      if (addPlayerType === "pitcher") {
        setTeamPitcher(newPlayer.id);
      } else {
        setTeamBatter(newPlayer.id);
      }
      
      // Reset form
      setIsAddingTeamPlayer(false);
      setNewPlayerName("");
      setNewPlayerPosition("");
      
      toast({
        title: "Player Added",
        description: `${newPlayerName} has been added to your team.`,
      });
    } catch (error) {
      console.error("Error adding player:", error);
      toast({
        title: "Error",
        description: "Failed to add player to team.",
        variant: "destructive",
      });
    }
  };

  // Function to handle adding new opponent player
  const handleAddOpponentPlayer = () => {
    if (!newPlayerName.trim()) return;
    
    const playerName = newPlayerName.trim();
    
    // For opponents, we just set the name directly and add to custom lists
    if (addPlayerType === "pitcher") {
      setOpponentPitcher(playerName);
      // Add to custom pitchers list if not already there
      if (!customOpponentPitchers.includes(playerName)) {
        setCustomOpponentPitchers(prev => [...prev, playerName]);
      }
    } else {
      setOpponentBatter(playerName);
      // Add to custom batters list if not already there
      if (!customOpponentBatters.includes(playerName)) {
        setCustomOpponentBatters(prev => [...prev, playerName]);
      }
    }
    
    // Reset form
    setIsAddingOpponentPlayer(false);
    setNewPlayerName("");
    
    toast({
      title: "Opponent Added",
      description: `${playerName} has been added as an opponent ${addPlayerType}.`,
    });
  };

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

  // Dashboard now works without teams - components handle empty states

  // Helper function to flip zones for pitcher's perspective
  const getFlippedZone = (zone: number) => {
    if (currentInning === "top") {
      // Top of inning - no flip needed
      return zone;
    } else {
      // Bottom of inning - flip left/right zones
      const flipMap: Record<number, number> = {
        1: 3, 2: 2, 3: 1,  // High row
        4: 6, 5: 5, 6: 4,  // Mid row  
        7: 9, 8: 8, 9: 7   // Low row
      };
      return flipMap[zone] || zone;
    }
  };

  // Helper function to get pitcher-specific heat intensity color
  const getHeatColor = (zone: number) => {
    const flippedZone = getFlippedZone(zone);
    
    // Use pitcher-specific data from database if available, otherwise fall back to local
    if (pitcherPitchData && Array.isArray(pitcherPitchData) && pitcherPitchData.length > 0) {
      const pitcherHeat = pitcherPitchData.filter(pitch => 
        parseInt(pitch.location) === flippedZone
      ).length;
      
      if (pitcherHeat === 0) return "bg-green-50";
      if (pitcherHeat === 1) return "bg-yellow-100";
      if (pitcherHeat === 2) return "bg-orange-200";
      if (pitcherHeat >= 3) return "bg-red-300";
      return "bg-green-50";
    } else {
      // Fall back to local heatmap data for immediate feedback
      const heat = heatMap[flippedZone] || 0;
      if (heat === 0) return "bg-green-50";
      if (heat === 1) return "bg-yellow-100";
      if (heat === 2) return "bg-orange-200";
      if (heat >= 3) return "bg-red-300";
      return "bg-green-50";
    }
  };


  // Filter game players based on roster to determine team vs opponent
  // Players in roster = team players, players not in roster = opponents
  const rosterPlayerNames = new Set(players?.map(p => p.playerName) || []);
  
  const opponentPitchersFromGame = gamePlayers?.pitchers.filter(
    pitcher => !rosterPlayerNames.has(pitcher)
  ) || [];
  
  const opponentBattersFromGame = gamePlayers?.batters.filter(
    batter => !rosterPlayerNames.has(batter)
  ) || [];
  
  // Combine opponent players from game with custom added ones
  const allOpponentPitchers = Array.from(new Set([...opponentPitchersFromGame, ...customOpponentPitchers]));
  const allOpponentBatters = Array.from(new Set([...opponentBattersFromGame, ...customOpponentBatters]));

  // Analytics calculations - use pitcher-specific data when available
  const analyticsPitches = pitcherPitchData && pitcherPitchData.length > 0 ? pitcherPitchData : pitchLog;
  const totalPitches = analyticsPitches.length;
  const analyticsStrikes = analyticsPitches.filter(p => 
    p.outcome === "Called Strike" || 
    p.outcome === "Swing & Miss" || 
    p.outcome === "Foul" ||
    p.umpireCall === "strike" ||
    p.umpireCall === "called_strike" ||
    p.umpireCall === "foul" ||
    p.umpireCall === "in_play"
  ).length;
  const strikePercentage = totalPitches > 0 ? Math.round((analyticsStrikes / totalPitches) * 100) : 0;

  // Calculate first pitches - different logic for database vs local data
  const firstPitches = pitcherPitchData && pitcherPitchData.length > 0 
    ? pitcherPitchData.filter(p => p.pitchNumber === 1) // Database data uses pitchNumber
    : pitchLog.filter(p => p.isFirstPitch); // Local data uses isFirstPitch flag
    
  const firstPitchStrikes = firstPitches.filter(p => {
    // Check both database and local field names
    const call = p.umpireCall || p.outcome;
    return call === "called_strike" || 
           call === "Called Strike" ||
           call === "strike" || 
           call === "Swing & Miss" || 
           call === "foul" ||
           call === "Foul" ||
           call === "in_play";
  }).length;
  const firstPitchStrikePercentage = firstPitches.length > 0 ? Math.round((firstPitchStrikes / firstPitches.length) * 100) : 0;

  // Pitch mix calculations - use pitcher-specific data
  const pitchTypes = ["Fastball", "Curveball", "Slider", "Changeup", "Other"];
  const pitchMix = pitchTypes.map(type => {
    const count = analyticsPitches.filter(p => {
      const pitchType = p.pitchType || p.pitch_type;
      return pitchType?.toLowerCase() === type.toLowerCase();
    }).length;
    const percentage = totalPitches > 0 ? Math.round((count / totalPitches) * 100) : 0;
    return { type, count, percentage };
  });

  // First pitch mix - use proper pitch type field names
  const firstPitchMix = pitchTypes.map(type => {
    const count = firstPitches.filter(p => {
      const pitchType = p.pitchType || p.pitch_type;
      return pitchType?.toLowerCase() === type.toLowerCase();
    }).length;
    const percentage = firstPitches.length > 0 ? Math.round((count / firstPitches.length) * 100) : 0;
    return { type, count, percentage };
  });

  // Strike % by pitch type
  const strikePercentageByType = pitchTypes.map(type => {
    const pitchesOfType = analyticsPitches.filter(p => {
      const pitchType = p.pitchType || p.pitch_type;
      return pitchType?.toLowerCase() === type.toLowerCase();
    });
    
    const strikesOfType = pitchesOfType.filter(p => {
      const call = p.umpireCall || p.outcome;
      return call === "called_strike" || 
             call === "Called Strike" ||
             call === "strike" || 
             call === "Swing & Miss" || 
             call === "foul" ||
             call === "Foul" ||
             call === "in_play";
    }).length;
    
    const strikePercentage = pitchesOfType.length > 0 ? Math.round((strikesOfType / pitchesOfType.length) * 100) : 0;
    
    return {
      type,
      total: pitchesOfType.length,
      strikes: strikesOfType,
      strikePercentage
    };
  }).filter(item => item.total > 0); // Only show pitch types that have been thrown

  // BATTER ANALYTICS - Independent calculations for current batter
  const batterAnalyticsPitches = batterPitchData && batterPitchData.length > 0 ? batterPitchData : [];
  const batterTotalPitches = batterAnalyticsPitches.length;
  

  // Batter contact rate - pitches that resulted in contact
  const batterContactPitches = batterAnalyticsPitches.filter(p => 
    p.umpireCall === "in_play" || 
    p.umpireCall === "foul" ||
    p.outcome === "Foul" ||
    p.outcome?.startsWith("Ball in Play")
  ).length;
  const batterContactRate = batterTotalPitches > 0 ? Math.round((batterContactPitches / batterTotalPitches) * 100) : 0;

  // Batter swing & miss rate
  const batterSwingMisses = batterAnalyticsPitches.filter(p => 
    p.umpireCall === "strike" || 
    p.outcome === "Swing & Miss"
  ).length;
  const batterSwingMissRate = batterTotalPitches > 0 ? Math.round((batterSwingMisses / batterTotalPitches) * 100) : 0;

  // Batter strike zone heatmap
  const getBatterHeatColor = (zone: number) => {
    if (batterAnalyticsPitches.length === 0) return "bg-blue-50";
    
    const batterHeat = batterAnalyticsPitches.filter(pitch => 
      parseInt(pitch.location) === zone
    ).length;
    
    if (batterHeat === 0) return "bg-blue-50";
    if (batterHeat === 1) return "bg-blue-100";
    if (batterHeat === 2) return "bg-blue-200";
    if (batterHeat >= 3) return "bg-blue-300";
    return "bg-blue-50";
  };

  // Batter's at-bat history from this game
  // Group pitches by actual atBatId (not rough estimation)
  const batterAtBatHistory = (() => {
    if (!batterAnalyticsPitches || batterAnalyticsPitches.length === 0) return [];
    
    // Group pitches by atBatId
    const atBatGroups: Record<string, any[]> = {};
    batterAnalyticsPitches.forEach(pitch => {
      if (pitch.atBatId) {
        if (!atBatGroups[pitch.atBatId]) {
          atBatGroups[pitch.atBatId] = [];
        }
        atBatGroups[pitch.atBatId].push(pitch);
      }
    });

    // Convert to array format with proper at-bat numbering
    return Object.entries(atBatGroups)
      .sort(([, pitchesA], [, pitchesB]) => {
        // Sort at-bats by the earliest pitch timestamp to ensure chronological order
        const earliestA = Math.min(...pitchesA.map(p => p.pitchNumber || 0));
        const earliestB = Math.min(...pitchesB.map(p => p.pitchNumber || 0));
        return earliestA - earliestB;
      })
      .map(([atBatId, pitches], index) => {
        const sortedPitches = pitches.sort((a, b) => a.pitchNumber - b.pitchNumber);
        
        // Find the result from the at-bat (should be consistent across all pitches in the same at-bat)
        let result = null;
        if (sortedPitches.length > 0) {
          // Check for at-bat result (from joined data) or individual pitch result
          const firstPitch = sortedPitches[0];
          result = firstPitch.atBat?.result || firstPitch.result || null;
        }
        
        return {
          number: index + 1,
          atBatId,
          pitches: sortedPitches.map(pitch => ({
            type: pitch.pitchType || pitch.pitch_type,
            outcome: pitch.umpireCall || pitch.outcome,
            zone: pitch.location
          })),
          result
        };
      });
  })();

  // Batter's performance against different pitch types
  const batterVsPitchTypes = pitchTypes.map(type => {
    const pitchesOfType = batterAnalyticsPitches.filter(p => {
      const pitchType = p.pitchType || p.pitch_type;
      return pitchType?.toLowerCase() === type.toLowerCase();
    });
    
    const contacts = pitchesOfType.filter(p => 
      p.umpireCall === "in_play" || 
      p.umpireCall === "foul" ||
      p.outcome === "Foul" ||
      p.outcome?.startsWith("Ball in Play")
    ).length;
    
    const contactRate = pitchesOfType.length > 0 ? Math.round((contacts / pitchesOfType.length) * 100) : 0;
    
    return { 
      type, 
      count: pitchesOfType.length, 
      contactRate,
      struggles: contactRate < 30 && pitchesOfType.length >= 3 // Mark as struggle if low contact rate
    };
  });

  // Count-based insights
  const getCountInsights = () => {
    const insights: string[] = [];
    
    // Common count situations to analyze
    const countSituations = [
      { balls: 0, strikes: 0, name: "0-0" },
      { balls: 0, strikes: 1, name: "0-1" },
      { balls: 0, strikes: 2, name: "0-2" },
      { balls: 1, strikes: 0, name: "1-0" },
      { balls: 1, strikes: 1, name: "1-1" },
      { balls: 1, strikes: 2, name: "1-2" },
      { balls: 2, strikes: 0, name: "2-0" },
      { balls: 2, strikes: 1, name: "2-1" },
      { balls: 2, strikes: 2, name: "2-2" },
      { balls: 3, strikes: 0, name: "3-0" },
      { balls: 3, strikes: 1, name: "3-1" },
      { balls: 3, strikes: 2, name: "3-2" }
    ];

    // Simulate count progression through pitch log
    let currentBalls = 0;
    let currentStrikes = 0;
    const countPitches: Record<string, string[]> = {};

    pitchLog.forEach((pitch, index) => {
      const count = `${currentBalls}-${currentStrikes}`;
      
      if (!countPitches[count]) {
        countPitches[count] = [];
      }
      countPitches[count].push(pitch.pitchType);

      // Update count based on outcome
      if (pitch.outcome === "Ball") {
        currentBalls++;
        if (currentBalls >= 4) {
          currentBalls = 0;
          currentStrikes = 0;
        }
      } else if (pitch.outcome === "Called Strike" || pitch.outcome === "Swing & Miss") {
        currentStrikes++;
        if (currentStrikes >= 3) {
          currentBalls = 0;
          currentStrikes = 0;
        }
      } else if (pitch.outcome === "Foul") {
        if (currentStrikes < 2) currentStrikes++;
      } else if (pitch.outcome.startsWith("Ball in Play")) {
        currentBalls = 0;
        currentStrikes = 0;
      }
    });

    // Generate insights for each count that has data
    Object.entries(countPitches).forEach(([count, pitches]) => {
      if (pitches.length >= 2) { // Only show insights for counts with multiple pitches
        const pitchCounts: Record<string, number> = {};
        pitches.forEach(pitch => {
          pitchCounts[pitch] = (pitchCounts[pitch] || 0) + 1;
        });

        // Find most common pitch for this count
        const mostCommon = Object.entries(pitchCounts)
          .sort(([,a], [,b]) => b - a)[0];
        
        if (mostCommon && mostCommon[1] >= 2) {
          const percentage = Math.round((mostCommon[1] / pitches.length) * 100);
          if (percentage >= 60) { // Only show if it's a clear tendency
            insights.push(`Every ${count} count: ${percentage}% ${mostCommon[0]}`);
          }
        }
      }
    });

    return insights.slice(0, 5); // Limit to 5 insights
  };

  const countInsights = getCountInsights();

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
              
              <div className={`${isMobile ? 'px-3 py-3' : 'px-6 py-4'}`}>
                <div className="flex items-center justify-between">
                  {/* Away Team */}
                  <div className={`flex items-center ${isMobile ? 'space-x-2' : 'space-x-4'}`}>
                    <div className="text-center">
                      <div className={`text-white font-medium mb-1 ${isMobile ? 'text-xs truncate max-w-16' : 'text-sm'}`} title={isHomeTeam ? opponent : (selectedTeam?.name || "No Team")}>
                        {isHomeTeam ? opponent : (selectedTeam?.name || "No Team")}
                      </div>
                      <div className="text-gray-300 text-xs">
                        {isHomeTeam ? "AWAY" : "AWAY"}
                      </div>
                    </div>
                    <div className={`bg-slate-600 rounded-lg ${isMobile ? 'px-2 py-1' : 'px-4 py-2'}`}>
                      <Input
                        type="number"
                        value={awayScore}
                        onChange={(e) => {
                          setAwayScore(e.target.value);
                          // Save to database when score changes
                          const newAwayScore = parseInt(e.target.value) || 0;
                          const currentHomeScore = parseInt(homeScore) || 0;
                          
                          // Determine which is team score vs opponent score based on home/away
                          const teamScore = isHomeTeam ? currentHomeScore : newAwayScore;
                          const opponentScore = isHomeTeam ? newAwayScore : currentHomeScore;
                          
                          updateScoresMutation.mutate({ teamScore, opponentScore });
                        }}
                        className={`text-center font-bold bg-transparent border-none text-white p-0 h-auto focus:ring-0 ${isMobile ? 'w-8 text-lg' : 'w-16 text-2xl'}`}
                        min="0"
                        max="99"
                      />
                    </div>
                  </div>

                  {/* VS Separator */}
                  <div className={`text-white font-bold ${isMobile ? 'text-sm px-1' : 'text-xl px-4'}`}>
                    VS
                  </div>

                  {/* Home Team */}
                  <div className={`flex items-center ${isMobile ? 'space-x-2' : 'space-x-4'}`}>
                    <div className={`bg-slate-600 rounded-lg ${isMobile ? 'px-2 py-1' : 'px-4 py-2'}`}>
                      <Input
                        type="number"
                        value={homeScore}
                        onChange={(e) => {
                          setHomeScore(e.target.value);
                          // Save to database when score changes
                          const newHomeScore = parseInt(e.target.value) || 0;
                          const currentAwayScore = parseInt(awayScore) || 0;
                          
                          // Determine which is team score vs opponent score based on home/away
                          const teamScore = isHomeTeam ? newHomeScore : currentAwayScore;
                          const opponentScore = isHomeTeam ? currentAwayScore : newHomeScore;
                          
                          updateScoresMutation.mutate({ teamScore, opponentScore });
                        }}
                        className={`text-center font-bold bg-transparent border-none text-white p-0 h-auto focus:ring-0 ${isMobile ? 'w-8 text-lg' : 'w-16 text-2xl'}`}
                        min="0"
                        max="99"
                      />
                    </div>
                    <div className="text-center">
                      <div className={`text-white font-medium mb-1 ${isMobile ? 'text-xs truncate max-w-16' : 'text-sm'}`} title={isHomeTeam ? (selectedTeam?.name || "No Team") : opponent}>
                        {isHomeTeam ? (selectedTeam?.name || "No Team") : opponent}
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
                            title={`Out ${dotNumber}`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="h-4 w-px bg-slate-600"></div>
                    <div>
                      <span className="text-gray-400">Count:</span>
                      <span className="text-white ml-1 font-bold text-lg">
                        {balls}-{strikes}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Professional Strike Zone */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Batter's View Strike Zone */}
              <div className="bg-white rounded-lg shadow-lg p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-2 text-center">Batter's View</h2>
                <p className="text-sm text-gray-600 mb-4 text-center">Strike Zone from Batter's Perspective</p>
                
                <div className="relative bg-green-50 rounded-lg p-4">
                  {/* Umpire/Catcher Silhouette - Subtle background for left/right orientation */}
                  <div className="absolute right-2 top-1/2 transform -translate-y-1/2 opacity-10 pointer-events-none">
                    <svg width="60" height="80" viewBox="0 0 60 80" fill="none" xmlns="http://www.w3.org/2000/svg">
                      {/* Catcher's head */}
                      <circle cx="30" cy="15" r="12" fill="#1f2937" />
                      {/* Catcher's body */}
                      <rect x="18" y="25" width="24" height="35" rx="4" fill="#1f2937" />
                      {/* Catcher's legs in crouch */}
                      <ellipse cx="22" cy="60" rx="8" ry="15" fill="#1f2937" />
                      <ellipse cx="38" cy="60" rx="8" ry="15" fill="#1f2937" />
                    </svg>
                  </div>
                  
                  {/* Home Plate */}
                  <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2">
                    <div className="w-6 h-6 bg-white border-2 border-gray-800 transform rotate-45"></div>
                  </div>
                  
                  {/* Strike Zone Grid */}
                  <div className="grid grid-cols-3 gap-1 w-48 h-36 mx-auto border-4 border-gray-800 bg-white bg-opacity-80">
                    {[
                      { num: 1, label: "High-Left" },
                      { num: 2, label: "High-Center" }, 
                      { num: 3, label: "High-Right" },
                      { num: 4, label: "Mid-Left" },
                      { num: 5, label: "Heart" },
                      { num: 6, label: "Mid-Right" },
                      { num: 7, label: "Low-Left" },
                      { num: 8, label: "Low-Center" },
                      { num: 9, label: "Low-Right" }
                    ].map((zone) => (
                      <button
                        key={`batter-${zone.num}`}
                        onClick={() => setSelectedZone(zone.num)}
                        className={`border border-gray-400 flex items-center justify-center text-sm font-bold transition-all duration-200 hover:scale-105 ${
                          selectedZone === zone.num 
                            ? 'bg-blue-300 text-blue-900' 
                            : 'bg-blue-50 hover:bg-blue-200 text-blue-800'
                        }`}
                        data-testid={`batter-zone-${zone.num}`}
                        title={zone.label}
                      >
                        {zone.num}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Pitch Action Panel - Embedded in left zone */}
                {selectedZone && (
                  <div className="mt-6 pt-4 border-t border-gray-200">
                    <h3 className="text-lg font-bold text-gray-800 mb-3 text-center">
                      Zone {selectedZone} - Log Pitch
                    </h3>
                    
                    <div className="space-y-4">
                      {/* Pitch Type Buttons */}
                      <div>
                        <h4 className="text-sm font-semibold text-gray-700 mb-2">Pitch Type</h4>
                        <div className="grid grid-cols-2 gap-2">
                          {["Fastball", "Curveball", "Slider", "Changeup", "Other"].map((pitch) => (
                            <Button
                              key={pitch}
                              onClick={() => setSelectedPitchType(pitch)}
                              variant={selectedPitchType === pitch ? "default" : "outline"}
                              size="sm"
                              className={`text-xs ${
                                selectedPitchType === pitch 
                                  ? 'bg-blue-600 text-white' 
                                  : 'border-blue-300 text-blue-700 hover:bg-blue-50'
                              }`}
                              data-testid={`pitch-type-${pitch.toLowerCase()}`}
                            >
                              {pitch}
                            </Button>
                          ))}
                        </div>
                      </div>

                      {/* Outcome Buttons */}
                      <div>
                        <h4 className="text-sm font-semibold text-gray-700 mb-2">Outcome</h4>
                        <div className="grid grid-cols-3 gap-2">
                          {["Called Strike", "Ball", "Foul", "Swing & Miss", "Walk", "Hit by Pitch"].map((outcome) => (
                            <Button
                              key={outcome}
                              onClick={() => setSelectedOutcome(outcome)}
                              variant={selectedOutcome === outcome ? "default" : "outline"}
                              size="sm"
                              className={`text-xs ${
                                selectedOutcome === outcome 
                                  ? 'bg-green-600 text-white' 
                                  : 'border-green-300 text-green-700 hover:bg-green-50'
                              }`}
                              data-testid={`outcome-${outcome.toLowerCase().replace(/\s+/g, '-').replace('&', 'and')}`}
                            >
                              {outcome}
                            </Button>
                          ))}
                        </div>
                      </div>

                      {/* Ball in Play Dropdown */}
                      <div>
                        <h4 className="text-sm font-semibold text-gray-700 mb-2">Ball in Play</h4>
                        <Select value={selectedOutcome.startsWith("Ball in Play") ? selectedOutcome : ""} onValueChange={setSelectedOutcome}>
                          <SelectTrigger className="w-full text-xs">
                            <SelectValue placeholder="Select outcome" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Ball in Play - Single">Single</SelectItem>
                            <SelectItem value="Ball in Play - Double">Double</SelectItem>
                            <SelectItem value="Ball in Play - Triple">Triple</SelectItem>
                            <SelectItem value="Ball in Play - Home Run">Home Run</SelectItem>
                            <SelectItem value="Ball in Play - Line Out">Line Out</SelectItem>
                            <SelectItem value="Ball in Play - Fly Out">Fly Out</SelectItem>
                            <SelectItem value="Ball in Play - Ground Out">Ground Out</SelectItem>
                            <SelectItem value="Ball in Play - Pop Out">Pop Out</SelectItem>
                            <SelectItem value="Ball in Play - Error">Error</SelectItem>
                            <SelectItem value="Ball in Play - Fielder's Choice">Fielder's Choice</SelectItem>
                            <SelectItem value="Ball in Play - Double Play">Double Play</SelectItem>
                            <SelectItem value="Ball in Play - Sacrifice Fly">Sacrifice Fly</SelectItem>
                            <SelectItem value="Ball in Play - Out on Basepath">Out on Basepath</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      {/* Action Buttons */}
                      <div className="flex space-x-2 pt-2">
                        <Button
                          onClick={async () => {
                            if (selectedPitchType && selectedOutcome && liveGames && liveGames.length > 0) {
                              try {
                                // Parse the outcome to get umpire call and result
                                let umpireCall = "";
                                let result = "";
                                
                                if (selectedOutcome.startsWith("Ball in Play - ")) {
                                  umpireCall = "in_play";
                                  const resultPart = selectedOutcome.replace("Ball in Play - ", "").toLowerCase();
                                  // Map display names to database values
                                  const resultMap: { [key: string]: string } = {
                                    "ground out": "groundout",
                                    "fly out": "flyout", 
                                    "pop out": "flyout",
                                    "line out": "flyout",
                                    "single": "single",
                                    "double": "double",
                                    "triple": "triple",
                                    "home run": "homerun",
                                    "hit by pitch": "hit_by_pitch",
                                    "walk": "walk",
                                    "sacrifice fly": "sac_fly",
                                    "double play": "doubleplay",
                                    "error": "error",
                                    "fielder's choice": "fielders_choice_out",
                                    "out on basepath": "out_on_basepath"
                                  };
                                  result = resultMap[resultPart] || "groundout";
                                } else {
                                  // Handle other outcomes
                                  const outcomeMap: { [key: string]: { call: string, result?: string } } = {
                                    "Ball": { call: "ball" },
                                    "Called Strike": { call: "called_strike" },
                                    "Swing & Miss": { call: "strike" },
                                    "Foul": { call: "foul" },
                                    "Walk": { call: "ball", result: "walk" },
                                    "Hit by Pitch": { call: "ball", result: "hit_by_pitch" }
                                  };
                                  const mapped = outcomeMap[selectedOutcome];
                                  if (mapped) {
                                    umpireCall = mapped.call;
                                    result = mapped.result || "";
                                  }
                                }

                                const currentGame = liveGames[0];
                                if (!currentGame?.id) {
                                  throw new Error("No live game found");
                                }

                                // Determine current batter and pitcher names
                                let batterName;
                                let pitcherName;
                                
                                // Convert batter ID to actual name (similar to pitcher logic)
                                if (isTeamBatting()) {
                                  // For team batters, find the player name from the players list
                                  const player = players?.find(p => p.id === currentBatter);
                                  batterName = player?.playerName || currentBatter || "Unknown Batter";
                                } else {
                                  // For opponent batters, currentBatter is already the name
                                  batterName = currentBatter || "Unknown Batter";
                                }
                                
                                // Convert pitcher ID to actual name
                                if (isTeamPitching()) {
                                  // For team pitchers, find the player name from the players list
                                  const player = players?.find(p => p.id === currentPitcher);
                                  pitcherName = player?.playerName || currentPitcher || "Unknown Pitcher";
                                } else {
                                  // For opponent pitchers, currentPitcher is already the name
                                  pitcherName = currentPitcher || "Unknown Pitcher";
                                }

                                // Use the robust server endpoint with authentication
                                const response = await apiRequest("POST", `/api/games/${currentGame.id}/log-pitch`, {
                                  pitchType: selectedPitchType.toLowerCase(),
                                  velocity: selectedVelocity ? parseFloat(selectedVelocity) : null,
                                  location: selectedZone.toString(),
                                  umpireCall,
                                  result: result || null,
                                  batterName,
                                  pitcherName,
                                  currentBatterIndex: 0
                                });

                                const data = await response.json();
                                console.log(`Pitch logged: Zone ${selectedZone}, ${selectedPitchType}, ${selectedOutcome}`);
                                
                                // Check if the pitch resulted in an at-bat ending result and advance batter
                                const { autoResult } = data;
                                if (autoResult && ["strikeout", "walk", "single", "double", "triple", "homerun", "groundout", "flyout", "lineout", "hit_by_pitch", "sac_fly", "doubleplay", "error"].includes(autoResult)) {
                                  console.log(`At-bat ended with ${autoResult}, advancing batter`);
                                  
                                  // Reset count since at-bat ended
                                  setBalls(0);
                                  setStrikes(0);
                                  
                                  // Advance to next batter with a small delay for better UX
                                  setTimeout(() => {
                                    if (isTeamBatting()) {
                                      const currentIndex = players?.findIndex(p => p.id === teamBatter) || 0;
                                      const nextIndex = (currentIndex + 1) % (players?.length || 1);
                                      const nextBatter = players?.[nextIndex];
                                      if (nextBatter) {
                                        setTeamBatter(nextBatter.id!);
                                      }
                                    } else {
                                      // For opponent batters, cycle through custom opponent batters
                                      if (allOpponentBatters.length > 0) {
                                        const currentIndex = allOpponentBatters.findIndex(name => name === opponentBatter) || 0;
                                        const nextIndex = (currentIndex + 1) % allOpponentBatters.length;
                                        setOpponentBatter(allOpponentBatters[nextIndex]);
                                      } else {
                                        // Fallback if no custom batters added yet
                                        const batterNumber = parseInt(opponentBatter.replace(/\D/g, '')) || 1;
                                        setOpponentBatter(`Opponent Batter ${batterNumber + 1}`);
                                      }
                                    }
                                  }, 300); // Small delay for better UX
                                } else {
                                  // For non-at-bat ending pitches, update the count manually
                                  if (selectedOutcome === "Ball") {
                                    setBalls(prev => Math.min(prev + 1, 3)); // Cap at 3 since 4th ball would end at-bat
                                  } else if (selectedOutcome === "Called Strike" || selectedOutcome === "Swing & Miss") {
                                    setStrikes(prev => Math.min(prev + 1, 2)); // Cap at 2 since 3rd strike would end at-bat
                                  } else if (selectedOutcome === "Foul") {
                                    // Foul only adds a strike if less than 2 strikes
                                    setStrikes(prev => prev < 2 ? prev + 1 : prev);
                                  }
                                }
                                
                                // Force refresh game data and pitcher/batter-specific queries
                                queryClient.invalidateQueries({ queryKey: ["/api/teams", selectedTeam?.id, "games", "live"] });
                                queryClient.invalidateQueries({ queryKey: ["/api/games", currentGame.id, "pitches"] });
                                
                                // Note: Batter advancement is handled manually by coaches using the dropdown selectors
                                
                              } catch (error) {
                                console.error("Error logging pitch:", error);
                                console.log(`Pitch logged: Zone ${selectedZone}, ${selectedPitchType}, ${selectedOutcome} (local only)`);
                              }

                              // Always update local state for immediate UI feedback
                              setHeatMap(prev => ({
                                ...prev,
                                [selectedZone]: (prev[selectedZone] || 0) + 1
                              }));
                              
                              setPitchLog(prev => [...prev, {
                                zone: selectedZone,
                                pitchType: selectedPitchType,
                                outcome: selectedOutcome,
                                isFirstPitch: isFirstPitch
                              }]);
                              
                              setSelectedZone(null);
                              setSelectedPitchType("");
                              setSelectedOutcome("");
                            }
                          }}
                          disabled={!selectedPitchType || !selectedOutcome}
                          size="sm"
                          className="flex-1 bg-baseball-green-600 hover:bg-baseball-green-700 text-white text-xs"
                          data-testid="log-pitch-button"
                        >
                          Log Pitch
                        </Button>
                        <Button
                          onClick={() => {
                            setSelectedZone(null);
                            setSelectedPitchType("");
                            setSelectedOutcome("");
                          }}
                          variant="outline"
                          size="sm"
                          className="flex-1 border-gray-400 text-gray-700 hover:bg-gray-50 text-xs"
                          data-testid="cancel-pitch-button"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Batter Analytics */}
                <div className="mt-6 pt-4 border-t border-gray-200">
                  <h3 className="text-lg font-bold text-gray-800 mb-3 text-center">
                    Batter Analytics
                    {currentBatter && currentBatter !== "No Batter" && (
                      <span className="block text-sm font-normal text-gray-600">
                        {isTeamBatting() 
                          ? (players?.find(p => p.id === currentBatter)?.playerName || currentBatter)
                          : currentBatter
                        }
                      </span>
                    )}
                  </h3>
                  
                  {batterTotalPitches > 0 ? (
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      {/* Key Hitting Stats */}
                      <div className="space-y-2">
                        <div className="flex justify-between">
                          <span className="text-gray-600">Contact %:</span>
                          <span className="font-semibold">{batterContactRate}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Swing & Miss %:</span>
                          <span className="font-semibold">{batterSwingMissRate}%</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-gray-600">Pitches Seen:</span>
                          <span className="font-semibold">{batterTotalPitches}</span>
                        </div>
                      </div>

                      {/* Pitch Type Struggles */}
                      <div className="space-y-1">
                        <div className="font-semibold text-gray-700 text-xs mb-1">Struggles Against:</div>
                        {batterVsPitchTypes.filter(p => p.struggles).length > 0 ? (
                          batterVsPitchTypes.filter(p => p.struggles).map(pitch => (
                            <div key={`struggle-${pitch.type}`} className="flex justify-between text-xs">
                              <span className="text-red-600">{pitch.type}:</span>
                              <span className="text-red-600">{pitch.contactRate}% contact</span>
                            </div>
                          ))
                        ) : (
                          <div className="text-xs text-gray-500">No obvious struggles</div>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="text-center text-gray-500 text-sm">
                      No pitch data available for this batter
                    </div>
                  )}

                  {/* Batter Strike Zone Heatmap */}
                  {batterTotalPitches > 0 && (
                    <div className="mt-4 pt-3 border-t border-gray-100">
                      <div className="font-semibold text-gray-700 text-sm mb-2 text-center">Where Pitchers Attack This Batter:</div>
                      <div className="grid grid-cols-3 gap-1 w-32 h-24 mx-auto border-2 border-gray-400 bg-white">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((zone) => (
                          <div
                            key={`batter-heat-${zone}`}
                            className={`${getBatterHeatColor(zone)} border border-gray-300 flex items-center justify-center text-xs font-bold text-blue-800`}
                            title={`Zone ${zone}`}
                          >
                            {zone}
                          </div>
                        ))}
                      </div>
                      <div className="text-xs text-gray-500 text-center mt-1">
                        Darker = More pitches thrown here
                      </div>
                    </div>
                  )}

                  {/* At-Bat History */}
                  {batterAtBatHistory.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-gray-100">
                      <div className="font-semibold text-gray-700 text-sm mb-2">Today's At-Bats:</div>
                      <div className="space-y-2 max-h-40 overflow-y-auto">
                        {batterAtBatHistory.map((atBat, index) => (
                          <div key={index} className="text-xs bg-blue-50 p-2 rounded">
                            <div className="font-medium text-blue-800">AB #{atBat.number}:</div>
                            <div className="text-blue-600">
                              {atBat.pitches.map((pitch: any, pitchIndex: number) => (
                                <span key={pitchIndex}>
                                  {pitch.type} ({pitch.outcome}){pitchIndex < atBat.pitches.length - 1 ? ', ' : ''}
                                </span>
                              ))}
                            </div>
                            {atBat.result && (
                              <div className="font-medium text-blue-800">Result: {atBat.result}</div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Batter Selection */}
                  {liveGames && liveGames.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-gray-100">
                      <div className="font-semibold text-gray-700 text-sm mb-2">
                        <i className="fas fa-baseball-ball mr-1 text-blue-600"></i>
                        Current Batter ({isTeamBatting() ? "Your Team" : "Opponent"}):
                      </div>
                      
                      {isTeamBatting() ? (
                        // Team batter selection
                        players && players.length > 0 && (
                          <Select value={teamBatter} onValueChange={(value) => {
                            if (value === "add-new-batter") {
                              setAddPlayerType("batter");
                              setIsAddingTeamPlayer(true);
                              setNewPlayerName("");
                              setNewPlayerPosition("");
                            } else {
                              setTeamBatter(value);
                            }
                          }}>
                            <SelectTrigger className="text-sm" data-testid="select-team-batter">
                              <SelectValue placeholder="Select team batter" />
                            </SelectTrigger>
                            <SelectContent>
                              {players.map((player) => (
                                <SelectItem key={player.id} value={player.id!}>
                                  {player.playerName} ({player.position || "N/A"})
                                </SelectItem>
                              ))}
                              <SelectItem value="add-new-batter" className="text-blue-600 font-medium">
                                <i className="fas fa-plus mr-2"></i>Add Player
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        )
                      ) : (
                        // Opponent batter selection
                        <Select value={opponentBatter} onValueChange={(value) => {
                          if (value === "add-new-opponent-batter") {
                            setAddPlayerType("batter");
                            setIsAddingOpponentPlayer(true);
                            setNewPlayerName("");
                          } else {
                            setOpponentBatter(value);
                            setIsEditingOpponentBatter(false);
                          }
                        }}>
                          <SelectTrigger className="text-sm" data-testid="select-opponent-batter">
                            <SelectValue placeholder="Select opponent batter" />
                          </SelectTrigger>
                          <SelectContent>
                            {allOpponentBatters.map((name) => (
                              <SelectItem key={name} value={name}>
                                {name}
                                {customOpponentBatters.includes(name) && (
                                  <span className="ml-2 text-xs text-blue-600">(Custom)</span>
                                )}
                              </SelectItem>
                            ))}
                            <SelectItem value="add-new-opponent-batter" className="text-blue-600 font-medium">
                              <i className="fas fa-plus mr-2"></i>Add Player
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                      
                      {currentBatter && (
                        <div className="mt-2 text-xs text-gray-500">
                          Currently batting: {
                            isTeamBatting() 
                              ? (players?.find(p => p.id === currentBatter)?.playerName || "Unknown")
                              : currentBatter
                          }
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Pitcher's View Strike Zone */}
              <div className="bg-white rounded-lg shadow-lg p-6">
                <h2 className="text-xl font-bold text-gray-800 mb-2 text-center">Pitcher's View</h2>
                <p className="text-sm text-gray-600 mb-4 text-center">Strike Zone from Pitcher's Perspective</p>
                
                <div className="relative bg-green-50 rounded-lg p-4">
                  {/* Umpire/Catcher Silhouette - Subtle background for left/right orientation */}
                  <div className="absolute left-2 top-1/2 transform -translate-y-1/2 opacity-10 pointer-events-none">
                    <svg width="60" height="80" viewBox="0 0 60 80" fill="none" xmlns="http://www.w3.org/2000/svg">
                      {/* Catcher's head */}
                      <circle cx="30" cy="15" r="12" fill="#1f2937" />
                      {/* Catcher's body */}
                      <rect x="18" y="25" width="24" height="35" rx="4" fill="#1f2937" />
                      {/* Catcher's legs in crouch */}
                      <ellipse cx="22" cy="60" rx="8" ry="15" fill="#1f2937" />
                      <ellipse cx="38" cy="60" rx="8" ry="15" fill="#1f2937" />
                    </svg>
                  </div>
                  
                  {/* Pitcher's Mound Indicator */}
                  <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
                    <div className="w-4 h-4 bg-brown-500 border-2 border-gray-800 rounded-full"></div>
                  </div>
                  
                  {/* Strike Zone Grid (Mirrored for Pitcher's View) */}
                  <div className="grid grid-cols-3 gap-1 w-48 h-36 mx-auto border-4 border-gray-800 bg-white bg-opacity-80">
                    {[
                      { num: 1, label: "High-Left" },
                      { num: 2, label: "High-Center" }, 
                      { num: 3, label: "High-Right" },
                      { num: 4, label: "Mid-Left" },
                      { num: 5, label: "Heart" },
                      { num: 6, label: "Mid-Right" },
                      { num: 7, label: "Low-Left" },
                      { num: 8, label: "Low-Center" },
                      { num: 9, label: "Low-Right" }
                    ].map((zone) => (
                      <button
                        key={`pitcher-${zone.num}`}
                        onClick={() => console.log(`Pitcher zone ${zone.num} (${zone.label}) clicked`)}
                        className={`${getHeatColor(zone.num)} hover:bg-green-200 border border-gray-400 flex items-center justify-center text-sm font-bold text-green-800 transition-all duration-200 hover:scale-105`}
                        data-testid={`pitcher-zone-${zone.num}`}
                        title={zone.label}
                      >
                        {zone.num}
                      </button>
                    ))}
                  </div>
                  
                  {/* Home Plate */}
                  <div className="absolute bottom-0 left-1/2 transform -translate-x-1/2 translate-y-1/2">
                    <div className="w-6 h-6 bg-white border-2 border-gray-800 transform rotate-45"></div>
                  </div>
                </div>

                {/* Pitcher Analytics */}
                <div className="mt-6 pt-4 border-t border-gray-200">
                  <h3 className="text-lg font-bold text-gray-800 mb-3 text-center">Pitcher Analytics</h3>
                  
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    {/* Key Stats */}
                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Strike %:</span>
                        <span className="font-semibold">{strikePercentage}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">First Pitch %:</span>
                        <span className="font-semibold">{firstPitchStrikePercentage}%</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Pitch Count:</span>
                        <span className="font-semibold">{totalPitches}</span>
                      </div>
                    </div>

                    {/* Pitch Mix */}
                    <div className="space-y-1">
                      <div className="font-semibold text-gray-700 text-xs mb-1">Pitch Mix:</div>
                      {pitchMix.filter(p => p.count > 0).map(pitch => (
                        <div key={pitch.type} className="flex justify-between text-xs">
                          <span className="text-gray-600">{pitch.type}:</span>
                          <span>{pitch.percentage}%</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* First Pitch Mix */}
                  <div className="mt-4 pt-3 border-t border-gray-100">
                    <div className="font-semibold text-gray-700 text-sm mb-2">First Pitch Mix:</div>
                    {firstPitches.length > 0 ? (
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {firstPitchMix.filter(p => p.count > 0).map(pitch => (
                          <div key={`first-${pitch.type}`} className="flex justify-between">
                            <span className="text-gray-600">{pitch.type}:</span>
                            <span>{pitch.percentage}%</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="text-xs text-gray-500">No first pitches recorded yet</div>
                    )}
                  </div>

                  {/* Strike % by Pitch Type */}
                  {strikePercentageByType.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-gray-100">
                      <div className="font-semibold text-gray-700 text-sm mb-2">Strike % by Pitch Type:</div>
                      <div className="space-y-2">
                        {strikePercentageByType.map(pitch => (
                          <div key={`strike-pct-${pitch.type}`} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                            <div className="flex items-center gap-2">
                              <div className={`w-2 h-2 rounded-full ${
                                pitch.type === 'Fastball' ? 'bg-red-500' :
                                pitch.type === 'Slider' ? 'bg-blue-500' :
                                pitch.type === 'Changeup' ? 'bg-green-500' :
                                pitch.type === 'Curveball' ? 'bg-purple-500' :
                                pitch.type === 'Cutter' ? 'bg-orange-500' :
                                'bg-pink-500'
                              }`}></div>
                              <span className="text-xs font-medium">{pitch.type}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-gray-500">{pitch.strikes}/{pitch.total}</span>
                              <span className={`text-sm font-bold ${
                                pitch.strikePercentage >= 60 ? 'text-green-600' :
                                pitch.strikePercentage >= 40 ? 'text-yellow-600' :
                                'text-red-600'
                              }`} data-testid={`strike-pct-${pitch.type.toLowerCase()}`}>{pitch.strikePercentage}%</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Count-Based Insights */}
                  {countInsights.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-gray-100">
                      <div className="font-semibold text-gray-700 text-sm mb-2">Count Insights:</div>
                      <div className="space-y-1">
                        {countInsights.map((insight, index) => (
                          <div key={index} className="text-xs text-gray-600 bg-blue-50 p-2 rounded" data-testid={`count-insight-${index}`}>
                            <i className="fas fa-lightbulb text-blue-500 mr-1"></i>
                            {insight}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Pitcher Selection */}
                  {liveGames && liveGames.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-gray-100">
                      <div className="font-semibold text-gray-700 text-sm mb-2">
                        <i className="fas fa-baseball-ball mr-1 text-green-600"></i>
                        Current Pitcher ({isTeamPitching() ? "Your Team" : "Opponent"}):
                      </div>
                      
                      {isTeamPitching() ? (
                        // Team pitcher selection
                        players && players.length > 0 && (
                          <Select value={teamPitcher} onValueChange={(value) => {
                            if (value === "add-new-pitcher") {
                              setAddPlayerType("pitcher");
                              setIsAddingTeamPlayer(true);
                              setNewPlayerName("");
                              setNewPlayerPosition("");
                            } else {
                              setTeamPitcher(value);
                            }
                          }}>
                            <SelectTrigger className="text-sm" data-testid="select-team-pitcher">
                              <SelectValue placeholder="Select team pitcher" />
                            </SelectTrigger>
                            <SelectContent>
                              {players.map((player) => (
                                <SelectItem key={player.id} value={player.id!}>
                                  {player.playerName} ({player.position || "N/A"})
                                </SelectItem>
                              ))}
                              <SelectItem value="add-new-pitcher" className="text-blue-600 font-medium">
                                <i className="fas fa-plus mr-2"></i>Add Player
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        )
                      ) : (
                        // Opponent pitcher selection
                        <Select value={opponentPitcher} onValueChange={(value) => {
                          if (value === "add-new-opponent-pitcher") {
                            setAddPlayerType("pitcher");
                            setIsAddingOpponentPlayer(true);
                            setNewPlayerName("");
                          } else {
                            setOpponentPitcher(value);
                          }
                        }}>
                          <SelectTrigger className="text-sm" data-testid="select-opponent-pitcher">
                            <SelectValue placeholder="Select opponent pitcher" />
                          </SelectTrigger>
                          <SelectContent>
                            {allOpponentPitchers.map((name) => (
                              <SelectItem key={name} value={name}>
                                {name}
                                {customOpponentPitchers.includes(name) && (
                                  <span className="ml-2 text-xs text-blue-600">(Custom)</span>
                                )}
                              </SelectItem>
                            ))}
                            <SelectItem value="add-new-opponent-pitcher" className="text-blue-600 font-medium">
                              <i className="fas fa-plus mr-2"></i>Add Player
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      )}
                      
                      {currentPitcher && (
                        <div className="mt-2 text-xs text-gray-500">
                          Currently pitching: {
                            isTeamPitching() 
                              ? (players?.find(p => p.id === currentPitcher)?.playerName || "Unknown")
                              : currentPitcher
                          }
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>

          </div>
        </main>
      </div>

      {/* Add Team Player Dialog */}
      <Dialog open={isAddingTeamPlayer} onOpenChange={setIsAddingTeamPlayer}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add New Team {addPlayerType === "pitcher" ? "Pitcher" : "Batter"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="playerName">Player Name</Label>
              <Input
                id="playerName"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                placeholder="Enter player name"
                data-testid="input-new-player-name"
              />
            </div>
            <div>
              <Label htmlFor="playerPosition">Position</Label>
              <Input
                id="playerPosition"
                value={newPlayerPosition}
                onChange={(e) => setNewPlayerPosition(e.target.value)}
                placeholder="Enter position (e.g., P, 1B, CF)"
                data-testid="input-new-player-position"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsAddingTeamPlayer(false);
                setNewPlayerName("");
                setNewPlayerPosition("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddTeamPlayer}
              disabled={!newPlayerName.trim()}
              data-testid="button-save-team-player"
            >
              Add Player
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Opponent Player Dialog */}
      <Dialog open={isAddingOpponentPlayer} onOpenChange={setIsAddingOpponentPlayer}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Opponent {addPlayerType === "pitcher" ? "Pitcher" : "Batter"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label htmlFor="opponentName">Player Name</Label>
              <Input
                id="opponentName"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                placeholder="Enter opponent player name"
                data-testid="input-new-opponent-name"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setIsAddingOpponentPlayer(false);
                setNewPlayerName("");
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleAddOpponentPlayer}
              disabled={!newPlayerName.trim()}
              data-testid="button-save-opponent-player"
            >
              Add Player
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
