import 'package:flutter/material.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../domain/gpa_engine.dart';
import '../../domain/models.dart';
import '../../reports/report_model.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import 'report_preview_screen.dart';
import 'subject_screen.dart';

/// One semester: its result and its eight subjects.
class SemesterScreen extends StatelessWidget {
  const SemesterScreen({super.key, required this.number});

  final int number;

  @override
  Widget build(BuildContext context) {
    final study = context.study;
    final summary = study.semester(number);
    final results = study.semesterResults(number);
    final isCurrent = number == study.currentSemester;
    return Scaffold(
      appBar: AppBar(
        title: Text(context.t('semester.n', [number])),
        actions: [
          IconButton(
            tooltip: context.t('report.semester', [number]),
            icon: const Icon(Icons.description_outlined),
            onPressed: () => pushPage(
              context,
              ReportPreviewScreen(kind: ReportKind.semester, semester: number),
            ),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: PageList(
        children: [
          _Summary(summary: summary, number: number),
          if (!isCurrent)
            Align(
              alignment: Alignment.centerLeft,
              child: TextButton.icon(
                onPressed: () {
                  context.readStudy.setCurrentSemester(number);
                  showMessage(context, context.t('semester.madeCurrent', [number]));
                },
                icon: const Icon(Icons.flag_outlined, size: 20),
                label: Text(context.t('semester.makeCurrent')),
              ),
            )
          else
            const SizedBox(height: 14),
          for (final r in results)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: _SubjectCard(result: r),
            ),
        ],
      ),
    );
  }
}

class _Summary extends StatelessWidget {
  const _Summary({required this.summary, required this.number});

  final GpaSummary summary;
  final int number;

  @override
  Widget build(BuildContext context) => Container(
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: Navy.field,
          borderRadius: BorderRadius.circular(20),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Expanded(
              flex: 4,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    formatGpa(summary.gpa),
                    key: const ValueKey('semester-gpa'),
                    style: const TextStyle(
                      fontFamily: kDisplayFont,
                      fontWeight: FontWeight.w700,
                      fontSize: 38,
                      height: 1.05,
                      color: Navy.text,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    context.t('semester.gpa'),
                    style: Theme.of(context).textTheme.bodySmall!.copyWith(color: Navy.textMuted),
                  ),
                ],
              ),
            ),
            Expanded(
              flex: 3,
              child: StatValue(
                onNavy: true,
                value: formatScore(
                  summary.averageScore == null ? null : (summary.averageScore! * 10).round() / 10,
                ),
                label: context.t('semester.average'),
              ),
            ),
            Expanded(
              flex: 3,
              child: StatValue(
                onNavy: true,
                value: '${summary.passed}/$kSubjectsPerSemester',
                label: context.t('semester.passed'),
              ),
            ),
          ],
        ),
      );
}

class _SubjectCard extends StatelessWidget {
  const _SubjectCard({required this.result});

  final SubjectResult result;

  @override
  Widget build(BuildContext context) {
    final s = result.subject;
    final text = Theme.of(context).textTheme;
    final c = context.colors;

    Widget score(String label, double? value, {bool strong = false}) => Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                formatScore(value),
                style: TextStyle(
                  fontFamily: strong ? kDisplayFont : kBodyFont,
                  fontWeight: strong ? FontWeight.w700 : FontWeight.w500,
                  fontSize: 16,
                  height: 1.2,
                  fontFeatures: kTabular,
                  color: value == null ? c.textMuted : c.text,
                ),
              ),
              const SizedBox(height: 1),
              Text(label, style: text.labelSmall, maxLines: 1, overflow: TextOverflow.ellipsis),
            ],
          ),
        );

    return Panel(
      padding: const EdgeInsets.all(14),
      onTap: () => pushPage(context, SubjectScreen(semester: s.semester, position: s.position)),
      child: Column(
        children: [
          Row(
            children: [
              LetterBadge(result),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      subjectName(context, s),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: text.titleMedium!.copyWith(
                        color: s.name.trim().isEmpty ? c.textMuted : c.text,
                      ),
                    ),
                    const SizedBox(height: 3),
                    StatusLabel(result.status),
                  ],
                ),
              ),
              const SizedBox(width: 8),
              Text(
                context.t('credits.short', [formatScore(s.credits)]),
                style: text.bodySmall,
              ),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              score(context.t('score.r1Short'), s.rating1),
              score(context.t('score.r2Short'), s.rating2),
              score(context.t('score.exam'), s.exam),
              score(context.t('score.total'), result.total, strong: true),
              score('GPA', result.gpa, strong: true),
            ],
          ),
        ],
      ),
    );
  }
}
