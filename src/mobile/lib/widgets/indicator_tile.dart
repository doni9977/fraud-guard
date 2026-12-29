import 'package:material_ui/material_ui.dart';

import '../api/models.dart';
import '../i18n.dart';

const _icons = {
  'urgency': Icons.timer_outlined,
  'suspicious_url': Icons.link,
  'sensitive_info': Icons.lock_outline,
  'impersonation': Icons.person_outline,
  'reward_or_prize': Icons.card_giftcard,
  'payment_request': Icons.payments_outlined,
  'contact_number': Icons.phone_outlined,
};

/// One sign of fraud with the words of the message that show it.
class IndicatorTile extends StatelessWidget {
  const IndicatorTile(this.indicator, {super.key});

  final Indicator indicator;

  @override
  Widget build(BuildContext context) {
    final t = Texts.of(context);
    final theme = Theme.of(context);
    final description = t.find('indicator.${indicator.type}.description');
    return Card(
      margin: const EdgeInsets.only(top: 12),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(_icons[indicator.type] ?? Icons.info_outline, color: theme.colorScheme.primary),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  // A type added to the backend later has no translation yet.
                  Text(
                    t.find('indicator.${indicator.type}.title') ?? indicator.title,
                    style: theme.textTheme.titleMedium,
                  ),
                  Text(
                    t('result.signal.${indicator.severity.name}'),
                    style: theme.textTheme.labelMedium,
                  ),
                  if (description != null) ...[const SizedBox(height: 4), Text(description)],
                  const SizedBox(height: 8),
                  Text(
                    '“${indicator.evidence}”',
                    style: const TextStyle(fontStyle: FontStyle.italic),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
