package com.speechtotext.repository;

import com.speechtotext.entity.Transcription;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

/**
 * Data access for {@link Transcription}.
 * {@link JpaSpecificationExecutor} adds findAll(Specification, Pageable) for dynamic search.
 */
@Repository
public interface TranscriptionRepository
        extends JpaRepository<Transcription, Long>, JpaSpecificationExecutor<Transcription> {
}
