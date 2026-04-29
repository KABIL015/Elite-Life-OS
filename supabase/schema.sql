-- Run this in your Supabase SQL Editor
CREATE TABLE IF NOT EXISTS plan_state_snapshots (
  sync_key TEXT PRIMARY KEY,
  payload JSONB,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Enable RLS
ALTER TABLE plan_state_snapshots ENABLE ROW LEVEL SECURITY;

-- Policy: Allow anonymous access (as requested, using master key logic)
CREATE POLICY "Allow all access" ON plan_state_snapshots
  FOR ALL
  USING (true)
  WITH CHECK (true);
