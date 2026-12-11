package com.speechtotext;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Entry point for the Real-Time Speech-to-Text REST API.
 */
@SpringBootApplication
public class SpeechToTextApplication {

    public static void main(String[] args) {
        SpringApplication.run(SpeechToTextApplication.class, args);
    }
}
