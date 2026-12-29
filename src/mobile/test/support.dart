import 'dart:convert';

import 'package:http/http.dart' as http;

const sessionId = '3f1c9a52-7d0e-4b7a-9c55-0d8f1e2a6b34';

Map<String, dynamic> analysisJson({
  String classification = 'fraudulent',
  double confidence = 0.89,
  String riskLevel = 'high',
  bool languageSupported = true,
  List<Map<String, dynamic>>? indicators,
}) => {
  'id': '0b9f0c1e-1111-4222-8333-444455556666',
  'classification': classification,
  'confidence': confidence,
  'risk_level': riskLevel,
  'indicators':
      indicators ??
      [
        {'type': 'urgency', 'title': 'Urgency language', 'evidence': 'today', 'severity': 'high'},
      ],
  'top_terms': [
    {'term': 'delivery fee', 'weight': 1.234},
  ],
  'warning': {'show': true, 'title': 'x', 'text': 'y'},
  'source': 'web',
  'language': 'en',
  'language_supported': languageSupported,
  'model_version': 'svm-1',
  'processing_time_ms': 42,
  'created_at': '2026-12-28T10:00:00Z',
  'preview': 'x',
};

http.Response jsonResponse(
  Object body, {
  int status = 200,
  Map<String, String> headers = const {},
}) => http.Response.bytes(
  utf8.encode(jsonEncode(body)),
  status,
  headers: {'content-type': 'application/json; charset=utf-8', ...headers},
);
