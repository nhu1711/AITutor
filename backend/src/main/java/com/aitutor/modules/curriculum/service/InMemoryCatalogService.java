package com.aitutor.modules.curriculum.service;

import com.aitutor.modules.curriculum.dto.SubjectResponse;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class InMemoryCatalogService implements CatalogService {
  public List<SubjectResponse> subjects() {
    return List.of(
        new SubjectResponse("math-1", "Toán", "Lớp 1", "Làm quen với số và phép tính.", true),
        new SubjectResponse(
            "vietnamese-1", "Tiếng Việt", "Lớp 1", "Nội dung mẫu cho môn học tương lai.", false));
  }
}
