import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';

import 'strings.dart';

/// Texts of the app in Tajik (default) and Russian.
class L10n {
  const L10n(this.locale);

  static const Locale tajik = Locale('tg');
  static const Locale russian = Locale('ru');
  static const List<Locale> supported = [tajik, russian];
  static const LocalizationsDelegate<L10n> delegate = _L10nDelegate();

  final Locale locale;

  bool get isRussian => locale.languageCode == 'ru';

  /// Text for [key]; `{0}`, `{1}` ... are replaced with [args].
  String call(String key, [List<Object?> args = const []]) {
    final row = strings[key];
    assert(row != null, 'Missing text: $key');
    var text = row == null ? key : row[isRussian ? 1 : 0];
    for (var i = 0; i < args.length; i++) {
      text = text.replaceAll('{$i}', '${args[i]}');
    }
    return text;
  }

  static L10n of(BuildContext context) => Localizations.of<L10n>(context, L10n)!;
}

class _L10nDelegate extends LocalizationsDelegate<L10n> {
  const _L10nDelegate();

  @override
  bool isSupported(Locale locale) =>
      L10n.supported.any((l) => l.languageCode == locale.languageCode);

  @override
  Future<L10n> load(Locale locale) => SynchronousFuture(L10n(locale));

  @override
  bool shouldReload(_L10nDelegate old) => false;
}

extension L10nContext on BuildContext {
  L10n get l10n => L10n.of(this);

  String t(String key, [List<Object?> args = const []]) => L10n.of(this)(key, args);
}
