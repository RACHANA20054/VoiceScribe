package com.speechtotext.mapper;

import com.speechtotext.dto.TranscriptionResponse;
import com.speechtotext.entity.Transcription;
import org.springframework.stereotype.Component;

/**
 * Converts between entities and DTOs so the persistence model never leaks into the API.
 */
@Component
public class TranscriptionMapper {

    public TranscriptionResponse toResponse(Transcription entity) {
        return new TranscriptionResponse(
                entity.getId(),
                entity.getText(),
                entity.getLanguage(),
                entity.getWordCount(),
                entity.getDurationSeconds(),
                entity.getCreatedAt(),
                entity.getUpdatedAt());
    }
}
