import 'dart:async';
import 'dart:convert';

import 'package:http/http.dart' as http;

import 'models.dart';

enum ApiErrorKind { rateLimited, timeout, network, server, badRequest }

class ApiException implements Exception {
  const ApiException(this.kind, {this.code, this.retryAfter});

  final ApiErrorKind kind;

  /// Machine-readable reason from the backend, for example "invalid_message".
  final String? code;

  /// Time until the next attempt is allowed (429).
  final Duration? retryAfter;

  @override
  String toString() => 'ApiException(${kind.name}, $code)';
}

class ApiClient {
  ApiClient({
    required this.baseUrl,
    required this.sessionId,
    http.Client? client,
    this.timeout = const Duration(seconds: 10),
  }) : _http = client ?? http.Client();

  final String baseUrl;

  /// Random identifier of this installation. The backend returns only the history that belongs to it.
  final String sessionId;
  final Duration timeout;
  final http.Client _http;

  Future<Analysis> analyze(String message, {String? language}) async {
    final json = await _post('/api/v1/analyze', {
      'message': message,
      'language': ?language,
      // The API has no value of its own for manual checks in the mobile app.
      'source': 'web',
    });
    try {
      return Analysis.fromJson(json);
    } on Object {
      throw const ApiException(ApiErrorKind.server);
    }
  }

  Future<Map<String, dynamic>> _post(String path, Object body) async {
    final http.Response response;
    try {
      response = await _http
          .post(
            Uri.parse('$baseUrl$path'),
            headers: {
              'Accept': 'application/json',
              'Content-Type': 'application/json',
              'X-Session-ID': sessionId,
            },
            body: jsonEncode(body),
          )
          .timeout(timeout);
    } on TimeoutException {
      throw const ApiException(ApiErrorKind.timeout);
    } on Exception {
      throw const ApiException(ApiErrorKind.network);
    }
    final json = _decode(response);
    if (response.statusCode >= 200 && response.statusCode < 300 && json != null) return json;
    throw _toException(response, json);
  }

  /// The body as UTF-8, or null when it is not a JSON object, for example an error page of a proxy.
  static Map<String, dynamic>? _decode(http.Response response) {
    try {
      return jsonDecode(utf8.decode(response.bodyBytes)) as Map<String, dynamic>;
    } on Object {
      return null;
    }
  }

  static ApiException _toException(http.Response response, Map<String, dynamic>? json) {
    final status = response.statusCode;
    final kind = switch (status) {
      429 => ApiErrorKind.rateLimited,
      >= 400 && < 500 => ApiErrorKind.badRequest,
      _ => ApiErrorKind.server,
    };
    final seconds = int.tryParse(response.headers['retry-after'] ?? '');
    final code = json?['error'];
    return ApiException(
      kind,
      code: code is String ? code : null,
      retryAfter: seconds == null ? null : Duration(seconds: seconds),
    );
  }
}
