import 'package:flutter/material.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../domain/gpa_engine.dart';
import '../../domain/models.dart';
import '../../state/scopes.dart';
import '../../state/study_controller.dart';
import '../widgets/charts.dart';
import '../widgets/common.dart';
import 'subject_screen.dart';

class StatsScreen extends StatelessWidget {
  const StatsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final study = context.study;
    final done = study.results.where((r) => r.isComplete).toList()
      ..sort((a, b) => b.total!.compareTo(a.total!));
    final forecast = study.forecast;
    return Scaffold(
      appBar: AppBar(title: Text(context.t('tab.stats'))),
      body: done.isEmpty
          ? PageList(
              children: [
                EmptyNote(icon: Icons.insights, text: context.t('stats.empty')),
              ],
            )
          : PageList(
              children: [
                Panel(
                  child: SemesterChart(
                    name: 'GPA',
                    values: [
                      for (var n = 1; n <= kSemesterCount; n++) study.semester(n).gpa,
                    ],
                    predicted: forecast?.predictedSemesters ?? const {},
                    goal: study.record.goalGpa,
                    max: study.scheme.maxGpa,
                    format: formatGpa,
                    height: 210,
                  ),
                ),
                if (forecast != null) ...[
                  const SizedBox(height: 10),
                  _ForecastPanel(forecast: forecast, max: study.scheme.maxGpa),
                ],
                SectionHeader(context.t('stats.averages'), note: context.t('stats.averagesNote')),
                Panel(
                  child: SemesterChart(
                    name: context.t('home.average'),
                    form: ChartForm.columns,
                    values: [
                      for (var n = 1; n <= kSemesterCount; n++) study.semester(n).averageScore,
                    ],
                    max: 100,
                    format: (v) => formatScore((v * 10).round() / 10),
                  ),
                ),
                SectionHeader(context.t('stats.compare')),
                _Comparison(study: study),
                SectionHeader(context.t('stats.letters'), note: context.t('stats.lettersNote')),
                Panel(
                  child: CountBars(
                    rows: [
                      for (final band in study.scheme.bands)
                        (band.letter, done.where((r) => r.letter == band.letter).length),
                    ],
                  ),
                ),
                SectionHeader(context.t('stats.best')),
                _Ranking(results: done.take(5).toList()),
                if (done.length > 5) ...[
                  SectionHeader(context.t('stats.lowest')),
                  _Ranking(results: done.reversed.take(5).toList()),
                ],
              ],
            ),
    );
  }
}

class _ForecastPanel extends StatelessWidget {
  const _ForecastPanel({required this.forecast, required this.max});

