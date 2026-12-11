package com.speechtotext.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;

/**
 * Payload accepted by POST and PUT /api/transcriptions.
 *
 * @param text            the transcribed text
 * @param language        en, hi or hinglish
 * @param durationSeconds optional recording length; left unchanged on update when omitted
 */
public record TranscriptionRequest(

        @NotBlank(message = "Transcription text must not be blank")
        @Size(max = 20000, message = "Transcription text must be at most 20000 characters")
        String text,

        @NotBlank(message = "Language is required")
        @Pattern(regexp = "^(en|hi|hinglish)$", message = "Language must be one of: en, hi, hinglish")
        String language,

        @PositiveOrZero(message = "Duration must be zero or positive")
        Integer durationSeconds
) {
}
