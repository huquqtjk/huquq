import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/gpa_engine.dart';
import '../../domain/models.dart';
import '../../state/study_controller.dart';
import 'common.dart';

/// All 64 subjects at a glance: a column per semester, a cell per subject.
/// Status is shown by shape as well as by color.
class SubjectMap extends StatelessWidget {
  const SubjectMap({super.key, required this.study, required this.onSemester});

  final StudyController study;
  final ValueChanged<int> onSemester;

  @override
  Widget build(BuildContext context) {
    final c = context.colors;
    final text = Theme.of(context).textTheme;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            for (var n = 1; n <= kSemesterCount; n++)
              Expanded(
                child: Semantics(
                  button: true,
                  label: context.t('semester.n', [n]),
                  value: context.t('semester.passedOf', [
                    study.semester(n).passed,
                    kSubjectsPerSemester,
                  ]),
                  excludeSemantics: true,
                  child: InkWell(
                    borderRadius: BorderRadius.circular(10),
                    onTap: () => onSemester(n),
                    child: Container(
                      padding: const EdgeInsets.symmetric(vertical: 6),
                      decoration: BoxDecoration(
                        color: n == study.currentSemester ? c.surfaceAlt : null,
                        borderRadius: BorderRadius.circular(10),
                      ),
                      child: Column(
                        children: [
                          for (final r in study.semesterResults(n)) StatusCell(r.status),
                          const SizedBox(height: 4),
                          Text(
                            '$n',
                            style: text.labelMedium!.copyWith(
                              color: n == study.currentSemester ? c.text : c.textMuted,
                              fontWeight:
                                  n == study.currentSemester ? FontWeight.w600 : FontWeight.w400,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 14,
          runSpacing: 6,
          children: [
            for (final (status, count) in [
              (SubjectStatus.passed, study.overall.passed),
              (SubjectStatus.failed, study.overall.failed),
              (SubjectStatus.inProgress, study.overall.inProgress),
              (SubjectStatus.empty, study.overall.empty),
            ])
              if (count > 0 || status == SubjectStatus.passed)
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    StatusCell(status, size: 11, margin: EdgeInsets.zero),
                    const SizedBox(width: 6),
                    Flexible(
                      child: Text('${statusText(context, status)}: $count', style: text.bodySmall),
                    ),
                  ],
                ),
          ],
        ),
      ],
    );
  }
}

class StatusCell extends StatelessWidget {
  const StatusCell(
    this.status, {
    super.key,
    this.size = 15,
    this.margin = const EdgeInsets.symmetric(vertical: 2),
  });

  final SubjectStatus status;
  final double size;
  final EdgeInsets margin;

  @override
  Widget build(BuildContext context) => Padding(
        padding: margin,
        child: CustomPaint(
          size: Size.square(size),
          painter: _CellPainter(status, context.colors),
        ),
      );
}

class _CellPainter extends CustomPainter {
  const _CellPainter(this.status, this.colors);

  final SubjectStatus status;
  final AppColors colors;

  @override
  void paint(Canvas canvas, Size size) {
    final box = RRect.fromRectAndRadius(Offset.zero & size, Radius.circular(size.width * .27));
    final outline = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.5;
    switch (status) {
      case SubjectStatus.passed:
        canvas.drawRRect(box, Paint()..color = colors.teal);
      case SubjectStatus.failed:
        canvas.drawRRect(box, Paint()..color = colors.red);
        final mark = Paint()
          ..color = colors.surface
          ..strokeWidth = 1.6
          ..strokeCap = StrokeCap.round;
        final a = size.width * .32, b = size.width * .68;
        canvas
          ..drawLine(Offset(a, a), Offset(b, b), mark)
          ..drawLine(Offset(b, a), Offset(a, b), mark);
      case SubjectStatus.inProgress:
        canvas
          ..save()
          ..clipRRect(box)
          ..drawRect(
            Rect.fromLTRB(0, size.height * .5, size.width, size.height),
            Paint()..color = colors.gold,
          )
          ..restore()
          ..drawRRect(box.deflate(.75), outline..color = colors.gold);
      case SubjectStatus.empty:
        canvas.drawRRect(box.deflate(.75), outline..color = colors.line);
    }
  }

  @override
  bool shouldRepaint(_CellPainter old) => old.status != status || old.colors != colors;
}
