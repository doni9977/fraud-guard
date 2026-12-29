import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

import '../api/client.dart';
import '../api/models.dart';
import '../config.dart';
import '../i18n.dart';
import 'result_screen.dart';

const exampleMessages = {
  Classification.safe: 'Hi! The meeting is moved to 3 pm tomorrow in room 204. See you there.',
  Classification.suspicious:
      'Your parcel is waiting. Please reply within 24 hours to confirm your address.',
  Classification.fraudulent: 'Your account will be blocked today. Confirm your verification code at http://suspicious-link.example',
};

class AnalyzeScreen extends StatefulWidget {
  const AnalyzeScreen({super.key, required this.api, required this.onLanguageSelected});

  final ApiClient api;
  final ValueChanged<String> onLanguageSelected;

  @override
  State<AnalyzeScreen> createState() => _AnalyzeScreenState();
}

class _AnalyzeScreenState extends State<AnalyzeScreen> {
  final _message = TextEditingController();

  /// Language of the message; null lets the backend detect it.
  String? _language;
  bool _consent = false;
  bool _busy = false;

  /// Key of the text about a mistake in the form.
  String? _messageError;
  bool _consentError = false;
  ApiException? _failure;

  @override
  void dispose() {
    _message.dispose();
    super.dispose();
  }

  void _setMessage(String text) {
    _message.text = text;
    _clearErrors();
  }

  void _clearErrors() => setState(() {
    _messageError = null;
    _failure = null;
  });

  Future<void> _submit() async {
    final message = _message.text.trim();
    // Characters are counted as in the backend: an emoji is one character.
    final messageError = message.isEmpty
        ? 'errors.empty'
        : message.runes.length > maxMessageLength
        ? 'errors.too_long'
        : null;
    setState(() {
      _messageError = messageError;
      _consentError = !_consent;
      _failure = null;
    });
    if (messageError != null || !_consent) return;

    FocusScope.of(context).unfocus();
    setState(() => _busy = true);
    try {
      final analysis = await widget.api.analyze(message, language: _language);
      if (!mounted) return;
      setState(() => _busy = false);
      final another = await Navigator.of(context)
          .push<bool>(MaterialPageRoute(builder: (_) => ResultScreen(analysis: analysis)));
      if (another == true && mounted) _setMessage('');
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _failure = e;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = Texts.of(context);
    final theme = Theme.of(context);
    final messageError = _messageError;
    final failure = _failure;
    return Scaffold(
      appBar: AppBar(
        title: Text(t('app.name')),
        actions: [
          PopupMenuButton<String>(
            icon: const Icon(Icons.language),
            tooltip: t('language.label'),
            initialValue: t.language,
            onSelected: widget.onLanguageSelected,
            itemBuilder: (_) => [
              for (final MapEntry(key: code, value: name) in languageNames.entries)
                PopupMenuItem(value: code, child: Text(name)),
            ],
          ),
        ],
      ),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 8, 20, 24),
          children: [
            Text(t('analyze.title'), style: theme.textTheme.headlineSmall),
            const SizedBox(height: 4),
            Text(t('analyze.subtitle')),
            const SizedBox(height: 20),
            TextField(
              controller: _message,
              enabled: !_busy,
              minLines: 5,
              maxLines: 10,
              maxLength: maxMessageLength,
              maxLengthEnforcement: MaxLengthEnforcement.none,
              keyboardType: TextInputType.multiline,
              onChanged: (_) {
                if (_messageError != null || _failure != null) _clearErrors();
              },
              decoration: InputDecoration(
                labelText: t('analyze.content'),
                hintText: t('analyze.placeholder'),
                alignLabelWithHint: true,
                errorText: messageError == null ? null : t(messageError),
              ),
            ),
            const SizedBox(height: 8),
            Text(t('analyze.examples'), style: theme.textTheme.labelLarge),
            Wrap(
              spacing: 8,
              children: [
                for (final MapEntry(key: kind, value: text) in exampleMessages.entries)
                  ActionChip(
                    label: Text(t('classification.${kind.name}')),
                    onPressed: _busy ? null : () => _setMessage(text),
                  ),
              ],
            ),
            const SizedBox(height: 16),
            DropdownButtonFormField<String>(
              initialValue: _language ?? 'auto',
              isExpanded: true,
              decoration: InputDecoration(labelText: t('analyze.language')),
              items: [
                for (final code in ['auto', ...languageNames.keys])
                  DropdownMenuItem(value: code, child: Text(t('analyze.lang.$code'))),
              ],
              onChanged: _busy
                  ? null
                  : (code) => setState(() => _language = code == 'auto' ? null : code),
            ),
            CheckboxListTile(
              value: _consent,
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              title: Text(t('analyze.consent')),
              subtitle: _consentError
                  ? Text(t('errors.consent'), style: TextStyle(color: theme.colorScheme.error))
                  : null,
              onChanged: _busy
                  ? null
                  : (value) => setState(() {
                      _consent = value ?? false;
                      if (_consent) _consentError = false;
                    }),
            ),
            if (failure != null)
              Semantics(
                liveRegion: true,
                child: Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text(t.error(failure), style: TextStyle(color: theme.colorScheme.error)),
                ),
              ),
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: _busy ? null : _submit,
              icon: _busy
                  ? const SizedBox.square(
                      dimension: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    )
                  : const Icon(Icons.manage_search),
              label: Text(t(_busy ? 'analyze.progress.title' : 'analyze.button')),
            ),
            const SizedBox(height: 20),
            Text(t('analyze.privacyTitle'), style: theme.textTheme.labelLarge),
            Text(t('analyze.privacyText'), style: theme.textTheme.bodySmall),
          ],
        ),
      ),
    );
  }
}
