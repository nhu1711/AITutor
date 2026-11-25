package com.aitutor.modules.curriculum.controller;

import static org.mockito.BDDMockito.given;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.aitutor.config.SecurityConfig;
import com.aitutor.modules.curriculum.dto.SubjectResponse;
import com.aitutor.modules.curriculum.service.CatalogService;
import com.aitutor.modules.auth.security.GoogleOAuthSuccessHandler;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.test.web.servlet.MockMvc;

@WebMvcTest(CatalogController.class)
@org.springframework.context.annotation.Import(SecurityConfig.class)
class CatalogControllerTest {
  @Autowired MockMvc mvc;
  @MockBean CatalogService catalog;
  @MockBean GoogleOAuthSuccessHandler googleOAuthSuccessHandler;

  @Test
  void returnsSubjects() throws Exception {
    given(catalog.subjects())
        .willReturn(List.of(new SubjectResponse("math-1", "Toán", "Lớp 1", "Demo", true)));
    mvc.perform(get("/api/v1/catalog/subjects"))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$[0].id").value("math-1"));
  }
}
