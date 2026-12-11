package com.speechtotext.controller;

import com.speechtotext.dto.PageResponse;
import com.speechtotext.dto.TranscriptionRequest;
import com.speechtotext.dto.TranscriptionResponse;
import com.speechtotext.exception.BadRequestException;
import com.speechtotext.service.TranscriptionService;
import jakarta.validation.Valid;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.net.URI;
import java.util.Set;

/**
 * REST endpoints for transcription CRUD, search and pagination.
 */
@RestController
@RequestMapping("/api/transcriptions")
public class TranscriptionController {

    private static final Set<String> SORTABLE_FIELDS = Set.of("createdAt", "updatedAt", "wordCount");
    private static final Set<String> LANGUAGES = Set.of("en", "hi", "hinglish");
    private static final int MAX_PAGE_SIZE = 100;

    private final TranscriptionService service;

    public TranscriptionController(TranscriptionService service) {
        this.service = service;
    }

    /** POST /api/transcriptions - 201 Created with a Location header. */
    @PostMapping
    public ResponseEntity<TranscriptionResponse> create(@Valid @RequestBody TranscriptionRequest request) {
        TranscriptionResponse created = service.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}").buildAndExpand(created.id()).toUri();
        return ResponseEntity.created(location).body(created);
    }

    /** GET /api/transcriptions?page=0&size=10&search=hello&language=hi&sortBy=createdAt&direction=desc */
    @GetMapping
    public PageResponse<TranscriptionResponse> list(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String language,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String direction) {

        if (page < 0) {
            throw new BadRequestException("page must be zero or greater");
        }
        if (size < 1 || size > MAX_PAGE_SIZE) {
            throw new BadRequestException("size must be between 1 and " + MAX_PAGE_SIZE);
        }
        // Whitelisting prevents clients from sorting on arbitrary (or non-existent) columns.
        if (!SORTABLE_FIELDS.contains(sortBy)) {
            throw new BadRequestException("sortBy must be one of " + SORTABLE_FIELDS);
        }
        if (StringUtils.hasText(language) && !LANGUAGES.contains(language)) {
            throw new BadRequestException("language must be one of " + LANGUAGES);
        }
        Sort.Direction dir = "asc".equalsIgnoreCase(direction) ? Sort.Direction.ASC : Sort.Direction.DESC;
        // Secondary sort on id keeps pagination stable when timestamps tie.
        Sort sort = Sort.by(dir, sortBy).and(Sort.by(dir, "id"));
        Pageable pageable = PageRequest.of(page, size, sort);

        return service.list(search, language, pageable);
    }

    /** GET /api/transcriptions/{id} */
    @GetMapping("/{id}")
    public TranscriptionResponse getById(@PathVariable Long id) {
        return service.getById(id);
    }

    /** PUT /api/transcriptions/{id} */
    @PutMapping("/{id}")
    public TranscriptionResponse update(@PathVariable Long id,
                                        @Valid @RequestBody TranscriptionRequest request) {
        return service.update(id, request);
    }

    /** DELETE /api/transcriptions/{id} - 204 No Content. */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        service.delete(id);
        return ResponseEntity.noContent().build();
    }
}
