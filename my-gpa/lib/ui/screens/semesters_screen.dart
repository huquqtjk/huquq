import 'package:flutter/material.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../domain/models.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import '../widgets/subject_map.dart';
import 'semester_screen.dart';

/// Eight semesters, grouped by year of study.
class SemestersScreen extends StatelessWidget {
  const SemestersScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final study = context.study;
    return Scaffold(
      appBar: AppBar(title: Text(context.t('tab.semesters'))),
      body: PageList(
        children: [
          Text(study.record.title, style: Theme.of(context).textTheme.bodySmall),
          for (var course = 1; course <= kSemesterCount ~/ 2; course++) ...[
            Padding(
              padding: const EdgeInsets.only(top: 18, bottom: 8),
              child: Text(
                context.t('home.course', [course]),
                style: Theme.of(context).textTheme.titleLarge,
              ),
            ),
            PanelGroup(
              children: [
                for (final n in [course * 2 - 1, course * 2]) _SemesterRow(number: n),
              ],
            ),
          ],
        ],
      ),
    );
  }
}

class _SemesterRow extends StatelessWidget {
  const _SemesterRow({required this.number});

  final int number;

  @override
  Widget build(BuildContext context) {
    final study = context.study;
    final summary = study.semester(number);
    final text = Theme.of(context).textTheme;
    final isCurrent = number == study.currentSemester;
    return InkWell(
      onTap: () => pushPage(context, SemesterScreen(number: number)),
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 14, 12, 14),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Wrap(
                    spacing: 8,
                    crossAxisAlignment: WrapCrossAlignment.center,
                    children: [
                      Text(context.t('semester.n', [number]), style: text.titleMedium),
                      if (isCurrent)
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                          decoration: BoxDecoration(
                            color: context.colors.tealSoft,
                            borderRadius: BorderRadius.circular(6),
                          ),
                          child: Text(
                            context.t('semester.current'),
                            style: text.labelSmall!.copyWith(color: context.colors.text),
                          ),
                        ),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Row(
                    children: [
                      for (final r in study.semesterResults(number))
                        Padding(
                          padding: const EdgeInsets.only(right: 5),
                          child: StatusCell(r.status, size: 13, margin: EdgeInsets.zero),
                        ),
                    ],
                  ),
                ],
              ),
            ),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Text(
                  formatGpa(summary.gpa),
                  style: const TextStyle(
                    fontFamily: kDisplayFont,
                    fontWeight: FontWeight.w700,
                    fontSize: 21,
                    height: 1.15,
                  ),
                ),
                Text('GPA', style: text.bodySmall),
              ],
            ),
            const SizedBox(width: 6),
            Icon(Icons.chevron_right, color: context.colors.textMuted),
          ],
        ),
      ),
    );
  }
}
