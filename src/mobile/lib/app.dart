import 'package:material_ui/material_ui.dart';

import 'api/client.dart';
import 'i18n.dart';
import 'screens/analyze_screen.dart';
import 'theme.dart';

class FraudGuardApp extends StatefulWidget {
  const FraudGuardApp({
    super.key,
    required this.api,
    required this.initialTexts,
    required this.onLanguageChanged,
  });

  final ApiClient api;
  final Texts initialTexts;
  final ValueChanged<String> onLanguageChanged;

  @override
  State<FraudGuardApp> createState() => _FraudGuardAppState();
}

class _FraudGuardAppState extends State<FraudGuardApp> {
  late Texts _texts = widget.initialTexts;

  Future<void> _setLanguage(String code) async {
    final texts = await Texts.load(code);
    if (!mounted) return;
    setState(() => _texts = texts);
    widget.onLanguageChanged(code);
  }

  @override
  Widget build(BuildContext context) {
    return TextsScope(
      texts: _texts,
      child: MaterialApp(
        title: 'FraudGuard',
        debugShowCheckedModeBanner: false,
        theme: appTheme(Brightness.light),
        darkTheme: appTheme(Brightness.dark),
        locale: Locale(_texts.language),
        supportedLocales: [for (final code in languageNames.keys) Locale(code)],
        localizationsDelegates: GlobalMaterialLocalizations.delegates,
        home: AnalyzeScreen(api: widget.api, onLanguageSelected: _setLanguage),
      ),
    );
  }
}
