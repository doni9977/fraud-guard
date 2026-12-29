import 'dart:convert';

import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';

import 'api/client.dart';

const languageNames = {'en': 'English', 'ru': 'Русский', 'kk': 'Қазақша'};

/// Texts of the interface in one language. The wording is the same as in the web application.
class Texts {
  const Texts(this.language, this._values);

  final String language;
  final Map<String, dynamic> _values;

  static Future<Texts> load(String language) async {
    final source = await rootBundle.loadString('assets/i18n/$language.json');
    return Texts(language, jsonDecode(source) as Map<String, dynamic>);
  }

  static Texts of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<TextsScope>()!.texts;

  /// The text for a key such as "result.title", or null when there is none.
  String? find(String key) {
    Object? value = _values;
    for (final part in key.split('.')) {
      value = value is Map<String, dynamic> ? value[part] : null;
    }
    return value is String ? value : null;
  }

  String call(String key, [Map<String, Object> values = const {}]) {
    var text = find(key) ?? key;
    values.forEach((name, value) => text = text.replaceAll('{{$name}}', '$value'));
    return text;
  }

  String plural(String key, int count) {
    final form = '${key}_${_pluralForm(count)}';
    return call(find(form) == null ? '${key}_other' : form, {'count': count});
  }

  String _pluralForm(int n) {
    if (language != 'ru') return n == 1 ? 'one' : 'other';
    final tens = n % 100;
    return switch (n % 10) {
      1 when tens != 11 => 'one',
      >= 2 && <= 4 when tens < 12 || tens > 14 => 'few',
      _ => 'many',
    };
  }

  /// Explains a failed request.
  String error(ApiException e) {
    if (e.kind == ApiErrorKind.rateLimited) {
      final seconds = e.retryAfter?.inSeconds ?? 60;
      return plural('errors.rate_limited', (seconds / 60).ceil().clamp(1, 60));
    }
    return find('errors.code.${e.code}') ??
        call(switch (e.kind) {
          ApiErrorKind.timeout => 'errors.timeout',
          ApiErrorKind.network => 'errors.network',
          ApiErrorKind.badRequest => 'errors.bad_request',
          _ => 'errors.server',
        });
  }
}

class TextsScope extends InheritedWidget {
  const TextsScope({super.key, required this.texts, required super.child});

  final Texts texts;

  @override
  bool updateShouldNotify(TextsScope oldWidget) => texts != oldWidget.texts;
}
