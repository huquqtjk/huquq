import 'package:flutter/material.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/models.dart';
import '../../state/scopes.dart';
import '../../state/study_controller.dart';
import '../widgets/charts.dart';
import '../widgets/common.dart';
import '../widgets/g_ring.dart';
import '../widgets/subject_map.dart';
import 'backup_screen.dart';
import 'grading_screen.dart';
import 'notifications_screen.dart';
import 'semester_screen.dart';
import 'subject_screen.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key, required this.onOpenTab});

  final ValueChanged<int> onOpenTab;

  @override
  Widget build(BuildContext context) {
    final study = context.study;
    final app = context.app;
    final missing = study.missing;
    final current = study.semesterResults(study.currentSemester);
    final blankRecord = study.overall.empty == kSubjectCount;
    return SafeArea(
      bottom: false,
      child: PageList(
        top: 8,
        children: [
          _Greeting(name: app.account.displayName, missing: missing.length),
          const SizedBox(height: 12),
          _Hero(study: study),
          if (!study.scheme.confirmed) ...[
            const SizedBox(height: 12),
            NoticePanel(
              icon: Icons.rule,
              title: context.t('formula.unconfirmedTitle'),
              text: context.t('formula.unconfirmedText', [
                formatScore(study.scheme.weightRating1),
                formatScore(study.scheme.weightRating2),
                formatScore(study.scheme.weightExam),
              ]),
              action: context.t('formula.check'),
              onAction: () => pushPage(context, const GradingScreen()),
            ),
          ],
          SectionHeader(
            context.t('home.map'),
            note: context.t('home.mapNote', [study.overall.remaining]),
          ),
          Panel(
            padding: const EdgeInsets.fromLTRB(10, 10, 10, 14),
            child: SubjectMap(
              study: study,
              onSemester: (n) => pushPage(context, SemesterScreen(number: n)),
            ),
          ),
          SectionHeader(
            context.t('home.gpaChart'),
            action: context.t('home.allStats'),
            onAction: () => onOpenTab(2),
          ),
          Panel(
            child: SemesterChart(
              name: 'GPA',
              values: [
                for (var n = 1; n <= kSemesterCount; n++) study.semester(n).gpa,
              ],
              max: study.scheme.maxGpa,
              goal: study.record.goalGpa,
              format: formatGpa,
            ),
          ),
          SectionHeader(
            context.t('home.nextSteps', [study.currentSemester]),
            action: context.t('common.all'),
            onAction: () => pushPage(context, SemesterScreen(number: study.currentSemester)),
          ),
          if (blankRecord)
            EmptyNote(
              icon: Icons.edit_note,
              text: context.t('home.emptyText'),
              action: context.t('backup.restore'),
              onAction: () => pushPage(context, const BackupScreen()),
            ),
          if (blankRecord) const SizedBox(height: 10),
          if (current.every((r) => r.isComplete))
            EmptyNote(
              icon: Icons.task_alt,
              text: context.t('home.semesterDone', [formatGpa(study.semester(study.currentSemester).gpa)]),
            )
          else
            PanelGroup(
              children: [
                for (final r in current.where((r) => !r.isComplete).take(4))
                  ListTile(
                    title: Text(subjectName(context, r.subject)),
                    subtitle: Text(missingText(context, study, r.subject)),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => pushPage(
                      context,
                      SubjectScreen(semester: r.subject.semester, position: r.subject.position),
                    ),
                  ),
              ],
            ),
        ],
      ),
    );
  }
}

/// Lists the scores that are still missing: "Not entered: rating 2, exam".
String missingText(BuildContext context, StudyController study, Subject s) {
  final scheme = study.scheme;
  return context.t('missing.scores', [
    [
      if (s.rating1 == null && scheme.weightRating1 > 0) context.t('score.r1').toLowerCase(),
      if (s.rating2 == null && scheme.weightRating2 > 0) context.t('score.r2').toLowerCase(),
      if (s.exam == null && scheme.weightExam > 0) context.t('score.exam').toLowerCase(),
    ].join(', '),
  ]);
}

class _Greeting extends StatelessWidget {
  const _Greeting({required this.name, required this.missing});

  final String name;
  final int missing;

  @override
  Widget build(BuildContext context) => Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(context.t('home.hello'), style: Theme.of(context).textTheme.bodySmall),
                Text(
                  name,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: Theme.of(context).textTheme.headlineMedium,
                ),
              ],
            ),
          ),
          IconButton(
            tooltip: context.t('notify.title'),
            onPressed: () => pushPage(context, const NotificationsScreen()),
            icon: Badge(
              isLabelVisible: missing > 0,
              label: Text('$missing'),
              backgroundColor: context.colors.gold,
              textColor: AppColors.light.text,
              child: const Icon(Icons.notifications_outlined),
            ),
          ),
        ],
      );
}

/// Navy field with the G gauge: the first thing a student looks for.
class _Hero extends StatelessWidget {
  const _Hero({required this.study});

  final StudyController study;

  @override
  Widget build(BuildContext context) {
    final overall = study.overall;
    final n = study.currentSemester;
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: Navy.field,
        borderRadius: BorderRadius.circular(24),
      ),
      child: Column(
        children: [
          Row(
            children: [
              GRing(gpa: overall.gpa, max: study.scheme.maxGpa, goal: study.record.goalGpa),
              const SizedBox(width: 20),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    StatValue(
                      onNavy: true,
                      value: formatScore(
                        overall.averageScore == null
                            ? null
                            : (overall.averageScore! * 10).round() / 10,
                      ),
                      label: context.t('home.average'),
                    ),
                    const SizedBox(height: 14),
                    StatValue(
                      onNavy: true,
                      value: '${overall.passed}/$kSubjectCount',
                      label: context.t('home.passed'),
                    ),
                    const SizedBox(height: 14),
                    StatValue(
                      onNavy: true,
                      value: context.t('home.course', [courseOfSemester(n)]),
                      label: context.t('semester.n', [n]),
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),
          Row(
            children: [
              Expanded(
                child: Text(
                  context.t('home.progress'),
                  style: Theme.of(context).textTheme.bodySmall!.copyWith(color: Navy.textMuted),
                ),
              ),
              Text(
                formatPercent(overall.progress),
                style: Theme.of(context).textTheme.titleSmall!.copyWith(color: Navy.text),
              ),
            ],
          ),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: overall.progress,
              minHeight: 8,
              backgroundColor: Navy.line,
              color: Navy.teal,
              semanticsLabel: context.t('home.progress'),
            ),
          ),
        ],
      ),
    );
  }
}
