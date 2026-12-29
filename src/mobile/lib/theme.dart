import 'package:material_ui/material_ui.dart';

import 'api/models.dart';

const _blue = Color(0xFF1D4ED8);

ThemeData appTheme(Brightness brightness) {
  final colors = ColorScheme.fromSeed(seedColor: _blue, brightness: brightness);
  return ThemeData(
    colorScheme: colors,
    cardTheme: CardThemeData(
      elevation: 0,
      margin: EdgeInsets.zero,
      color: colors.surfaceContainerLow,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: colors.outlineVariant),
      ),
    ),
    inputDecorationTheme: InputDecorationTheme(
      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(52)),
    ),
  );
}

/// Colours of a risk class: a pale background and a readable text on it.
({Color background, Color foreground}) riskColors(
  Classification classification,
  Brightness brightness,
) {
  final dark = brightness == Brightness.dark;
  return switch (classification) {
    Classification.safe =>
      dark
          ? (background: const Color(0xFF14361F), foreground: const Color(0xFF86EFAC))
          : (background: const Color(0xFFDCFCE7), foreground: const Color(0xFF166534)),
    Classification.suspicious =>
      dark
          ? (background: const Color(0xFF422B06), foreground: const Color(0xFFFCD34D))
          : (background: const Color(0xFFFEF3C7), foreground: const Color(0xFF78350F)),
    Classification.fraudulent =>
      dark
          ? (background: const Color(0xFF4C1515), foreground: const Color(0xFFFCA5A5))
          : (background: const Color(0xFFFEE2E2), foreground: const Color(0xFF991B1B)),
  };
}
