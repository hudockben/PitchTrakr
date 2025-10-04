-- Script to pull Brady Oakes at-bats for Freeport game
-- Run this against your PRODUCTION database

-- First, find the Freeport game ID
SELECT 
  id as game_id,
  opponent,
  game_date,
  status,
  home_team
FROM games
WHERE opponent LIKE '%Freeport%'
ORDER BY game_date DESC;

-- Then, get all Brady Oakes at-bats for that game
-- Replace 'GAME_ID_HERE' with the actual game ID from the query above
SELECT 
  ab.id as at_bat_id,
  ab.game_id,
  g.opponent,
  ab.inning,
  ab.half_inning,
  ab.batter_name,
  ab.pitcher_name,
  ab.result,
  ab.outs,
  COUNT(p.id) as pitch_count
FROM at_bats ab
JOIN games g ON ab.game_id = g.id
LEFT JOIN pitches p ON p.at_bat_id = ab.id
WHERE g.opponent LIKE '%Freeport%'
  AND ab.batter_name = 'Brady Oakes'
GROUP BY ab.id, ab.game_id, g.opponent, ab.inning, ab.half_inning, 
         ab.batter_name, ab.pitcher_name, ab.result, ab.outs
ORDER BY ab.inning, ab.half_inning, ab.id;

-- Summary: Count total at-bats by pitcher for Brady Oakes in Freeport game
SELECT 
  ab.pitcher_name,
  COUNT(ab.id) as total_at_bats,
  STRING_AGG(ab.result, ', ') as results,
  STRING_AGG(CONCAT('Inning ', ab.inning, ' ', ab.half_inning), ', ') as innings
FROM at_bats ab
JOIN games g ON ab.game_id = g.id
WHERE g.opponent LIKE '%Freeport%'
  AND ab.batter_name = 'Brady Oakes'
GROUP BY ab.pitcher_name
ORDER BY ab.pitcher_name;

-- Check for potential duplicates (same batter, pitcher, inning, half_inning, result)
SELECT 
  ab.batter_name,
  ab.pitcher_name,
  ab.inning,
  ab.half_inning,
  ab.result,
  COUNT(*) as duplicate_count,
  STRING_AGG(ab.id::text, ', ') as at_bat_ids
FROM at_bats ab
JOIN games g ON ab.game_id = g.id
WHERE g.opponent LIKE '%Freeport%'
  AND ab.batter_name = 'Brady Oakes'
GROUP BY ab.batter_name, ab.pitcher_name, ab.inning, ab.half_inning, ab.result
HAVING COUNT(*) > 1;
