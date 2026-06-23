-- Migration 008: Proficiency Tracking (Elo-based adaptive system)
-- User proficiency per skill (vocabulary, grammar, reading)

CREATE TABLE IF NOT EXISTS user_proficiency (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    skill VARCHAR(20) NOT NULL,
    elo_rating FLOAT NOT NULL DEFAULT 500,
    cefr_level VARCHAR(2) NOT NULL DEFAULT 'A1',
    total_answers INT NOT NULL DEFAULT 0,
    correct_answers INT NOT NULL DEFAULT 0,
    last_updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(user_id, skill)
);

-- Placement test history
CREATE TABLE IF NOT EXISTS placement_tests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    started_at TIMESTAMPTZ DEFAULT now(),
    completed_at TIMESTAMPTZ,
    initial_cefr VARCHAR(2),
    initial_elo FLOAT,
    total_questions INT DEFAULT 0,
    correct_answers INT DEFAULT 0,
    status VARCHAR(20) DEFAULT 'in_progress'
);

-- Add placement_completed flag to profiles
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS placement_completed BOOLEAN DEFAULT FALSE;

-- Add difficulty_elo to quiz_bank_questions for adaptive item selection
ALTER TABLE quiz_bank_questions ADD COLUMN IF NOT EXISTS difficulty_elo FLOAT DEFAULT 500;
