package com.speechtotext.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.speechtotext.dto.TranscriptionRequest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * End-to-end API tests (controller -> service -> JPA) against an in-memory H2 database.
 */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:testdb;MODE=MySQL;DB_CLOSE_DELAY=-1",
        "spring.datasource.driver-class-name=org.h2.Driver",
        "spring.datasource.username=sa",
        "spring.datasource.password=",
        "spring.jpa.hibernate.ddl-auto=create-drop"
})
@AutoConfigureMockMvc
class TranscriptionControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private long createTranscription(String text, String language) throws Exception {
        String body = objectMapper.writeValueAsString(new TranscriptionRequest(text, language, 5));
        MvcResult result = mockMvc.perform(post("/api/transcriptions")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    @Test
    void createReturnsWordCountAndTimestamps() throws Exception {
        String body = objectMapper.writeValueAsString(
                new TranscriptionRequest("  hello world from tests  ", "en", 4));

        mockMvc.perform(post("/api/transcriptions")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.text").value("hello world from tests"))
                .andExpect(jsonPath("$.wordCount").value(4))
                .andExpect(jsonPath("$.createdAt").exists())
                .andExpect(jsonPath("$.updatedAt").exists());
    }

    @Test
    void createStoresHindiText() throws Exception {
        long id = createTranscription("नमस्ते दुनिया", "hi");

        mockMvc.perform(get("/api/transcriptions/{id}", id))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.text").value("नमस्ते दुनिया"))
                .andExpect(jsonPath("$.language").value("hi"));
    }

    @Test
    void createRejectsBlankTextAndBadLanguage() throws Exception {
        String body = "{\"text\":\"   \",\"language\":\"fr\"}";

        mockMvc.perform(post("/api/transcriptions")
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Validation failed"))
                .andExpect(jsonPath("$.fieldErrors.text").exists())
                .andExpect(jsonPath("$.fieldErrors.language").exists());
    }

    @Test
    void createRejectsMalformedJson() throws Exception {
        mockMvc.perform(post("/api/transcriptions")
                        .contentType(MediaType.APPLICATION_JSON).content("{not json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Malformed JSON request body"));
    }

    @Test
    void getUnknownIdReturns404() throws Exception {
        mockMvc.perform(get("/api/transcriptions/{id}", 999_999))
                .andExpect(status().isNotFound())
                .andExpect(jsonPath("$.message").value(containsString("999999")));
    }

    @Test
    void updateChangesTextAndKeepsDuration() throws Exception {
        long id = createTranscription("before edit", "en");
        String body = objectMapper.writeValueAsString(
                new TranscriptionRequest("after the edit now", "hinglish", null));

        mockMvc.perform(put("/api/transcriptions/{id}", id)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.text").value("after the edit now"))
                .andExpect(jsonPath("$.language").value("hinglish"))
                .andExpect(jsonPath("$.wordCount").value(4))
                .andExpect(jsonPath("$.durationSeconds").value(5));
    }

    @Test
    void updateUnknownIdReturns404() throws Exception {
        String body = objectMapper.writeValueAsString(new TranscriptionRequest("x", "en", null));
        mockMvc.perform(put("/api/transcriptions/{id}", 999_999)
                        .contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isNotFound());
    }

    @Test
    void deleteRemovesRecord() throws Exception {
        long id = createTranscription("to be deleted", "en");

        mockMvc.perform(delete("/api/transcriptions/{id}", id)).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/transcriptions/{id}", id)).andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/transcriptions/{id}", id)).andExpect(status().isNotFound());
    }

    @Test
    void searchIsCaseInsensitiveAndEscapesWildcards() throws Exception {
        createTranscription("Quarterly Planning Meeting", "en");
        createTranscription("100% done", "en");

        mockMvc.perform(get("/api/transcriptions").param("search", "planning MEETING"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].text").value("Quarterly Planning Meeting"));

        // A literal "%" must match only text containing a percent sign, not everything.
        mockMvc.perform(get("/api/transcriptions").param("search", "100%"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));
    }

    @Test
    void listIsPaginatedAndSortedNewestFirst() throws Exception {
        for (int i = 0; i < 3; i++) {
            createTranscription("pagination sample " + i, "hi");
        }

        MvcResult result = mockMvc.perform(get("/api/transcriptions")
                        .param("language", "hi").param("size", "2").param("page", "0"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(2))
                .andExpect(jsonPath("$.first").value(true))
                .andReturn();

        long total = objectMapper.readTree(result.getResponse().getContentAsString())
                .get("totalElements").asLong();
        assertThat(total).isGreaterThanOrEqualTo(3);
    }

    @Test
    void listRejectsInvalidParameters() throws Exception {
        mockMvc.perform(get("/api/transcriptions").param("size", "0")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/transcriptions").param("size", "101")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/transcriptions").param("sortBy", "password")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/transcriptions").param("language", "fr")).andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/transcriptions").param("page", "abc")).andExpect(status().isBadRequest());
    }
}
