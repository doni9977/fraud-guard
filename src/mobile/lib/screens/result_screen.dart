import 'package:material_ui/material_ui.dart';

import '../api/models.dart';
import '../i18n.dart';
import '../theme.dart';
import '../widgets/indicator_tile.dart';
import '../widgets/risk_bar.dart';

/// Shows one analysis. Closes with true when the user wants to check another message.
class ResultScreen extends StatelessWidget {
  const ResultScreen({super.key, required this.analysis});

  final Analysis analysis;

  @override
  Widget build(BuildContext context) {
    final t = Texts.of(context);
    final isSafe = analysis.classification == Classification.safe;
    return Scaffold(
      appBar: AppBar(title: Text(t('result.title'))),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          children: [
            _Verdict(analysis),
            if (!isSafe)
              _Notice(
                icon: Icons.warning_amber_rounded,
                title: t('result.warning.${analysis.classification.name}.title'),
                text: t('result.warning.${analysis.classification.name}.text'),
                colors: riskColors(analysis.classification, Theme.of(context).brightness),
              ),
            if (!analysis.languageSupported)
              _Notice(
                icon: Icons.info_outline,
                title: t('result.unsupported.title'),
                text: t('result.unsupported.text'),
                colors: (
                  background: Theme.of(context).colorScheme.secondaryContainer,
                  foreground: Theme.of(context).colorScheme.onSecondaryContainer,
                ),
              ),
            _Explanation(analysis),
            _Summary(analysis),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: () => Navigator.of(context).pop(true),
              child: Text(t('result.actions.another')),
            ),
            const SizedBox(height: 16),
            Text(t('result.disclaimer'), style: Theme.of(context).textTheme.bodySmall),
          ],
        ),
      ),
    );
  }
}

class _Verdict extends StatelessWidget {
  const _Verdict(this.analysis);

  final Analysis analysis;

  @override
  Widget build(BuildContext context) {
    final t = Texts.of(context);
    final theme = Theme.of(context);
    final name = analysis.classification.name;
    final colors = riskColors(analysis.classification, theme.brightness);
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Chip(
              avatar: Icon(
                analysis.classification == Classification.safe
                    ? Icons.verified_user_outlined
                    : Icons.warning_amber_rounded,
                color: colors.foreground,
              ),
              label: Text(t('classification.$name')),
              labelStyle: TextStyle(color: colors.foreground, fontWeight: FontWeight.w600),
              backgroundColor: colors.background,
              side: BorderSide.none,
            ),
            const SizedBox(height: 8),
            Text(t('result.headline.$name'), style: theme.textTheme.titleLarge),
            const SizedBox(height: 16),
            Text(
              '${analysis.riskPercent}%',
              style: theme.textTheme.displayMedium?.copyWith(fontWeight: FontWeight.w700),
            ),
            Text('${t('result.fraudRisk')} · ${t('result.risk.${analysis.riskLevel.name}')}'),
            const SizedBox(height: 16),
            RiskBar(percent: analysis.riskPercent),
          ],
        ),
      ),
    );
  }
}

class _Notice extends StatelessWidget {
  const _Notice({
    required this.icon,
    required this.title,
    required this.text,
    required this.colors,
  });

  final IconData icon;
  final String title;
  final String text;
  final ({Color background, Color foreground}) colors;

  @override
  Widget build(BuildContext context) {
    final style = TextStyle(color: colors.foreground);
    return Container(
      margin: const EdgeInsets.only(top: 16),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: colors.background, borderRadius: BorderRadius.circular(16)),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, color: colors.foreground),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: style.copyWith(fontWeight: FontWeight.w600)),
                const SizedBox(height: 4),
                Text(text, style: style),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _Explanation extends StatelessWidget {
  const _Explanation(this.analysis);

  final Analysis analysis;

  @override
  Widget build(BuildContext context) {
    final t = Texts.of(context);
    final titles = Theme.of(context).textTheme;
    final isSafe = analysis.classification == Classification.safe;
    final count = analysis.indicators.length;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 24),
        Text(
          t(isSafe ? 'result.explanation.titleSafe' : 'result.explanation.title'),
          style: titles.titleLarge,
        ),
        const SizedBox(height: 4),
        Text(
          count == 0 ? t('result.explanation.none') : t.plural('result.explanation.count', count),
        ),
        for (final indicator in analysis.indicators) IndicatorTile(indicator),
        if (!isSafe && analysis.topTerms.isNotEmpty) ...[
          const SizedBox(height: 24),
          Text(t('result.terms.title'), style: titles.titleMedium),
          const SizedBox(height: 4),
          Text(t('result.terms.text')),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final term in analysis.topTerms)
                Chip(label: Text('${term.term}  +${term.weight.toStringAsFixed(2)}')),
            ],
          ),
        ],
      ],
    );
  }
}

class _Summary extends StatelessWidget {
  const _Summary(this.analysis);

  final Analysis analysis;

  @override
  Widget build(BuildContext context) {
    final t = Texts.of(context);
    final seconds = (analysis.processingTimeMs / 1000).toStringAsFixed(2);
    final rows = [
      (t('result.summary.language'), t('analyze.lang.${analysis.language ?? 'auto'}')),
      (t('result.summary.time'), t('result.summary.timeValue', {'value': seconds})),
      (
        t('result.summary.model'),
        analysis.languageSupported ? analysis.modelVersion : t('result.summary.rulesOnly'),
      ),
    ];
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const SizedBox(height: 24),
        Text(t('result.summary.title'), style: Theme.of(context).textTheme.titleMedium),
        for (final (label, value) in rows)
          Padding(
            padding: const EdgeInsets.only(top: 8),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(child: Text(label)),
                const SizedBox(width: 16),
                Expanded(child: Text(value, textAlign: TextAlign.end)),
              ],
            ),
          ),
      ],
    );
  }
}
