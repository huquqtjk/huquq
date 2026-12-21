import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../domain/gpa_engine.dart';
import '../../domain/models.dart';
import '../../state/scopes.dart';
import '../../state/study_controller.dart';
import '../widgets/common.dart';
import '../widgets/fields.dart';

/// Editing one subject. Results change while the student types, and every
/// change is stored at once.
class SubjectScreen extends StatefulWidget {
  const SubjectScreen({super.key, required this.semester, required this.position});

  final int semester;
  final int position;

  @override
  State<SubjectScreen> createState() => _SubjectScreenState();
}

class _SubjectScreenState extends State<SubjectScreen> {
  late int _position = widget.position;
  final _name = TextEditingController();
  bool _loaded = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (!_loaded) {
      _loaded = true;
      _name.text = context.readStudy.subject(widget.semester, _position).name;
    }
  }

  @override
  void dispose() {
    _name.dispose();
    super.dispose();
  }

  Subject get _subject => context.readStudy.subject(widget.semester, _position);

  void _update(Subject next) => context.readStudy.updateSubject(next);

  void _go(int position) {
    FocusScope.of(context).unfocus();
    setState(() {
      _position = position;
      _name.text = _subject.name;
    });
  }

  void _reset() {
    final study = context.readStudy;
    final before = study.resetSubject(widget.semester, _position);
    _name.clear();
    showMessage(
      context,
      context.t('subject.resetDone'),
      action: context.t('common.undo'),
      onAction: () {
        study.updateSubject(before);
        if (mounted && _position == before.position) _name.text = before.name;
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final study = context.study;
    final result = study.result(widget.semester, _position);
    final s = result.subject;
    final id = '${widget.semester}-$_position';
    final text = Theme.of(context).textTheme;

    Widget score(
      String keyName,
      String label,
      double? value,
      Subject Function(double?) apply, {
      bool last = false,
    }) => Expanded(
      child: NumberField(
        key: ValueKey('$keyName-$id'),
        label: label,
        large: true,
        value: value,
        action: last ? TextInputAction.done : TextInputAction.next,
        onChanged: (v) => _update(apply(v)),
      ),
    );

    return Scaffold(
      appBar: AppBar(
        title: Text(context.t('subject.place', [_position, widget.semester])),
        actions: [
          IconButton(
            tooltip: context.t('subject.reset'),
            onPressed: s.isBlank && s.credits == kDefaultCredits ? null : _reset,
            icon: const Icon(Icons.restart_alt),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: PageList(
        children: [
          _LiveResult(result: result, study: study),
          const SizedBox(height: 18),
          TextField(
            key: const ValueKey('subject-name'),
            controller: _name,
            textCapitalization: TextCapitalization.sentences,
            textInputAction: TextInputAction.next,
            inputFormatters: [LengthLimitingTextInputFormatter(80)],
            decoration: InputDecoration(
              labelText: context.t('subject.name'),
              hintText: context.t('subject.untitled', [_position]),
            ),
            onChanged: (v) => _update(_subject.copyWith(name: v)),
          ),
          const SizedBox(height: 20),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              score(
                'r1',
                context.t('score.r1'),
                s.rating1,
                (v) => _subject.copyWith(rating1: () => v),
              ),
              const SizedBox(width: 10),
              score(
                'r2',
                context.t('score.r2'),
                s.rating2,
                (v) => _subject.copyWith(rating2: () => v),
              ),
              const SizedBox(width: 10),
              score(
                'exam',
                context.t('score.exam'),
                s.exam,
                (v) => _subject.copyWith(exam: () => v),
                last: true,
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            context.t('subject.weights', [
              formatScore(study.scheme.weightRating1),
              formatScore(study.scheme.weightRating2),
              formatScore(study.scheme.weightExam),
            ]),
            style: text.bodySmall,
          ),
          const SizedBox(height: 18),
          Row(
            children: [
              Expanded(child: Text(context.t('subject.credits'), style: text.titleMedium)),
              CreditStepper(
                key: ValueKey('credits-$id'),
                value: s.credits,
                onChanged: (v) => _update(_subject.copyWith(credits: v)),
              ),
            ],
          ),
          const SizedBox(height: 28),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _position > 1 ? () => _go(_position - 1) : null,
                  icon: const Icon(Icons.chevron_left),
                  label: Text(context.t('subject.previous')),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: _position < kSubjectsPerSemester
                    ? FilledButton.icon(
                        key: const ValueKey('next-subject'),
                        onPressed: () => _go(_position + 1),
                        iconAlignment: IconAlignment.end,
                        icon: const Icon(Icons.chevron_right),
                        label: Text(context.t('subject.next')),
                      )
                    : FilledButton(
                        onPressed: () => Navigator.maybePop(context),
                        child: Text(context.t('common.done')),
                      ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          _SaveNote(state: study.saveState),
        ],
      ),
    );
  }
}

class _LiveResult extends StatelessWidget {
  const _LiveResult({required this.result, required this.study});

  final SubjectResult result;
  final StudyController study;

  String? _advice(BuildContext context) {
    if (result.isComplete) return null;
    final need = study.engine.examNeededFor(result.subject, study.scheme.passScore);
    if (need == null) return null;
    if (need > 100) return context.t('subject.cannotPass');
    if (need <= 0) return context.t('subject.alreadyPassing');
    return context.t('subject.needExam', [formatScore(need)]);
  }

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final advice = _advice(context);

    Widget cell(String value, String label, {Key? valueKey, int flex = 3}) => Expanded(
      flex: flex,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            value,
            key: valueKey,
            style: const TextStyle(
              fontFamily: kDisplayFont,
              fontWeight: FontWeight.w700,
              fontSize: 28,
              height: 1.15,
              color: Navy.text,
            ),
          ),
          Text(label, style: text.bodySmall!.copyWith(color: Navy.textMuted)),
        ],
      ),
    );

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(color: Navy.field, borderRadius: BorderRadius.circular(20)),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              cell(
                formatScore(
                  result.isComplete || result.subject.hasAnyScore ? result.accumulated : null,
                ),
                context.t(result.isComplete ? 'score.total' : 'score.soFar'),
                valueKey: const ValueKey('live-total'),
                flex: 5,
              ),
              cell(
                result.letter ?? '–',
                context.t('score.letter'),
                valueKey: const ValueKey('live-letter'),
              ),
              cell(formatGpa(result.gpa), 'GPA', valueKey: const ValueKey('live-gpa')),
            ],
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Icon(
                statusIcon(result.status),
                size: 18,
                color: switch (result.status) {
                  SubjectStatus.passed => Navy.teal,
                  SubjectStatus.failed => AppColors.dark.red,
                  SubjectStatus.inProgress => Navy.gold,
                  SubjectStatus.empty => Navy.textMuted,
                },
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  advice ?? statusText(context, result.status),
                  style: text.bodyMedium!.copyWith(color: Navy.text, height: 1.3),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _SaveNote extends StatelessWidget {
  const _SaveNote({required this.state});

  final SaveState state;

  @override
  Widget build(BuildContext context) {
    final failed = state == SaveState.failed;
    return Row(
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        Icon(
          failed ? Icons.error_outline : Icons.check_circle_outline,
          size: 16,
          color: failed ? context.colors.red : context.colors.textMuted,
        ),
        const SizedBox(width: 6),
        Flexible(
          child: Text(
            context.t(failed ? 'save.failed' : 'save.auto'),
            style: Theme.of(context).textTheme.bodySmall,
          ),
        ),
      ],
    );
  }
}
