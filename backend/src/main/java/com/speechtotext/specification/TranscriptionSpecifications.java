package com.speechtotext.specification;

import com.speechtotext.entity.Transcription;
import org.springframework.data.jpa.domain.Specification;

import java.util.Locale;

/**
 * Composable query predicates, so search and filters can be combined without
 * writing a JPQL string for every combination.
 */
public final class TranscriptionSpecifications {

    private static final char ESCAPE = '\\';

    private TranscriptionSpecifications() {
    }

    /** Case-insensitive "contains" search on the text. LIKE wildcards typed by the user are escaped. */
    public static Specification<Transcription> textContains(String term) {
        String escaped = term.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return (root, query, cb) ->
                cb.like(cb.lower(root.get("text")), "%" + escaped + "%", ESCAPE);
    }

    public static Specification<Transcription> hasLanguage(String language) {
        return (root, query, cb) -> cb.equal(root.get("language"), language);
    }
}
