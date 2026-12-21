/// All score and GPA arithmetic of the app lives in this file.
library;

import 'dart:math' as math;

import 'grading.dart';
import 'models.dart';

enum SubjectStatus {
  /// No score entered yet.
  empty,

  /// Some scores are entered, but not all that the formula needs.
  inProgress,
  passed,
  failed,
}

class SubjectResult {
  const SubjectResult({
    required this.subject,
    required this.status,
    required this.accumulated,
    this.total,
    this.band,
    this.gpa,
  });

  final Subject subject;
  final SubjectStatus status;

  /// Points collected so far: the weighted sum of the scores already entered.
  final double accumulated;

  /// Final score out of 100. Null until every needed score is entered.
  final double? total;
  final GradeBand? band;
  final double? gpa;

  bool get isComplete => total != null;
  String? get letter => band?.letter;
}

class GpaSummary {
  const GpaSummary({
    required this.gpa,
    required this.averageScore,
    required this.creditsCounted,
    required this.creditsPassed,
    required this.creditsTotal,
    required this.qualityPoints,
    required this.passed,
    required this.failed,
    required this.inProgress,
    required this.empty,
  });

  /// Credit-weighted GPA of the completed subjects, or null if there are none.
  final double? gpa;

  /// Arithmetic mean of the final scores, out of 100.
  final double? averageScore;

  /// Credits that take part in [gpa].
  final double creditsCounted;
  final double creditsPassed;
  final double creditsTotal;

  /// Sum of credit x GPA value.
  final double qualityPoints;

  final int passed;
  final int failed;
  final int inProgress;
  final int empty;

  int get completed => passed + failed;
  int get total => completed + inProgress + empty;
  int get remaining => total - passed;
  double get progress => total == 0 ? 0 : passed / total;
}

/// Rounds half up to two decimals, tolerant to binary noise such as
/// 94.99999999999999.
double round2(double value) => (value * 100 + 1e-6).roundToDouble() / 100;

class GpaEngine {
  const GpaEngine(this.scheme);

  final GradingScheme scheme;

  SubjectResult evaluate(Subject s) {
    var sum = 0.0;
    var missing = false;
    void add(double? score, double weight) {
      if (weight <= 0) return;
      if (score == null) {
        missing = true;
      } else {
        sum += score * weight;
      }
    }

    add(s.rating1, scheme.weightRating1);
    add(s.rating2, scheme.weightRating2);
    add(s.exam, scheme.weightExam);
    final points = round2(sum / 100);

    if (missing) {
      return SubjectResult(
        subject: s,
        status: s.hasAnyScore ? SubjectStatus.inProgress : SubjectStatus.empty,
        accumulated: points,
      );
    }
    return fromTotal(s, points);
  }

  /// Result for a subject whose final score is already known.
  SubjectResult fromTotal(Subject s, double total) => SubjectResult(
        subject: s,
        status: total >= scheme.passScore ? SubjectStatus.passed : SubjectStatus.failed,
        accumulated: total,
        total: total,
        band: scheme.bandFor(total),
        gpa: scheme.pointsFor(total),
      );

  GpaSummary summarize(Iterable<Subject> subjects) => summarizeResults(subjects.map(evaluate));

  /// GPA = sum(credits x GPA value) / sum(credits), over completed subjects.
  GpaSummary summarizeResults(Iterable<SubjectResult> results) {
    var quality = 0.0, credits = 0.0, creditsPassed = 0.0, creditsTotal = 0.0, scores = 0.0;
    var passed = 0, failed = 0, inProgress = 0, empty = 0;
    for (final r in results) {
      final c = r.subject.credits;
      creditsTotal += c;
      switch (r.status) {
        case SubjectStatus.empty:
          empty++;
        case SubjectStatus.inProgress:
          inProgress++;
        case SubjectStatus.passed:
          passed++;
          creditsPassed += c;
        case SubjectStatus.failed:
          failed++;
      }
      if (r.total == null) continue;
      scores += r.total!;
      if (r.status == SubjectStatus.failed && !scheme.countFailed) continue;
      quality += c * r.gpa!;
      credits += c;
    }
    final done = passed + failed;
    return GpaSummary(
      gpa: credits > 0 ? quality / credits : null,
      averageScore: done > 0 ? scores / done : null,
      creditsCounted: credits,
      creditsPassed: creditsPassed,
      creditsTotal: creditsTotal,
      qualityPoints: quality,
      passed: passed,
      failed: failed,
      inProgress: inProgress,
      empty: empty,
    );
  }

