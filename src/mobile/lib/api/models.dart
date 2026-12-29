enum Classification {
  safe,
  suspicious,
  fraudulent;

  /// An unknown value is an error: showing it as safe would hide a risk.
  static Classification parse(Object? value) => values.byName(value as String);
}

enum Severity {
  low,
  medium,
  high;

  static Severity parse(Object? value) => values.byName(value as String);
}

class Indicator {
  const Indicator({
    required this.type,
    required this.title,
    required this.evidence,
    required this.severity,
  });

  factory Indicator.fromJson(Map<String, dynamic> json) => Indicator(
    type: json['type'] as String,
    title: json['title'] as String,
    evidence: json['evidence'] as String,
    severity: Severity.parse(json['severity']),
  );

  final String type;
  final String title;
  final String evidence;
  final Severity severity;
}

/// A word or word pair that pushed the model towards fraud.
class TopTerm {
  const TopTerm(this.term, this.weight);

  factory TopTerm.fromJson(Map<String, dynamic> json) =>
      TopTerm(json['term'] as String, (json['weight'] as num).toDouble());

  final String term;
  final double weight;
}

class Analysis {
  const Analysis({
    required this.id,
    required this.classification,
    required this.confidence,
    required this.riskLevel,
    required this.indicators,
    required this.topTerms,
    required this.languageSupported,
    required this.modelVersion,
    required this.processingTimeMs,
    this.language,
  });

  factory Analysis.fromJson(Map<String, dynamic> json) {
    List<T> list<T>(String key, T Function(Map<String, dynamic>) parse) => [
      for (final item in json[key] as List? ?? const []) parse(item as Map<String, dynamic>),
    ];
    return Analysis(
      id: json['id'] as String,
      classification: Classification.parse(json['classification']),
      confidence: (json['confidence'] as num).toDouble(),
      riskLevel: Severity.parse(json['risk_level']),
      indicators: list('indicators', Indicator.fromJson),
      topTerms: list('top_terms', TopTerm.fromJson),
      language: json['language'] as String?,
      languageSupported: json['language_supported'] as bool? ?? true,
      modelVersion: json['model_version'] as String,
      processingTimeMs: (json['processing_time_ms'] as num).toInt(),
    );
  }

  final String id;
  final Classification classification;
  final double confidence;
  final Severity riskLevel;
  final List<Indicator> indicators;
  final List<TopTerm> topTerms;
  final String? language;

  /// False when the model does not know the language and only the indicator rules were used.
  final bool languageSupported;
  final String modelVersion;
  final int processingTimeMs;

  /// Risk of fraud in percent. The API returns the confidence in the class, so "safe" with 95 % confidence is a
  /// risk of 5 %. The web application shows the same number.
  int get riskPercent {
    final risk = classification == Classification.safe ? 1 - confidence : confidence;
    return (risk * 100).round().clamp(0, 100);
  }
}
