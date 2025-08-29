// utils/gameLogic.ts

/**
 * List of results that end an at-bat
 */
export const atBatEndingResults = [
  "strikeout",
  "walk",
  "single",
  "double",
  "triple",
  "home run",
  "ground out",
  "fly out",
  "line out",
  "hit by pitch"
];

/**
 * Determines if it's the given team's turn to bat.
 * @param game - current game object
 * @param teamId - id of the team using this app (your team)
 * @returns true if this team is batting, false if opponent is batting
 */
export function isTeamBatting(game: any, teamId: string): boolean {
  if (!game || !teamId) return false;

  const { homeTeam, halfInning } = game;

  // Home team bats in the bottom half, away team bats in the top half
  const isHomeTeam = teamId === homeTeam?.id;

  return (isHomeTeam && halfInning === "bottom") ||
         (!isHomeTeam && halfInning === "top");
}

/**
 * Advances the batter index if the result ends the at-bat.
 * Normalizes case/spacing to prevent mismatches.
 * @param autoResult - result string (e.g. "Ground Out")
 * @param currentBatterIndex - the index of the current batter
 * @param lineup - the batting order array
 * @returns next batter index or null if no advance
 */
export function getNextBatterIndex(
  autoResult: string | null,
  currentBatterIndex: number,
  lineup: any[]
): number | null {
  if (!autoResult || lineup.length === 0) return null;

  const normalizedResult = autoResult.toLowerCase().trim();
  const normalizedResults = atBatEndingResults.map(r => r.toLowerCase());

  if (!normalizedResults.includes(normalizedResult)) {
    return null; // not an at-bat ending result
  }

  return (currentBatterIndex + 1) % lineup.length;
}