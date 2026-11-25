package com.aitutor.modules.curriculum.controller;

import com.aitutor.modules.curriculum.dto.SubjectResponse;
import com.aitutor.modules.curriculum.service.CatalogService;
import java.util.List;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/catalog")
public class CatalogController {
  private final CatalogService catalog;

  public CatalogController(CatalogService catalog) {
    this.catalog = catalog;
  }

  @GetMapping("/subjects")
  public List<SubjectResponse> subjects() {
    return catalog.subjects();
  }
}
