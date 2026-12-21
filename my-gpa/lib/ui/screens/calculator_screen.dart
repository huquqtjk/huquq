import 'package:flutter/material.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../domain/gpa_engine.dart';
import '../../domain/models.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import '../widgets/fields.dart';

/// A free GPA calculator. It uses the student's grading scale, but never
/// touches the saved results.
class CalculatorScreen extends StatefulWidget {
  const CalculatorScreen({super.key});

  @override
  State<CalculatorScreen> createState() => _CalculatorScreenState();
}

class _Row {
  _Row(this.id);

  final int id;
  double? score;
  double credits = kDefaultCredits;
}

class _CalculatorScreenState extends State<CalculatorScreen> {
  int _nextId = 4;
  List<_Row> _rows = [_Row(1), _Row(2), _Row(3)];

  @override
  Widget build(BuildContext context) {
    final engine = context.study.engine;
    final results = [
      for (final r in _rows)
        if (r.score != null)
          engine.fromTotal(Subject(semester: 1, position: 1, credits: r.credits), r.score!),
    ];
    final summary = engine.summarizeResults(results);
    return Scaffold(
      appBar: AppBar(
        title: Text(context.t('calc.title')),
        actions: [
          IconButton(
            tooltip: context.t('calc.clear'),
            icon: const Icon(Icons.restart_alt),
            onPressed: () => setState(() {
              _rows = [for (var i = 0; i < 3; i++) _Row(_nextId++)];
            }),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: PageList(
        children: [
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              color: Navy.field,
              borderRadius: BorderRadius.circular(20),
            ),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        formatGpa(summary.gpa),
                        key: const ValueKey('calc-gpa'),
                        style: const TextStyle(
                          fontFamily: kDisplayFont,
                          fontWeight: FontWeight.w700,
                          fontSize: 38,
                          height: 1.05,
                          color: Navy.text,
                        ),
                      ),
                      Text(
                        context.t('gpa.of', [formatGpa(engine.scheme.maxGpa)]),
                        style: Theme.of(context)
                            .textTheme
                            .bodySmall!
                            .copyWith(color: Navy.textMuted),
                      ),
                    ],
                  ),
                ),
                StatValue(
                  onNavy: true,
                  value: formatScore(summary.creditsCounted),
                  label: context.t('credits.title'),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          Text(context.t('calc.note'), style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: 14),
          for (final (i, row) in _rows.indexed)
            Padding(
              key: ValueKey('calc-row-${row.id}'),
              padding: const EdgeInsets.only(bottom: 10),
              child: Row(
                children: [
                  Expanded(
                    child: NumberField(
                      key: ValueKey('calc-score-${row.id}'),
                      label: context.t('calc.score', [i + 1]),
                      value: row.score,
                      onChanged: (v) => setState(() => row.score = v),
                    ),
                  ),
                  SizedBox(
                    width: 48,
                    child: Text(
                      row.score == null ? '' : engine.scheme.bandFor(row.score!).letter,
                      textAlign: TextAlign.center,
                      style: Theme.of(context).textTheme.titleLarge,
                    ),
                  ),
                  CreditStepper(
                    value: row.credits,
                    onChanged: (v) => setState(() => row.credits = v),
                  ),
                  IconButton(
                    tooltip: context.t('common.delete'),
                    onPressed:
                        _rows.length > 1 ? () => setState(() => _rows.remove(row)) : null,
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
            ),
          OutlinedButton.icon(
            onPressed: () => setState(() => _rows.add(_Row(_nextId++))),
            icon: const Icon(Icons.add),
            label: Text(context.t('calc.add')),
          ),
        ],
      ),
    );
  }
}
