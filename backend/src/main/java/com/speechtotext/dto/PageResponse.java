package com.speechtotext.dto;

import org.springframework.data.domain.Page;

import java.util.List;

/**
 * Stable, framework-independent pagination envelope.
 * (Serialising Spring's PageImpl directly is discouraged because its JSON shape is not guaranteed.)
 */
public record PageResponse<T>(
        List<T> content,
        int page,
        int size,
        long totalElements,
        int totalPages,
        boolean first,
        boolean last
) {
    public static <T> PageResponse<T> from(Page<T> page) {
        return new PageResponse<>(
                page.getContent(),
                page.getNumber(),
                page.getSize(),
                page.getTotalElements(),
                page.getTotalPages(),
                page.isFirst(),
                page.isLast());
    }
}
