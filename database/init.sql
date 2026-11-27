CREATE TABLE IF NOT EXISTS deployments (
  id UUID PRIMARY KEY,
  version VARCHAR(100) NOT NULL,
  status VARCHAR(30) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS incidents (
  id UUID PRIMARY KEY,
  service VARCHAR(100) NOT NULL,
  failure_type VARCHAR(100) NOT NULL,
  status VARCHAR(30) NOT NULL,
  detected_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recovered_at TIMESTAMPTZ,
  recovery_duration_ms INTEGER,
  attempts INTEGER NOT NULL DEFAULT 0,
  detail TEXT
);
CREATE TABLE IF NOT EXISTS experiments (
  id UUID PRIMARY KEY,
  failure_type VARCHAR(100) NOT NULL,
  target VARCHAR(100) NOT NULL,
  status VARCHAR(30) NOT NULL,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  detail TEXT
);
