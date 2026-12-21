import 'package:flutter/material.dart';

import '../../core/format.dart';
import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/gpa_engine.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import '../widgets/fields.dart';
import '../widgets/g_ring.dart';

/// The GPA goal and what it takes to get there.
class GoalsScreen extends StatelessWidget {
  const GoalsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final study = context.study;
    final plan = study.goalPlan;
    final max = study.scheme.maxGpa;
    final text = Theme.of(context).textTheme;
    final presets = {
      for (final share in [.75, .875, .925, 1.0]) (max * share * 20).round() / 20,
    };
    return Scaffold(
      appBar: AppBar(title: Text(context.t('goal.title'))),
      body: PageList(
        children: [
          Container(
            padding: const EdgeInsets.all(20),
            decoration: BoxDecoration(
              color: Navy.field,
              borderRadius: BorderRadius.circular(24),
            ),
            child: Column(
              children: [
                GRing(gpa: study.overall.gpa, max: max, goal: plan?.goal, size: 190),
                const SizedBox(height: 14),
                Text(
                  plan == null ? context.t('goal.none') : _verdict(context, plan),
                  key: const ValueKey('goal-verdict'),
                  textAlign: TextAlign.center,
                  style: text.bodyLarge!.copyWith(color: Navy.text),
                ),
              ],
            ),
          ),
          SectionHeader(context.t('goal.set')),
          NumberField(
            key: const ValueKey('goal-field'),
            label: context.t('goal.field', [formatGpa(max)]),
            value: study.record.goalGpa,
            max: max,
            min: .01,
            action: TextInputAction.done,
            onChanged: context.readStudy.setGoal,
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 4,
            children: [
              for (final p in presets)
                ChoiceChip(
                  label: Text(formatGpa(p)),
                  selected: study.record.goalGpa == p,
                  onSelected: (on) => context.readStudy.setGoal(on ? p : null),
                ),
            ],
          ),
          if (plan != null && plan.creditsLeft > 0) ...[
            SectionHeader(context.t('goal.details')),
            PanelGroup(
              children: [
                _line(context, context.t('gpa.overall'), formatGpa(plan.current)),
                _line(context, context.t('goal.creditsLeft'), formatScore(plan.creditsLeft)),
                if (plan.state == GoalState.possible)
                  _line(context, context.t('goal.neededAverage'), formatGpa(plan.needed)),
                _line(context, context.t('goal.best'), formatGpa(plan.best)),
              ],
            ),
          ],
        ],
      ),
    );
  }

  Widget _line(BuildContext context, String label, String value) => Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 13),
        child: Row(
          children: [
            Expanded(child: Text(label)),
            const SizedBox(width: 12),
            Text(value, style: Theme.of(context).textTheme.titleMedium),
          ],
        ),
      );

  String _verdict(BuildContext context, GoalPlan plan) {
    final goal = formatGpa(plan.goal);
    return switch (plan.state) {
      GoalState.possible => context.t('goal.possible', [goal, formatGpa(plan.needed)]),
      GoalState.secured => context.t('goal.secured', [goal]),
      GoalState.reached => context.t('goal.reached', [goal]),
      GoalState.outOfReach => context.t('goal.outOfReach', [goal, formatGpa(plan.best)]),
      GoalState.missed => context.t('goal.missed', [goal, formatGpa(plan.current)]),
    };
  }
}
