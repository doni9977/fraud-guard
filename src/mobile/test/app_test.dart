import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:fraudguard_mobile/api/client.dart';
import 'package:fraudguard_mobile/app.dart';
import 'package:fraudguard_mobile/i18n.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:material_ui/material_ui.dart';

import 'support.dart';

Texts texts(String code) => Texts(
  code,
  jsonDecode(File('assets/i18n/$code.json').readAsStringSync()) as Map<String, dynamic>,
);

Future<void> pumpApp(WidgetTester tester, MockClientHandler handler, {String code = 'en'}) =>
    tester.pumpWidget(
      FraudGuardApp(
        api: ApiClient(
          baseUrl: 'http://api.test',
          sessionId: sessionId,
          client: MockClient(handler),
        ),
        initialTexts: texts(code),
        onLanguageChanged: (_) {},
      ),
    );

Future<void> tap(WidgetTester tester, Finder finder) async {
  // The list builds only what is near the screen.
  await tester.scrollUntilVisible(finder, 100, scrollable: find.byType(Scrollable).first);
  await tester.ensureVisible(finder);
  await tester.pumpAndSettle();
  await tester.tap(finder);
  await tester.pumpAndSettle();
}

Future<void> check(WidgetTester tester, Texts t) async {
  await tester.enterText(find.byType(TextField), 'Pay the delivery fee today');
  await tap(tester, find.byType(Checkbox));
  await tap(tester, find.text(t('analyze.button')));
}

void main() {
  testWidgets('does not send an empty message or a message without consent', (tester) async {
    var requests = 0;
    await pumpApp(tester, (_) async {
      requests++;
      return jsonResponse(analysisJson());
    });
    final t = texts('en');
    await tap(tester, find.text(t('analyze.button')));
    expect(find.text(t('errors.empty'), skipOffstage: false), findsOneWidget);
    expect(find.text(t('errors.consent'), skipOffstage: false), findsOneWidget);
    expect(requests, 0);
  });

  testWidgets('shows the result and starts again', (tester) async {
    await pumpApp(tester, (_) async => jsonResponse(analysisJson()));
    final t = texts('en');
    await check(tester, t);
    expect(find.text('89%'), findsOneWidget);
    expect(find.text(t('result.warning.fraudulent.title')), findsOneWidget);
    await tester.scrollUntilVisible(find.text('“today”'), 200);
    await tester.scrollUntilVisible(find.text(t('result.actions.another')), 200);
    await tap(tester, find.text(t('result.actions.another')));
    expect(find.text('Pay the delivery fee today'), findsNothing);
  });

  testWidgets('says when the model does not know the language', (tester) async {
    final json = analysisJson(
      classification: 'safe',
      confidence: 0.95,
      riskLevel: 'low',
      languageSupported: false,
      indicators: [],
    );
    await pumpApp(tester, (_) async => jsonResponse(json), code: 'ru');
    final t = texts('ru');
    await check(tester, t);
    expect(find.text('5%'), findsOneWidget);
    expect(find.text(t('result.unsupported.title')), findsOneWidget);
    expect(find.text(t('result.warning.fraudulent.title')), findsNothing);
  });

  testWidgets('keeps the message when the server cannot be reached', (tester) async {
    await pumpApp(tester, (_) async => throw http.ClientException('refused'));
    final t = texts('en');
    await check(tester, t);
    expect(find.text(t('errors.network'), skipOffstage: false), findsOneWidget);
    expect(find.text('Pay the delivery fee today', skipOffstage: false), findsOneWidget);
  });

  testWidgets('fits a small screen with large text in every language', (tester) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    tester.platformDispatcher.textScaleFactorTestValue = 1.6;
    addTearDown(tester.view.reset);
    addTearDown(tester.platformDispatcher.clearTextScaleFactorTestValue);
    for (final code in languageNames.keys) {
      await tester.pumpWidget(const SizedBox());
      await pumpApp(tester, (_) async => jsonResponse(analysisJson()), code: code);
      await tester.pumpAndSettle();
      await check(tester, texts(code));
      await tester.scrollUntilVisible(find.text(texts(code)('result.disclaimer')), 300);
      expect(tester.takeException(), isNull);
    }
  });
}
