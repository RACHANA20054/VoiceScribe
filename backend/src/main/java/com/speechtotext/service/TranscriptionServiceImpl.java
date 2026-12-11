package com.speechtotext.service;

import com.speechtotext.dto.PageResponse;
import com.speechtotext.dto.TranscriptionRequest;
import com.speechtotext.dto.TranscriptionResponse;
import com.speechtotext.entity.Transcription;
import com.speechtotext.exception.ResourceNotFoundException;
import com.speechtotext.mapper.TranscriptionMapper;
import com.speechtotext.repository.TranscriptionRepository;
import com.speechtotext.specification.TranscriptionSpecifications;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@Transactional(readOnly = true)
public class TranscriptionServiceImpl implements TranscriptionService {

    private static final String RESOURCE = "Transcription";

    private final TranscriptionRepository repository;
    private final TranscriptionMapper mapper;

    public TranscriptionServiceImpl(TranscriptionRepository repository, TranscriptionMapper mapper) {
        this.repository = repository;
        this.mapper = mapper;
    }

    @Override
    @Transactional
    public TranscriptionResponse create(TranscriptionRequest request) {
        Transcription entity = new Transcription();
        apply(entity, request);
        entity.setDurationSeconds(request.durationSeconds());
        return mapper.toResponse(repository.save(entity));
    }

    @Override
    public TranscriptionResponse getById(Long id) {
        return mapper.toResponse(findOrThrow(id));
    }

    @Override
    public PageResponse<TranscriptionResponse> list(String search, String language, Pageable pageable) {
        // Start from "match everything" and AND on whichever filters were supplied.
        Specification<Transcription> spec = (root, query, cb) -> cb.conjunction();
        if (StringUtils.hasText(search)) {
            spec = spec.and(TranscriptionSpecifications.textContains(search.trim()));
        }
        if (StringUtils.hasText(language)) {
            spec = spec.and(TranscriptionSpecifications.hasLanguage(language));
        }
        Page<TranscriptionResponse> page = repository.findAll(spec, pageable).map(mapper::toResponse);
        return PageResponse.from(page);
    }

    @Override
    @Transactional
    public TranscriptionResponse update(Long id, TranscriptionRequest request) {
        Transcription entity = findOrThrow(id);
        apply(entity, request);
        if (request.durationSeconds() != null) {
            entity.setDurationSeconds(request.durationSeconds());
        }
        // Dirty checking flushes the change on commit; @PreUpdate refreshes updatedAt.
        return mapper.toResponse(entity);
    }

    @Override
    @Transactional
    public void delete(Long id) {
        repository.delete(findOrThrow(id));
    }

    private Transcription findOrThrow(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException(RESOURCE, id));
    }

    /** Copies the editable fields and derives the word count. */
    private void apply(Transcription entity, TranscriptionRequest request) {
        String text = request.text().trim();
        entity.setText(text);
        entity.setLanguage(request.language());
        entity.setWordCount(countWords(text));
    }

    private static int countWords(String text) {
        return text.isEmpty() ? 0 : text.split("\\s+").length;
    }
}