  /// The exam score needed to finish with [target] points, or null when the
  /// ratings are not entered yet or the exam has no weight. A value over 100
  /// means that the target is out of reach.
  double? examNeededFor(Subject s, double target) {
    if (scheme.weightExam <= 0) return null;
    if (scheme.weightRating1 > 0 && s.rating1 == null) return null;
    if (scheme.weightRating2 > 0 && s.rating2 == null) return null;
    final got = ((s.rating1 ?? 0) * scheme.weightRating1 +
            (s.rating2 ?? 0) * scheme.weightRating2) /
        100;
    final need = (target - got) / (scheme.weightExam / 100);
    return need <= 0 ? 0 : (need * 10 - 1e-6).ceilToDouble() / 10;
  }

  /// Average GPA needed over the remaining credits to end with [goal].
  GoalPlan planGoal(Iterable<Subject> subjects, double goal) {
    final results = subjects.map(evaluate).toList();
    final now = summarizeResults(results);
    var left = 0.0;
    for (final r in results) {
      if (!r.isComplete) left += r.subject.credits;
    }
    final all = now.creditsCounted + left;
    if (left <= 0) {
      return GoalPlan(
        goal: goal,
        current: now.gpa,
        creditsLeft: 0,
        needed: null,
        state: (now.gpa ?? 0) + 1e-9 >= goal ? GoalState.reached : GoalState.missed,
      );
    }
    final needed = (goal * all - now.qualityPoints) / left;
    final state = needed <= 1e-9
        ? GoalState.secured
        : needed > scheme.maxGpa + 1e-9
            ? GoalState.outOfReach
            : GoalState.possible;
    return GoalPlan(
      goal: goal,
      current: now.gpa,
      creditsLeft: left,
      needed: math.max(0, needed),
      best: (now.qualityPoints + left * scheme.maxGpa) / all,
      state: state,
    );
  }

  /// Forecast of the final GPA. It is only an estimate: remaining semesters
  /// follow the trend of the finished ones (three or more), otherwise the
  /// current average.
  Forecast? forecast(Iterable<Subject> subjects) {
    final bySemester = <int, List<SubjectResult>>{};
    for (final s in subjects) {
      bySemester.putIfAbsent(s.semester, () => []).add(evaluate(s));
    }
    final overall = summarizeResults(bySemester.values.expand((e) => e));
    if (overall.gpa == null) return null;

    final xs = <double>[], ys = <double>[];
    final sorted = bySemester.keys.toList()..sort();
    for (final n in sorted) {
      final gpa = summarizeResults(bySemester[n]!).gpa;
      if (gpa != null) {
        xs.add(n.toDouble());
        ys.add(gpa);
      }
    }
    final useTrend = xs.length >= 3;
    var slope = 0.0, intercept = overall.gpa!;
    if (useTrend) {
      final mx = xs.reduce((a, b) => a + b) / xs.length;
      final my = ys.reduce((a, b) => a + b) / ys.length;
      var sxy = 0.0, sxx = 0.0;
      for (var i = 0; i < xs.length; i++) {
        sxy += (xs[i] - mx) * (ys[i] - my);
        sxx += (xs[i] - mx) * (xs[i] - mx);
      }
      slope = sxx == 0 ? 0 : sxy / sxx;
      intercept = my - slope * mx;
    }

    final predicted = <int, double>{};
    var quality = overall.qualityPoints, credits = overall.creditsCounted;
    for (final n in sorted) {
      final open = bySemester[n]!.where((r) => !r.isComplete).toList();
      if (open.isEmpty) continue;
      final guess = (useTrend ? intercept + slope * n : intercept).clamp(0.0, scheme.maxGpa);
      if (open.length == bySemester[n]!.length) predicted[n] = guess;
      for (final r in open) {
        quality += guess * r.subject.credits;
        credits += r.subject.credits;
      }
    }
    return Forecast(
      finalGpa: credits == 0 ? overall.gpa! : quality / credits,
      predictedSemesters: predicted,
      usesTrend: useTrend,
      semestersUsed: xs.length,
    );
  }
}

enum GoalState { possible, secured, reached, outOfReach, missed }

class GoalPlan {
  const GoalPlan({
    required this.goal,
    required this.current,
    required this.creditsLeft,
    required this.needed,
    required this.state,
    this.best,
  });

  final double goal;
  final double? current;
  final double creditsLeft;

  /// Average GPA needed over the remaining credits.
  final double? needed;

  /// The highest final GPA that is still possible.
  final double? best;
  final GoalState state;
}

class Forecast {
  const Forecast({
    required this.finalGpa,
    required this.predictedSemesters,
    required this.usesTrend,
    required this.semestersUsed,
  });

  final double finalGpa;
  final Map<int, double> predictedSemesters;
  final bool usesTrend;
  final int semestersUsed;
}
