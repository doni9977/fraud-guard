import 'dart:math';

import 'package:flutter/services.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

const _sessionKey = 'session_id';
const _languageKey = 'language';
final _uuid = RegExp(r'^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$');

/// Values kept on the phone. The session identifier opens the history, so it is in the encrypted storage.
class AppStorage {
  const AppStorage([this._storage = const FlutterSecureStorage()]);

  final FlutterSecureStorage _storage;

  Future<String> sessionId() async {
    final saved = await _read(_sessionKey);
    if (saved != null && _uuid.hasMatch(saved)) return saved;
    final id = newSessionId();
    await _write(_sessionKey, id);
    return id;
  }

  Future<String?> language() => _read(_languageKey);

  Future<void> saveLanguage(String code) => _write(_languageKey, code);

  // The system key store may fail, for example after a restore from a backup. The app then works without saved values.
  Future<String?> _read(String key) async {
    try {
      return await _storage.read(key: key);
    } on PlatformException {
      return null;
    }
  }

  Future<void> _write(String key, String value) async {
    try {
      await _storage.write(key: key, value: value);
    } on PlatformException {
      return;
    }
  }
}

/// A random UUID, version 4.
String newSessionId() {
  final random = Random.secure();
  final bytes = List.generate(16, (_) => random.nextInt(256));
  bytes[6] = bytes[6] & 0x0f | 0x40;
  bytes[8] = bytes[8] & 0x3f | 0x80;
  final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
  return [
    hex.substring(0, 8),
    hex.substring(8, 12),
    hex.substring(12, 16),
    hex.substring(16, 20),
    hex.substring(20),
  ].join('-');
}
