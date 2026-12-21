import 'package:flutter/cupertino.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

/// Flutter has no built-in Tajik texts. These delegates supply them; the few
/// framework strings the app never shows fall back to Russian.
const List<LocalizationsDelegate<Object?>> tajikFrameworkDelegates = [
  _TajikMaterialDelegate(),
  _TajikWidgetsDelegate(),
  _TajikCupertinoDelegate(),
];

const Locale _ru = Locale('ru');

class _TajikMaterialDelegate extends LocalizationsDelegate<MaterialLocalizations> {
  const _TajikMaterialDelegate();

  @override
  bool isSupported(Locale locale) => locale.languageCode == 'tg';

  @override
  Future<MaterialLocalizations> load(Locale locale) async {
    // Loading the Russian texts first also loads the date symbols they need.
    await GlobalMaterialLocalizations.delegate.load(_ru);
    return TajikMaterialLocalizations(
      fullYearFormat: intl.DateFormat.y('ru'),
      compactDateFormat: intl.DateFormat.yMd('ru'),
      shortDateFormat: intl.DateFormat.yMMMd('ru'),
      mediumDateFormat: intl.DateFormat.MMMEd('ru'),
      longDateFormat: intl.DateFormat.yMMMMEEEEd('ru'),
      yearMonthFormat: intl.DateFormat.yMMMM('ru'),
      shortMonthDayFormat: intl.DateFormat.MMMd('ru'),
      decimalFormat: intl.NumberFormat.decimalPattern('ru'),
      twoDigitZeroPaddedFormat: intl.NumberFormat('00', 'ru'),
    );
  }

  @override
  bool shouldReload(_TajikMaterialDelegate old) => false;
}

class TajikMaterialLocalizations extends MaterialLocalizationRu {
  const TajikMaterialLocalizations({
    super.localeName = 'ru',
    required super.fullYearFormat,
    required super.compactDateFormat,
    required super.shortDateFormat,
    required super.mediumDateFormat,
    required super.longDateFormat,
    required super.yearMonthFormat,
    required super.shortMonthDayFormat,
    required super.decimalFormat,
    required super.twoDigitZeroPaddedFormat,
  });

  @override
  String get alertDialogLabel => 'Огоҳӣ';
  @override
  String get backButtonTooltip => 'Бозгашт';
  @override
  String get cancelButtonLabel => 'Бекор кардан';
  @override
  String get closeButtonLabel => 'Пӯшидан';
  @override
  String get closeButtonTooltip => 'Пӯшидан';
  @override
  String get continueButtonLabel => 'Идома';
  @override
  String get copyButtonLabel => 'Нусха';
  @override
  String get cutButtonLabel => 'Буридан';
  @override
  String get deleteButtonTooltip => 'Нест кардан';
  @override
  String get dialogLabel => 'Равзанаи муколама';
  @override
  String get lookUpButtonLabel => 'Ҷустуҷӯи маъно';
  @override
  String get menuDismissLabel => 'Пӯшидани меню';
  @override
  String get modalBarrierDismissLabel => 'Пӯшидан';
  @override
  String get moreButtonTooltip => 'Боз';
  @override
  String get okButtonLabel => 'Хуб';
  @override
  String get pasteButtonLabel => 'Гузоштан';
  @override
  String get popupMenuLabel => 'Меню';
  @override
  String get saveButtonLabel => 'Захира';
  @override
  String get searchFieldLabel => 'Ҷустуҷӯ';
  @override
  String get searchWebButtonLabel => 'Ҷустуҷӯ дар веб';
  @override
  String get selectAllButtonLabel => 'Ҳамаро интихоб кардан';
  @override
  String get shareButtonLabel => 'Фиристодан';
  @override
  String get showMenuTooltip => 'Кушодани меню';
}

class _TajikWidgetsDelegate extends LocalizationsDelegate<WidgetsLocalizations> {
  const _TajikWidgetsDelegate();

  @override
  bool isSupported(Locale locale) => locale.languageCode == 'tg';

  @override
  Future<WidgetsLocalizations> load(Locale locale) =>
      SynchronousFuture<WidgetsLocalizations>(const WidgetsLocalizationRu());

  @override
  bool shouldReload(_TajikWidgetsDelegate old) => false;
}

class _TajikCupertinoDelegate extends LocalizationsDelegate<CupertinoLocalizations> {
  const _TajikCupertinoDelegate();

  @override
  bool isSupported(Locale locale) => locale.languageCode == 'tg';

  @override
  Future<CupertinoLocalizations> load(Locale locale) =>
      GlobalCupertinoLocalizations.delegate.load(_ru);

  @override
  bool shouldReload(_TajikCupertinoDelegate old) => false;
}
