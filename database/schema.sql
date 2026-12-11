-- ====================================================================
-- Real-Time Speech-to-Text - MySQL schema (MySQL 8.x)
--
-- The backend can also create this table itself (spring.jpa.hibernate.ddl-auto=update).
-- Run this script when you prefer explicit, reviewable DDL, e.g. with
-- JPA_DDL_AUTO=validate in production.
-- ====================================================================

-- LOCAL ONLY: on Railway the database ("railway") already exists, so skip these two lines.
CREATE DATABASE IF NOT EXISTS speech_to_text
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;
USE speech_to_text;

-- utf8mb4 is required: Hindi (Devanagari) and emoji do not fit in MySQL's legacy "utf8".
CREATE TABLE IF NOT EXISTS transcriptions (
    id               BIGINT       NOT NULL AUTO_INCREMENT,
    content          TEXT         NOT NULL,                 -- transcribed text (up to 20,000 chars enforced by the API)
    language         VARCHAR(20)  NOT NULL,                 -- en | hi | hinglish
    word_count       INT          NOT NULL DEFAULT 0,
    duration_seconds INT          NULL,                     -- how long the user spoke
    created_at       DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),  -- stored in UTC by the API
    updated_at       DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
                                  ON UPDATE CURRENT_TIMESTAMP(6),

    PRIMARY KEY (id),
    CONSTRAINT chk_transcriptions_language CHECK (language IN ('en', 'hi', 'hinglish')),
    CONSTRAINT chk_transcriptions_duration CHECK (duration_seconds IS NULL OR duration_seconds >= 0),

    -- History is shown newest-first, so index the sort column.
    INDEX idx_transcriptions_created_at (created_at),
    -- Supports the language filter on the dashboard.
    INDEX idx_transcriptions_language (language)
) ENGINE = InnoDB
  DEFAULT CHARSET = utf8mb4
  COLLATE = utf8mb4_unicode_ci;

-- Optional sample rows for a quick smoke test.
-- INSERT INTO transcriptions (content, language, word_count, duration_seconds) VALUES
--   ('Hello, this is my first transcription', 'en', 6, 4),
--   ('मुझे कल सुबह बाज़ार जाना है', 'hi', 6, 5),
--   ('mujhe kal meeting attend karni hai', 'hinglish', 6, 4);
