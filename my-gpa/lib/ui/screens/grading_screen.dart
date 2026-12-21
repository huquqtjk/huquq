import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/grading.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import '../widgets/fields.dart';

/// Weights, letter scale and GPA method. Changes apply only after "Save",
/// because a half-typed formula must not rewrite 64 results.
class GradingScreen extends StatefulWidget {
  const GradingScreen({super.key});

  @override
  State<GradingScreen> createState() => _GradingScreenState();
}

class _GradingScreenState extends State<GradingScreen> {
  GradingScheme? _draft;

  /// Changes whenever a preset replaces the rows, so their fields reload.
  int _generation = 0;

  GradingScheme get _scheme => _draft!;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    _draft ??= context.readStudy.scheme;
  }

  void _set(GradingScheme next) => setState(() => _draft = next);

  void _setBand(int index, GradeBand band) =>
      _set(_scheme.copyWith(bands: [..._scheme.bands]..[index] = band));

  void _preset(GradingScheme next) => setState(() {
        _draft = next;
        _generation++;
      });

  void _save() {
    context.readStudy.saveScheme(_scheme.copyWith(confirmed: true));
    showMessage(context, context.t('grading.saved'));
    Navigator.pop(context);
  }

  static String _problemKey(SchemeProblem p) => switch (p) {
        SchemeProblem.weightsNotHundred => 'problem.weightsNotHundred',
        SchemeProblem.weightOutOfRange => 'problem.weightOutOfRange',
        SchemeProblem.bandScoreOutOfRange => 'problem.bandScoreOutOfRange',
        SchemeProblem.bandPointsOutOfRange => 'problem.bandPointsOutOfRange',
        SchemeProblem.bandsNotDescending => 'problem.bandsNotDescending',
        SchemeProblem.pointsNotDescending => 'problem.pointsNotDescending',
        SchemeProblem.lowestBandNotZero => 'problem.lowestBandNotZero',
        SchemeProblem.emptyLetter => 'problem.emptyLetter',
        SchemeProblem.duplicateLetter => 'problem.duplicateLetter',
        SchemeProblem.passScoreOutOfRange => 'problem.passScoreOutOfRange',
        SchemeProblem.linearMaxOutOfRange => 'problem.linearMaxOutOfRange',
      };

  @override
  Widget build(BuildContext context) {
    final s = _scheme;
    final text = Theme.of(context).textTheme;
    final problems = s.validate();
    final hundred = !problems.contains(SchemeProblem.weightsNotHundred);

    Widget weight(String key, double value, GradingScheme Function(double) apply) => Expanded(
          child: NumberField(
            key: ValueKey('$key-$_generation'),
            label: context.t(key),
            large: true,
            allowEmpty: false,
            value: value,
            onChanged: (v) => _set(apply(v!)),
          ),
        );

    return Scaffold(
      appBar: AppBar(title: Text(context.t('grading.title'))),
      bottomNavigationBar: SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(kPagePadding, 8, kPagePadding, 12),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (problems.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Row(
                    children: [
                      Icon(Icons.error_outline, size: 18, color: context.colors.red),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          context.t(_problemKey(problems.first), [formatScore(s.weightSum)]),
                          style: text.labelMedium,
                        ),
                      ),
                    ],
                  ),
                ),
              FilledButton(
                key: const ValueKey('save-grading'),
                onPressed: problems.isEmpty ? _save : null,
                child: Text(context.t(s.confirmed ? 'common.save' : 'grading.confirm')),
              ),
            ],
          ),
        ),
      ),
      body: PageList(
        children: [
          if (!s.confirmed)
            NoticePanel(
              icon: Icons.rule,
              title: context.t('formula.unconfirmedTitle'),
              text: context.t('grading.unconfirmedText'),
            ),
          SectionHeader(context.t('grading.weights'), note: context.t('grading.weightsNote')),
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              weight('score.r1', s.weightRating1, (v) => s.copyWith(weightRating1: v)),
              const SizedBox(width: 10),
              weight('score.r2', s.weightRating2, (v) => s.copyWith(weightRating2: v)),
              const SizedBox(width: 10),
              weight('score.exam', s.weightExam, (v) => s.copyWith(weightExam: v)),
            ],
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Icon(
                hundred ? Icons.check_circle : Icons.error,
                size: 18,
                color: hundred ? context.colors.teal : context.colors.red,
              ),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  context.t('grading.sum', [formatScore(s.weightSum)]),
                  style: text.labelMedium,
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: [
              for (final (a, b, x) in const [(25.0, 25.0, 50.0), (30.0, 30.0, 40.0), (20.0, 20.0, 60.0)])
                ActionChip(
                  label: Text('${a.round()} + ${b.round()} + ${x.round()}'),
                  onPressed: () => _preset(
                    s.copyWith(weightRating1: a, weightRating2: b, weightExam: x),
                  ),
                ),
            ],
          ),
          SectionHeader(context.t('grading.pass')),
          NumberField(
            key: ValueKey('pass-$_generation'),
            label: context.t('grading.passField'),
            value: s.passScore,
            allowEmpty: false,
            onChanged: (v) => _set(s.copyWith(passScore: v)),
          ),
          SectionHeader(context.t('grading.scale'), note: context.t('grading.scaleNote')),
          Wrap(
            spacing: 8,
            children: [
              ActionChip(
                label: Text(context.t('grading.nine')),
                onPressed: () => _preset(s.copyWith(bands: GradingScheme.nineGradeBands)),
              ),
              ActionChip(
                label: Text(context.t('grading.ministry')),
                onPressed: () => _preset(s.copyWith(bands: GradingScheme.ministryBands)),
              ),
            ],
          ),
          const SizedBox(height: 8),
          for (final (i, band) in s.bands.indexed)
            Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    flex: 3,
                    child: _LetterField(
                      key: ValueKey('letter-$_generation-$i'),
                      value: band.letter,
                      onChanged: (v) => _setBand(i, _scheme.bands[i].copyWith(letter: v)),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    flex: 4,
                    child: NumberField(
                      key: ValueKey('min-$_generation-$i'),
                      label: context.t('grading.from'),
                      value: band.minScore,
                      allowEmpty: false,
                      onChanged: (v) => _setBand(i, _scheme.bands[i].copyWith(minScore: v)),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    flex: 4,
                    child: NumberField(
                      key: ValueKey('points-$_generation-$i'),
                      label: 'GPA',
                      value: band.points,
                      allowEmpty: false,
                      onChanged: (v) => _setBand(i, _scheme.bands[i].copyWith(points: v)),
                    ),
                  ),
                  IconButton(
                    tooltip: context.t('grading.removeBand', [band.letter]),
                    onPressed: s.bands.length > 2 && i < s.bands.length - 1
                        ? () => _preset(s.copyWith(bands: [...s.bands]..removeAt(i)))
                        : null,
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
            ),
          SectionHeader(context.t('grading.method')),
          PanelGroup(
            children: [
              for (final (method, key) in const [
                (GpaMethod.letterScale, 'method.letter'),
                (GpaMethod.linear, 'method.linear'),
              ])
                ListTile(
                  leading: Icon(
                    s.method == method ? Icons.radio_button_checked : Icons.radio_button_unchecked,
                    color: s.method == method ? context.colors.teal : null,
                  ),
                  selected: s.method == method,
                  selectedColor: context.colors.text,
                  title: Text(context.t(key)),
                  subtitle: Text(context.t('$key.about')),
                  onTap: () => _set(s.copyWith(method: method)),
                ),
            ],
          ),
          if (s.method == GpaMethod.linear) ...[
            const SizedBox(height: 12),
            NumberField(
              label: context.t('grading.linearMax'),
              value: s.linearMax,
              min: 1,
              allowEmpty: false,
              onChanged: (v) => _set(s.copyWith(linearMax: v)),
            ),
          ],
          const SizedBox(height: 12),
          PanelGroup(
            children: [
              SwitchListTile(
                title: Text(context.t('grading.countFailed')),
                subtitle: Text(context.t('grading.countFailedAbout')),
                value: s.countFailed,
                onChanged: (v) => _set(s.copyWith(countFailed: v)),
              ),
            ],
          ),
          SectionHeader(context.t('grading.formula')),
          Panel(
            child: Text(
              context.t('grading.formulaText', [
                formatScore(s.weightRating1),
                formatScore(s.weightRating2),
                formatScore(s.weightExam),
              ]),
            ),
          ),
        ],
      ),
    );
  }
}

class _LetterField extends StatefulWidget {
  const _LetterField({super.key, required this.value, required this.onChanged});

  final String value;
  final ValueChanged<String> onChanged;

  @override
  State<_LetterField> createState() => _LetterFieldState();
}

class _LetterFieldState extends State<_LetterField> {
  late final _controller = TextEditingController(text: widget.value);

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => TextField(
        controller: _controller,
        inputFormatters: [LengthLimitingTextInputFormatter(3)],
        textInputAction: TextInputAction.next,
        style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16),
        decoration: InputDecoration(labelText: context.t('score.letter')),
        onChanged: (v) => widget.onChanged(v.trim()),
      );
}
