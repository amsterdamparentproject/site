-- Migration 014: Quiet log for filtered event submissions
--
-- postEvent (components/PostToWebhook.tsx) saves submissions caught by a
-- content filter (lib/event-spam.ts) here instead of sending them to Slack
-- review. No notification is sent: check the table now and then for real
-- events, and delete old rows (they contain submitter email addresses).
--
-- Until this table exists, filtered submissions still go to review.
--
-- Run in Supabase SQL editor (production and test environments separately).

CREATE TABLE activities.filtered_submissions (
  id         bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY,
  title      text NOT NULL,
  url        text,
  email      text,
  notes      text,
  reason     text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE activities.filtered_submissions ENABLE ROW LEVEL SECURITY;
GRANT ALL ON activities.filtered_submissions TO service_role;
