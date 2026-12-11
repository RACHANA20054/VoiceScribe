package com.speechtotext.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * A single saved transcription.
 *
 * <p>Timestamps are stored in UTC as {@link Instant}; the frontend converts them
 * to the viewer's local time zone.</p>
 */
@Entity
@Table(
        name = "transcriptions",
        indexes = {
                @Index(name = "idx_transcriptions_created_at", columnList = "created_at"),
                @Index(name = "idx_transcriptions_language", columnList = "language")
        })
public class Transcription {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** The transcribed text (may contain Devanagari, so the column must be utf8mb4). */
    @Column(name = "content", nullable = false, columnDefinition = "TEXT")
    private String text;

    /** Detected language: en, hi or hinglish. */
    @Column(name = "language", nullable = false, length = 20)
    private String language;

    @Column(name = "word_count", nullable = false)
    private int wordCount;

    /** How long the user spoke, in seconds (optional). */
    @Column(name = "duration_seconds")
    private Integer durationSeconds;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void onCreate() {
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    @PreUpdate
    void onUpdate() {
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }

    public String getText() { return text; }
    public void setText(String text) { this.text = text; }

    public String getLanguage() { return language; }
    public void setLanguage(String language) { this.language = language; }

    public int getWordCount() { return wordCount; }
    public void setWordCount(int wordCount) { this.wordCount = wordCount; }

    public Integer getDurationSeconds() { return durationSeconds; }
    public void setDurationSeconds(Integer durationSeconds) { this.durationSeconds = durationSeconds; }

    public Instant getCreatedAt() { return createdAt; }
    public Instant getUpdatedAt() { return updatedAt; }
}
