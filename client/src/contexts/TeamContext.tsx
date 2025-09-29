import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import type { Team } from "@shared/schema";
import { useAuth } from "../hooks/useAuth";

interface TeamContextType {
  selectedTeam: Team | null;
  setSelectedTeam: (team: Team | null) => void;
  teams: Team[] | undefined;
  isLoading: boolean;
}

const TeamContext = createContext<TeamContextType | undefined>(undefined);

export function TeamProvider({ children }: { children: ReactNode }) {
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const { isAuthenticated } = useAuth();

  const { data: teams, isLoading } = useQuery<Team[]>({
    queryKey: ["/api/teams"],
    retry: false,
    enabled: isAuthenticated, // Only fetch teams when authenticated
    queryFn: async () => {
      try {
        const res = await fetch("/api/teams", {
          credentials: "include",
        });
        
        if (res.status === 401) {
          // User is not authenticated, return empty array
          return [];
        }
        
        if (!res.ok) {
          throw new Error(`${res.status}: ${res.statusText}`);
        }
        
        return await res.json();
      } catch (error) {
        console.error("Teams fetch error:", error);
        return [];
      }
    },
  });

  // Auto-select first team when teams load
  useEffect(() => {
    if (teams && teams.length > 0 && !selectedTeam) {
      setSelectedTeam(teams[0]);
    }
  }, [teams, selectedTeam]);

  return (
    <TeamContext.Provider value={{ selectedTeam, setSelectedTeam, teams, isLoading }}>
      {children}
    </TeamContext.Provider>
  );
}

export function useTeam() {
  const context = useContext(TeamContext);
  if (context === undefined) {
    throw new Error("useTeam must be used within a TeamProvider");
  }
  return context;
}