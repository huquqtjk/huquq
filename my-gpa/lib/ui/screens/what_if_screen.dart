import 'package:flutter/material.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../domain/models.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';

/// "What if I get 90 in this subject?" Guesses live only on this page.
class WhatIfScreen extends StatefulWidget {
  const WhatIfScreen({super.key});

  @override
  State<WhatIfScreen> createState() => _WhatIfScreenState();
}

class _WhatIfScreenState extends State<WhatIfScreen> {
  /// Guessed totals by (semester, position).
  final Map<(int, int), double> _guesses = {};
  int? _semester;

  @override
  Widget build(BuildContext context) {
    final study = context.study;
    final engine = study.engine;
    final semester = _semester ?? study.currentSemester;
    final text = Theme.of(context).textTheme;

    final projected = engine.summarizeResults([
      for (final r in study.results)
        switch (_guesses[(r.subject.semester, r.subject.position)]) {
          null => r,
          final double guess => engine.fromTotal(r.subject, guess),
        },
    ]);
    final now = study.overall.gpa, then = projected.gpa;
    final delta = now == null || then == null ? null : then - now;

    return Scaffold(
      appBar: AppBar(
        title: Text(context.t('whatif.title')),
        actions: [
          IconButton(
            tooltip: context.t('calc.clear'),
            onPressed: _guesses.isEmpty ? null : () => setState(_guesses.clear),
            icon: const Icon(Icons.restart_alt),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(kPagePadding, 4, kPagePadding, 0),
            child: Center(
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: kMaxContentWidth),
                child: Container(
                  padding: const EdgeInsets.all(18),
                  decoration: BoxDecoration(
                    color: Navy.field,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.end,
                    children: [
                      Expanded(
                        child: StatValue(
                          onNavy: true,
                          value: formatGpa(now),
                          label: context.t('whatif.now'),
                        ),
                      ),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              formatGpa(then),
                              key: const ValueKey('whatif-gpa'),
                              style: const TextStyle(
                                fontFamily: kDisplayFont,
                                fontWeight: FontWeight.w700,
                                fontSize: 34,
                                height: 1.1,
                                color: Navy.text,
                              ),
                            ),
                            Text(
                              context.t('whatif.then'),
                              style: text.bodySmall!.copyWith(color: Navy.textMuted),
                            ),
                          ],
                        ),
                      ),
                      if (delta != null && delta.abs() >= .005)
                        Text(
                          '${delta > 0 ? '+' : '−'}${formatGpa(delta.abs())}',
                          style: text.titleMedium!.copyWith(
                            color: delta > 0 ? Navy.teal : AppColors.dark.red,
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),
          Expanded(
            child: PageList(
              top: 12,
              children: [
                Text(context.t('whatif.note'), style: text.bodySmall),
                const SizedBox(height: 12),
                Text(context.t('stats.semester'), style: text.titleSmall),
                const SizedBox(height: 6),
                SegmentedButton<int>(
                  showSelectedIcon: false,
                  expandedInsets: EdgeInsets.zero,
                  style: const ButtonStyle(padding: WidgetStatePropertyAll(EdgeInsets.zero)),
                  segments: [
                    for (var n = 1; n <= kSemesterCount; n++)
                      ButtonSegment(
                        value: n,
                        label: Text('$n', semanticsLabel: context.t('semester.n', [n])),
                      ),
                  ],
                  selected: {semester},
                  onSelectionChanged: (v) => setState(() => _semester = v.first),
                ),
                const SizedBox(height: 12),
                for (final r in study.semesterResults(semester))
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: _GuessCard(
                      name: subjectName(context, r.subject),
                      saved: r.total,
                      guess: _guesses[(semester, r.subject.position)],
                      letter: engine.scheme
                          .bandFor(_guesses[(semester, r.subject.position)] ?? r.total ?? 0)
                          .letter,
                      onChanged: (v) => setState(() {
                        final key = (semester, r.subject.position);
                        if (v == null) {
                          _guesses.remove(key);
                        } else {
                          _guesses[key] = v;
                        }
                      }),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _GuessCard extends StatelessWidget {
  const _GuessCard({
    required this.name,
    required this.saved,
    required this.guess,
    required this.letter,
    required this.onChanged,
  });

  final String name;
  final double? saved;
  final double? guess;
  final String letter;
  final ValueChanged<double?> onChanged;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final shown = guess ?? saved;
    return Panel(
      padding: const EdgeInsets.fromLTRB(16, 12, 8, 6),
      borderColor: guess == null ? null : context.colors.teal,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(child: Text(name, style: text.titleSmall)),
              Text(
                shown == null ? '–' : '${formatScore(shown)}  $letter',
                style: const TextStyle(
                  fontFamily: kDisplayFont,
                  fontWeight: FontWeight.w700,
                  fontSize: 16,
                ),
              ),
              SizedBox(
                width: 40,
                height: 32,
                child: guess == null
                    ? null
                    : IconButton(
                        padding: EdgeInsets.zero,
                        tooltip: context.t('whatif.remove'),
                        onPressed: () => onChanged(null),
                        icon: const Icon(Icons.close, size: 18),
                      ),
              ),
            ],
          ),
          Slider(
            value: shown ?? 0,
            max: 100,
            divisions: 100,
            label: formatScore(shown ?? 0),
            semanticFormatterCallback: (v) => '$name: ${v.round()}',
            onChanged: (v) => onChanged(v.roundToDouble()),
          ),
        ],
      ),
    );
  }
}
