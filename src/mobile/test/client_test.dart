import 'dart:async';
import 'dart:convert';

import 'package:flutter_test/flutter_test.dart';
import 'package:fraudguard_mobile/api/client.dart';
import 'package:fraudguard_mobile/api/models.dart';
import 'package:fraudguard_mobile/storage.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'support.dart';

ApiClient clientWith(MockClientHandler handler) => ApiClient(
  baseUrl: 'http://api.test',
  sessionId: sessionId,
  client: MockClient(handler),
  timeout: const Duration(milliseconds: 50),
);

Matcher fails(ApiErrorKind kind, {String? code}) => throwsA(
  isA<ApiException>().having((e) => e.kind, 'kind', kind).having((e) => e.code, 'code', code),
);

void main() {
  test('sends the message with the session and reads the result', () async {
    late http.Request sent;
    final analysis = await clientWith((request) async {
      sent = request;
      return jsonResponse(analysisJson());
    }).analyze('Привет', language: 'ru');

    expect(sent.url.toString(), 'http://api.test/api/v1/analyze');
    expect(sent.headers['X-Session-ID'], sessionId);
    expect(jsonDecode(sent.body), {'message': 'Привет', 'language': 'ru', 'source': 'web'});
    expect(analysis.classification, Classification.fraudulent);
    expect(analysis.riskPercent, 89);
    expect(analysis.indicators.single.type, 'urgency');
  });

  test('omits the language when the backend should detect it', () async {
    late Map<String, dynamic> body;
    await clientWith((request) async {
      body = jsonDecode(request.body) as Map<String, dynamic>;
      return jsonResponse(analysisJson());
    }).analyze('Hi');
    expect(body.containsKey('language'), isFalse);
  });

  test('the risk of a safe message is the rest of its confidence', () {
    final json = analysisJson(classification: 'safe', confidence: 0.97, riskLevel: 'low');
    expect(Analysis.fromJson(json).riskPercent, 3);
  });

  test('explains rejected requests', () async {
    final limited = clientWith(
      (_) async => jsonResponse(
        {'error': 'rate_limited', 'message': ''},
        status: 429,
        headers: {'retry-after': '90'},
      ),
    );
    await expectLater(
      limited.analyze('x'),
      throwsA(
        isA<ApiException>()
            .having((e) => e.kind, 'kind', ApiErrorKind.rateLimited)
            .having((e) => e.retryAfter, 'retryAfter', const Duration(seconds: 90)),
      ),
    );
    final invalid = clientWith(
      (_) async => jsonResponse({'error': 'invalid_message', 'message': ''}, status: 400),
    );
    await expectLater(
      invalid.analyze('x'),
      fails(ApiErrorKind.badRequest, code: 'invalid_message'),
    );
    final proxy = clientWith((_) async => http.Response('<html>', 502));
    await expectLater(proxy.analyze('x'), fails(ApiErrorKind.server));
  });

  test('reports a missing connection and a slow server', () async {
    final offline = clientWith((_) async => throw http.ClientException('refused'));
    await expectLater(offline.analyze('x'), fails(ApiErrorKind.network));
    final slow = clientWith((_) => Completer<http.Response>().future);
    await expectLater(slow.analyze('x'), fails(ApiErrorKind.timeout));
  });

  test('an unknown class is an error, not a safe result', () async {
    final client = clientWith((_) async => jsonResponse(analysisJson(classification: 'new')));
    await expectLater(client.analyze('x'), fails(ApiErrorKind.server));
  });

  test('session identifiers are different version 4 UUIDs', () {
    final uuid = RegExp(r'^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$');
    final ids = {for (var i = 0; i < 100; i++) newSessionId()};
    expect(ids, hasLength(100));
    expect(ids, everyElement(matches(uuid)));
  });
}
