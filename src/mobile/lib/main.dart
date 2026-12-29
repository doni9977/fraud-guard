import 'package:material_ui/material_ui.dart';

import 'api/client.dart';
import 'app.dart';
import 'config.dart';
import 'i18n.dart';
import 'storage.dart';

Future<void> main() async {
  final binding = WidgetsFlutterBinding.ensureInitialized();
  const storage = AppStorage();
  final (sessionId, saved) = await (storage.sessionId(), storage.language()).wait;
  final system = binding.platformDispatcher.locale.languageCode;
  final language = [saved, system].firstWhere(languageNames.containsKey, orElse: () => 'en')!;
  runApp(
    FraudGuardApp(
      api: ApiClient(baseUrl: apiBaseUrl, sessionId: sessionId),
      initialTexts: await Texts.load(language),
      onLanguageChanged: storage.saveLanguage,
    ),
  );
}
