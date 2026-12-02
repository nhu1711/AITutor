package com.aitutor.modules.learning.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeSet;

/** SHA-256 of recursively key-sorted UTF-8 JSON {answer,grading,question} from V8. */
final class Num01AssessmentManifest {
  private static final ObjectMapper JSON = new ObjectMapper();
  private static final Map<String, String> EXPECTED = Map.ofEntries(
      Map.entry("ASMT-N01-01", "d2d892002e0c6443f1210cecd5f61c8133046634483b9a3478894bfcabcf14b5"),
      Map.entry("ASMT-N01-02", "05554c10436261fef9ba0b9685a37b8a5adbc26c730fbdadae5b5bef04f793e3"),
      Map.entry("ASMT-N01-03", "61c0ba3bf0a54cd52bdfedb32fb008c8248d2bcc4fe70f4de388465330b64418"),
      Map.entry("ASMT-N01-04", "ec704505487a2408202b47750b2d1aac97e2c100bc58cf68b70da10522ada2ad"),
      Map.entry("ASMT-N01-05", "83e5f125c3075d29b28da8c1544510cb7c0c03fbaab0b1249601661549468bbd"),
      Map.entry("ASMT-N01-B-01", "09664dfa568369726c455ae13a65956d63095d5f1a6540b6f50641474c47fe3c"),
      Map.entry("ASMT-N01-B-02", "1eb3c4557143a29d8c50488f220a8d699c61fe2fd17f3be43a37636ebf1ad77d"),
      Map.entry("ASMT-N01-B-03", "02f3e5b07a842539ecc95faa832c59a662fff2a7772c1381725450b8b51b582b"),
      Map.entry("ASMT-N01-B-04", "45abb2d9282aef06e1e5adfd6be76662d72005df4f1f98f3ae9fe45e905cd51d"),
      Map.entry("ASMT-N01-B-05", "28e8dc0f36446b3d1550e3dcdbcef85b020fa4022a88e315fb3dd34fb4caef0f"));
  private Num01AssessmentManifest() {}

  static boolean matches(Map<String, Object> row) {
    try {
      String expected = EXPECTED.get(String.valueOf(row.get("code")));
      if (expected == null) return false;
      ObjectNode source = JSON.createObjectNode();
      source.set("question", JSON.readTree(String.valueOf(row.get("question"))));
      source.set("answer", JSON.readTree(String.valueOf(row.get("answer_key"))));
      source.set("grading", JSON.readTree(String.valueOf(row.get("grading_rule"))));
      byte[] bytes = JSON.writeValueAsString(sorted(source)).getBytes(StandardCharsets.UTF_8);
      return expected.equals(HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(bytes)));
    } catch (Exception error) { throw new IllegalStateException("Không thể xác minh nội dung kiểm tra.", error); }
  }

  private static JsonNode sorted(JsonNode node) {
    if (node.isObject()) {
      ObjectNode result = JSON.createObjectNode();
      var names = new TreeSet<String>(); node.fieldNames().forEachRemaining(names::add);
      for (String name : names) result.set(name, sorted(node.get(name)));
      return result;
    }
    if (node.isArray()) {
      ArrayNode result = JSON.createArrayNode();
      node.forEach(item -> result.add(sorted(item)));
      return result;
    }
    return node;
  }
}
