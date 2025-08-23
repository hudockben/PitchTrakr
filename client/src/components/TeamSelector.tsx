import { useTeam } from "@/contexts/TeamContext";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function TeamSelector() {
  const { selectedTeam, setSelectedTeam, teams } = useTeam();

  if (!teams || teams.length <= 1) {
    return null; // Don't show selector if 0 or 1 teams
  }

  return (
    <div className="flex items-center space-x-2">
      <span className="text-sm font-medium text-gray-700">Team:</span>
      <Select
        value={selectedTeam?.id || ""}
        onValueChange={(teamId) => {
          const team = teams.find(t => t.id === teamId);
          setSelectedTeam(team || null);
        }}
      >
        <SelectTrigger className="w-48" data-testid="select-team">
          <SelectValue placeholder="Select a team" />
        </SelectTrigger>
        <SelectContent>
          {teams.map((team) => (
            <SelectItem key={team.id} value={team.id} data-testid={`team-option-${team.id}`}>
              {team.name} ({team.id.slice(0, 8)})
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}