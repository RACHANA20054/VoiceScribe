package com.speechtotext.dto;

import java.time.Instant;

/**
 * Transcription as returned to API clients.
 */
public record TranscriptionResponse(
        Long id,
        String text,
        String language,
        int wordCount,
        Integer durationSeconds,
        Instant createdAt,
        Instant updatedAt
) {
}
