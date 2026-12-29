import 'package:material_ui/material_ui.dart';

import '../i18n.dart';

/// The risk scale from green to red with a marker.
class RiskBar extends StatelessWidget {
  const RiskBar({super.key, required this.percent});

  final int percent;

  @override
  Widget build(BuildContext context) {
    final t = Texts.of(context);
    final colors = Theme.of(context).colorScheme;
    return Semantics(
      label: t('result.scale.label'),
      value: '$percent%',
      excludeSemantics: true,
      child: Column(
        children: [
          SizedBox(
            height: 20,
            child: Stack(
              alignment: Alignment.center,
              children: [
                Container(
                  height: 8,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(4),
                    gradient: const LinearGradient(
                      colors: [Color(0xFF22C55E), Color(0xFFEAB308), Color(0xFFDC2626)],
                    ),
                  ),
                ),
                Align(
                  alignment: Alignment(percent / 50 - 1, 0),
                  child: Container(
                    width: 20,
                    height: 20,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      color: colors.surface,
                      border: Border.all(color: colors.onSurface, width: 4),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 8),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              for (final name in ['low', 'elevated', 'high'])
                Flexible(
                  child: Text(
                    t('result.scale.$name'),
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