  final Forecast forecast;
  final double max;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    return Panel(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(formatGpa(forecast.finalGpa), style: text.displaySmall),
          const SizedBox(width: 16),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(context.t('forecast.title'), style: text.titleSmall),
                const SizedBox(height: 2),
                Text(
                  context.t(
                    forecast.usesTrend ? 'forecast.trend' : 'forecast.average',
                    [forecast.semestersUsed],
                  ),
                  style: text.bodySmall,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Two semesters side by side.
class _Comparison extends StatefulWidget {
  const _Comparison({required this.study});

  final StudyController study;

  @override
  State<_Comparison> createState() => _ComparisonState();
}

class _ComparisonState extends State<_Comparison> {
  int? _a;
  int? _b;

  @override
  Widget build(BuildContext context) {
    final study = widget.study;
    final filled = [
      for (var n = 1; n <= kSemesterCount; n++)
        if (study.semester(n).completed > 0) n,
    ];
    // Until the student chooses: the two latest semesters with results.
    final b = _b ?? (filled.isEmpty ? 2 : filled.last);
    final a = _a ??
        (filled.length > 1 ? filled[filled.length - 2] : (b > 1 ? b - 1 : b + 1));
    final first = study.semester(a), second = study.semester(b);
    final text = Theme.of(context).textTheme;

    Widget picker(int value, ValueChanged<int?> onChanged) => DropdownButtonHideUnderline(
          child: DropdownButton<int>(
            value: value,
            isExpanded: true,
            dropdownColor: context.colors.surface,
            borderRadius: BorderRadius.circular(12),
            style: text.titleSmall,
            items: [
              for (var n = 1; n <= kSemesterCount; n++)
                DropdownMenuItem(
                  value: n,
                  child: Text(context.t('semester.short', [n]), overflow: TextOverflow.ellipsis),
                ),
            ],
            onChanged: onChanged,
          ),
        );

    TableRow row(String label, double? x, double? y, String Function(double?) format,
        {bool higherIsBetter = true}) {
      final known = x != null && y != null;
      final delta = (y ?? 0) - (x ?? 0);
      final flat = !known || delta.abs() < .005;
      final good = !flat && (delta > 0) == higherIsBetter;
      return TableRow(
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 10),
            child: Text(label, style: text.bodySmall),
          ),
          Text(format(x), style: const TextStyle(fontWeight: FontWeight.w600, fontFeatures: kTabular)),
          Text(format(y), style: const TextStyle(fontWeight: FontWeight.w600, fontFeatures: kTabular)),
          Row(
            mainAxisAlignment: MainAxisAlignment.end,
            children: [
              if (!flat)
                Icon(
                  delta > 0 ? Icons.arrow_upward : Icons.arrow_downward,
                  size: 14,
                  color: good ? context.colors.teal : context.colors.red,
                ),
              Flexible(
                child: Text(
                  known ? (flat ? '0' : format(delta.abs())) : '–',
                  style: text.labelMedium!.copyWith(fontFeatures: kTabular),
                ),
              ),
            ],
          ),
        ],
      );
    }

    String oneDecimal(double? v) => formatScore(v == null ? null : (v * 10).round() / 10);

    return Panel(
      padding: const EdgeInsets.fromLTRB(16, 6, 16, 8),
      child: Table(
        columnWidths: const {
          0: FlexColumnWidth(1.35),
          1: FlexColumnWidth(),
          2: FlexColumnWidth(),
          3: FlexColumnWidth(.75),
        },
        defaultVerticalAlignment: TableCellVerticalAlignment.middle,
        border: TableBorder(horizontalInside: BorderSide(color: context.colors.line)),
        children: [
          TableRow(
            children: [
              Text(context.t('stats.semester'), style: text.bodySmall),
              picker(a, (v) => setState(() => _a = v)),
              picker(b, (v) => setState(() => _b = v)),
              Text(
                context.t('stats.change'),
                style: text.bodySmall,
                textAlign: TextAlign.end,
              ),
            ],
          ),
          row('GPA', first.gpa, second.gpa, formatGpa),
          row(context.t('home.average'), first.averageScore, second.averageScore, oneDecimal),
          row(context.t('semester.passed'), first.passed.toDouble(), second.passed.toDouble(),
              formatScore),
          row(context.t('stats.failed'), first.failed.toDouble(), second.failed.toDouble(),
              formatScore,
              higherIsBetter: false),
          row(context.t('stats.creditsEarned'), first.creditsPassed, second.creditsPassed,
              formatScore),
        ],
      ),
    );
  }
}

class _Ranking extends StatelessWidget {
  const _Ranking({required this.results});

  final List<SubjectResult> results;

  @override
  Widget build(BuildContext context) => PanelGroup(
        children: [
          for (final r in results)
            ListTile(
              leading: LetterBadge(r, size: 38),
              title: Text(subjectName(context, r.subject), maxLines: 2),
              subtitle: Text(context.t('semester.n', [r.subject.semester])),
              trailing: Text(
                formatScore(r.total),
                style: const TextStyle(
                  fontFamily: kDisplayFont,
                  fontWeight: FontWeight.w700,
                  fontSize: 17,
                ),
              ),
              onTap: () => pushPage(
                context,
                SubjectScreen(semester: r.subject.semester, position: r.subject.position),
              ),
            ),
        ],
      );
}
