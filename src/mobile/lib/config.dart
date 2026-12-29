import 'package:flutter/foundation.dart';

const _apiUrl = String.fromEnvironment('API_URL');

/// Address of the backend, set with `--dart-define=API_URL=https://...`.
/// Without it a debug build uses the backend on this computer: the Android emulator sees it as 10.0.2.2.
String get apiBaseUrl {
  if (_apiUrl.isNotEmpty) return _apiUrl.replaceFirst(RegExp(r'/+$'), '');
  return defaultTargetPlatform == TargetPlatform.android
      ? 'http://10.0.2.2:8080'
      : 'http://localhost:8080';
}

const maxMessageLength = 10000;
