package com.speechtotext.service;

import com.speechtotext.dto.PageResponse;
import com.speechtotext.dto.TranscriptionRequest;
import com.speechtotext.dto.TranscriptionResponse;
import org.springframework.data.domain.Pageable;

/**
 * Business operations for transcriptions. Controllers depend on this interface,
 * which keeps them thin and makes the service easy to mock in tests.
 */
public interface TranscriptionService {

    TranscriptionResponse create(TranscriptionRequest request);

    TranscriptionResponse getById(Long id);

    /**
     * @param search   optional case-insensitive text filter
     * @param language optional language filter (en, hi, hinglish)
     */
    PageResponse<TranscriptionResponse> list(String search, String language, Pageable pageable);

    TranscriptionResponse update(Long id, TranscriptionRequest request);

    void delete(Long id);
}
