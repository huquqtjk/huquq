import 'dart:math';

import 'package:flutter_test/flutter_test.dart';
import 'package:my_gpa/domain/gpa_engine.dart';
import 'package:my_gpa/domain/grading.dart';
import 'package:my_gpa/domain/models.dart';

Subject subject({
  int semester = 1,
  int position = 1,
  double? r1,
  double? r2,
  double? exam,
  double credits = 3,
}) =>
    Subject(
      semester: semester,
      position: position,
      rating1: r1,
      rating2: r2,
      exam: exam,
      credits: credits,
    );

void main() {
  const engine = GpaEngine(GradingScheme());

  group('total score', () {
    test('uses the weights 25 / 25 / 50', () {
      final r = engine.evaluate(subject(r1: 80, r2: 90, exam: 70));
      expect(r.total, 77.5); // 20 + 22.5 + 35
      expect(r.letter, 'B-');
      expect(r.gpa, 2.67);
      expect(r.status, SubjectStatus.passed);
    });

    test('follows changed weights', () {
      const other = GpaEngine(
        GradingScheme(weightRating1: 24.5, weightRating2: 24.5, weightExam: 51),
      );
      expect(other.evaluate(subject(r1: 80, r2: 90, exam: 70)).total, 77.35);
      // 95 on every part must stay exactly 95 with any weights.
      expect(other.evaluate(subject(r1: 95, r2: 95, exam: 95)).letter, 'A');
    });

    test('rounding noise never costs a grade', () {
      for (final w in [(33.3, 33.3, 33.4), (24.5, 24.5, 51.0), (10.1, 20.2, 69.7)]) {
        final e = GpaEngine(
          GradingScheme(weightRating1: w.$1, weightRating2: w.$2, weightExam: w.$3),
        );
        for (final band in GradingScheme.nineGradeBands) {
          final m = band.minScore;
          expect(e.evaluate(subject(r1: m, r2: m, exam: m)).letter, band.letter);
        }
      }
    });

    test('is not final until every needed score is entered', () {
      final r = engine.evaluate(subject(r1: 80, r2: 90));
      expect(r.total, isNull);
      expect(r.letter, isNull);
      expect(r.gpa, isNull);
      expect(r.accumulated, 42.5);
      expect(r.status, SubjectStatus.inProgress);
      expect(engine.evaluate(subject()).status, SubjectStatus.empty);
    });

    test('a component with zero weight is not required', () {
      const e = GpaEngine(GradingScheme(weightRating1: 50, weightRating2: 0));
      expect(e.evaluate(subject(r1: 60, exam: 80)).total, 70);
    });

    test('zero is a score, not a missing value', () {
      final r = engine.evaluate(subject(r1: 0, r2: 0, exam: 0));
      expect(r.total, 0);
      expect(r.letter, 'F');
      expect(r.status, SubjectStatus.failed);
    });
  });

  group('letters', () {
    test('every border of the nine-grade scale', () {
      const borders = {
        100.0: 'A', 95.0: 'A', 94.99: 'A-', 90.0: 'A-', 89.99: 'B+', 85.0: 'B+', 84.99: 'B', //
        80.0: 'B', 79.99: 'B-', 75.0: 'B-', 74.99: 'C+', 70.0: 'C+', 69.99: 'C', 65.0: 'C',
        64.99: 'D', 50.0: 'D', 49.99: 'F', 0.0: 'F',
      };
      borders.forEach((score, letter) {
        expect(engine.scheme.bandFor(score).letter, letter, reason: '$score');
      });
    });

    test('the ministry scale has twelve grades', () {
      const s = GradingScheme(bands: GradingScheme.ministryBands);
      expect(s.validate(), isEmpty);
      expect(s.bandFor(64).letter, 'C-');
      expect(s.bandFor(55).points, 1.33);
      expect(s.bandFor(45).letter, 'Fx');
    });
  });

  group('GPA', () {
    test('is weighted by credits', () {
      final g = engine.summarize([
        subject(r1: 95, r2: 95, exam: 95, credits: 5), // 4.00
        subject(r1: 70, r2: 70, exam: 70, credits: 3), // 2.33
        subject(r1: 40, r2: 40, exam: 40, credits: 2), // 0
      ]);
      expect(g.gpa, closeTo((5 * 4 + 3 * 2.33) / 10, 1e-9));
      expect(g.averageScore, closeTo((95 + 70 + 40) / 3, 1e-9));
      expect((g.passed, g.failed), (2, 1));
      expect(g.creditsPassed, 8);
    });

    test('ignores unfinished subjects and zero credits', () {
      final g = engine.summarize([
        subject(r1: 95, r2: 95, exam: 95),
        subject(r1: 10, r2: 10),
        subject(),
        subject(r1: 50, r2: 50, exam: 50, credits: 0),
      ]);
      expect(g.gpa, 4);
      expect(g.inProgress, 1);
      expect(g.empty, 1);
    });

    test('is unknown without results', () {
      final g = engine.summarize(Subject.blankSet());
      expect(g.gpa, isNull);
      expect(g.averageScore, isNull);
      expect(g.total, 64);
      expect(g.remaining, 64);
    });

    test('can leave failed subjects out', () {
      const e = GpaEngine(GradingScheme(countFailed: false));
      final g = e.summarize([
        subject(r1: 80, r2: 80, exam: 80),
        subject(r1: 10, r2: 10, exam: 10),
      ]);
      expect(g.gpa, 3);
      expect(g.failed, 1);
    });

    test('linear method', () {
      const e = GpaEngine(GradingScheme(method: GpaMethod.linear, linearMax: 5));
      expect(e.evaluate(subject(r1: 80, r2: 80, exam: 80)).gpa, 4);
      expect(e.scheme.maxGpa, 5);
    });

    test('8 semesters x 8 subjects agree with an independent calculation', () {
      final random = Random(2026);
      for (var round = 0; round < 50; round++) {
        final all = [
          for (final b in Subject.blankSet())
            b.copyWith(
              rating1: () => random.nextInt(101).toDouble(),
              rating2: () => random.nextInt(101).toDouble(),
              exam: () => random.nextInt(101).toDouble(),
              credits: 1.0 + random.nextInt(6),
            ),
        ];
        expect(all, hasLength(64));
        // Whole numbers only: quarter points and hundredths of GPA.
        const cuts = [380, 360, 340, 320, 300, 280, 260, 200, 0];
        const points = [400, 367, 333, 300, 267, 233, 200, 100, 0];
        var quality = 0, credits = 0;
        final semesterQuality = List.filled(9, 0), semesterCredits = List.filled(9, 0);
        for (final s in all) {
          final quarters =
              s.rating1!.toInt() + s.rating2!.toInt() + 2 * s.exam!.toInt(); // score x 4
          final p = points[cuts.indexWhere((c) => quarters >= c)];
          final c = s.credits.toInt();
          quality += p * c;
          credits += c;
          semesterQuality[s.semester] += p * c;
          semesterCredits[s.semester] += c;
        }
        expect(engine.summarize(all).gpa, closeTo(quality / credits / 100, 1e-9));
        for (var n = 1; n <= 8; n++) {
          expect(
            engine.summarize(all.where((s) => s.semester == n)).gpa,
            closeTo(semesterQuality[n] / semesterCredits[n] / 100, 1e-9),
          );
        }
      }
    });
  });

  group('exam advice', () {
    test('gives the lowest passing exam score', () {
      final s = subject(r1: 60, r2: 50);
      expect(engine.examNeededFor(s, 50), 45); // 27.5 + 22.5
      expect(engine.evaluate(s.copyWith(exam: () => 45)).status, SubjectStatus.passed);
      expect(engine.evaluate(s.copyWith(exam: () => 44.9)).status, SubjectStatus.failed);
    });

    test('knows the impossible and the already safe', () {
      const e = GpaEngine(GradingScheme(weightRating1: 40, weightRating2: 40, weightExam: 20));
      expect(e.examNeededFor(subject(r1: 10, r2: 10), 50), greaterThan(100));
      expect(e.examNeededFor(subject(r1: 90, r2: 90), 50), 0);
      expect(e.examNeededFor(subject(r1: 90), 50), isNull);
    });

    test('the advised score always passes', () {
      final random = Random(7);
      for (var i = 0; i < 500; i++) {
        final s = subject(
          r1: random.nextInt(1001) / 10,
          r2: random.nextInt(1001) / 10,
        );
        final need = engine.examNeededFor(s, 50)!;
        if (need > 100) continue;
        expect(engine.evaluate(s.copyWith(exam: () => need)).status, SubjectStatus.passed);
      }
    });
  });

  group('goal', () {
    List<Subject> half(double score) => [
          for (final b in Subject.blankSet())
            b.semester <= 4
                ? b.copyWith(rating1: () => score, rating2: () => score, exam: () => score)
                : b,
        ];

    test('says what the remaining average must be', () {
      final plan = engine.planGoal(half(80), 3.5); // half of the credits at 3.0
      expect(plan.state, GoalState.possible);
      expect(plan.needed, closeTo(4, 1e-9));
      expect(plan.best, closeTo(3.5, 1e-9));
    });

    test('knows when a goal is out of reach or safe', () {
      expect(engine.planGoal(half(80), 3.6).state, GoalState.outOfReach);
      expect(engine.planGoal(half(95), 2).state, GoalState.secured);
      final full = [
        for (final b in Subject.blankSet())
          b.copyWith(rating1: () => 85, rating2: () => 85, exam: () => 85),
      ];
      expect(engine.planGoal(full, 3.3).state, GoalState.reached);
      expect(engine.planGoal(full, 3.5).state, GoalState.missed);
    });
  });

  group('forecast', () {
    List<Subject> semesters(List<double> scores) => [
          for (final b in Subject.blankSet())
            b.semester <= scores.length
                ? b.copyWith(
                    rating1: () => scores[b.semester - 1],
                    rating2: () => scores[b.semester - 1],
                    exam: () => scores[b.semester - 1],
                  )
                : b,
        ];

    test('needs results', () {
      expect(engine.forecast(Subject.blankSet()), isNull);
    });

    test('with few semesters it repeats the average', () {
      final f = engine.forecast(semesters([80, 90]))!;
      expect(f.usesTrend, isFalse);
      expect(f.finalGpa, closeTo((3 + 3.67) / 2, 1e-9));
      expect(f.predictedSemesters.keys, [3, 4, 5, 6, 7, 8]);
    });

    test('follows a trend and stays inside the scale', () {
      final f = engine.forecast(semesters([70, 80, 90]))!; // 2.33, 3.0, 3.67
      expect(f.usesTrend, isTrue);
      expect(f.predictedSemesters[4], closeTo(4, 1e-9)); // 4.34 is cut to the maximum
      expect(f.finalGpa, closeTo((2.33 + 3 + 3.67 + 5 * 4) / 8, 1e-9));
    });
  });

  group('scheme validation', () {
    test('accepts the defaults', () {
      expect(const GradingScheme().validate(), isEmpty);
      expect(const GradingScheme().confirmed, isFalse);
    });

    test('weights must add up to 100', () {
      expect(
        const GradingScheme(weightExam: 40).validate(),
        contains(SchemeProblem.weightsNotHundred),
      );
      expect(
        const GradingScheme(weightRating1: 33.3, weightRating2: 33.3, weightExam: 33.4).validate(),
        isEmpty,
      );
    });

    test('bands must descend to zero', () {
      expect(
        const GradingScheme(bands: [GradeBand('A', 50, 4), GradeBand('B', 60, 3)]).validate(),
        containsAll([SchemeProblem.bandsNotDescending, SchemeProblem.lowestBandNotZero]),
      );
      expect(
        const GradingScheme(bands: [GradeBand('A', 50, 4), GradeBand('a', 0, 0)]).validate(),
        contains(SchemeProblem.duplicateLetter),
      );
    });

    test('survives JSON', () {
      const s = GradingScheme(
        weightRating1: 30,
        weightRating2: 30,
        weightExam: 40,
        bands: GradingScheme.ministryBands,
        passScore: 55,
        method: GpaMethod.linear,
        linearMax: 5,
        countFailed: false,
        confirmed: true,
      );
      expect(GradingScheme.fromJson(s.toJson()).toJson(), s.toJson());
    });
  });
}
