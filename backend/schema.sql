
CREATE TABLE IF NOT EXISTS players (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL DEFAULT 'بازیکن',
  best_score INTEGER NOT NULL DEFAULT 0,
  total_games INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  last_seen INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id TEXT NOT NULL,
  score INTEGER NOT NULL,
  season TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(player_id) REFERENCES players(id)
);

CREATE INDEX IF NOT EXISTS idx_scores_season
ON scores(season, score DESC);

CREATE INDEX IF NOT EXISTS idx_scores_player
ON scores(player_id, created_at DESC);

CREATE TABLE IF NOT EXISTS welcome_log (
  player_id TEXT PRIMARY KEY,
  sent_at INTEGER NOT NULL
);
