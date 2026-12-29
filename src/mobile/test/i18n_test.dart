import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:fraudguard_mobile/api/client.dart';
import 'package:fraudguard_mobile/i18n.dart';

Map<String, dynamic> read(String path) =>
    jsonDecode(File(path).readAsStringSync()) as Map<String, dynamic>;

Map<String, String> flatten(Map<String, dynamic> json, [String prefix = '']) => {
  for (final MapEntry(:key, :value) in json.entries)
    if (value is Map<String, dynamic>)
      ...flatten(value, '$prefix$key.')
    else
      '$prefix$key': value as String,
};

final pluralSuffix = RegExp(r'_(one|few|many|other)$');

void main() {
  Texts texts(String code) => Texts(code, read('assets/i18n/$code.json'));

  test('all languages have the same keys', () {
    Set<String> keys(String code) =>
        flatten(read('assets/i18n/$code.json')).keys
            .map((key) => key.replaceFirst(pluralSuffix, ''))
            .toSet();
    expect(keys('ru'), keys('en'));
    expect(keys('kk'), keys('en'));
  });

  test('the wording is the same as in the web application', () {
    for (final code in languageNames.keys) {
      final web = flatten(read('../frontend/src/i18n/$code.json'));
      flatten(read('assets/i18n/$code.json')).forEach((key, text) {
        expect(text, web[key], reason: '$code: $key');
      });
    }
  });

  test('Russian plural forms', () {
    final t = texts('ru');
    String count(int n) => t.plural('result.explanation.count', n);
    expect(count(1), 'На оценку повлиял 1 признак.');
    expect(count(3), 'На оценку повлияли 3 признака.');
    expect(count(5), 'На оценку повлияли 5 признаков.');
    expect(count(11), 'На оценку повлияли 11 признаков.');
    expect(count(21), 'На оценку повлиял 21 признак.');
  });

  test('error texts', () {
    final t = texts('ru');
    expect(
      t.error(const ApiException(ApiErrorKind.rateLimited, retryAfter: Duration(seconds: 90))),
      contains('2 минуты'),
    );
    expect(
      t.error(const ApiException(ApiErrorKind.badRequest, code: 'invalid_message')),
      t('errors.code.invalid_message'),
    );
    expect(t.error(const ApiException(ApiErrorKind.server, code: 'new_code')), t('errors.server'));
  });
}
