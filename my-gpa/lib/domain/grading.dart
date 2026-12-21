/// Grading rules: component weights, letter bands and the GPA method.
///
/// Everything here is plain Dart so it can be unit-tested without Flutter.
library;

/// One row of the letter scale: `letter` is given from `minScore` upwards.
class GradeBand {
  const GradeBand(this.letter, this.minScore, this.points);

  final String letter;
  final double minScore;
  final double points;

  GradeBand copyWith({String? letter, double? minScore, double? points}) =>
      GradeBand(letter ?? this.letter, minScore ?? this.minScore, points ?? this.points);

  Map<String, Object?> toJson() => {'letter': letter, 'min': minScore, 'points': points};

  static GradeBand fromJson(Map<String, Object?> json) => GradeBand(
        json['letter']! as String,
        (json['min']! as num).toDouble(),
        (json['points']! as num).toDouble(),
      );

  @override
  bool operator ==(Object other) =>
      other is GradeBand &&
      other.letter == letter &&
      other.minScore == minScore &&
      other.points == points;

  @override
  int get hashCode => Object.hash(letter, minScore, points);
}

/// How a 0-100 score becomes a GPA value.
enum GpaMethod {
  /// The letter band decides the GPA value (default).
  letterScale,

  /// GPA = score / 100 x [GradingScheme.linearMax].
  linear,
}

/// A reason why a scheme cannot be saved. The UI maps it to a message.
enum SchemeProblem {
  weightsNotHundred,
  weightOutOfRange,
  bandScoreOutOfRange,
  bandPointsOutOfRange,
  bandsNotDescending,
  pointsNotDescending,
  lowestBandNotZero,
  emptyLetter,
  duplicateLetter,
  passScoreOutOfRange,
  linearMaxOutOfRange,
}

class GradingScheme {
  const GradingScheme({
    this.weightRating1 = 25,
    this.weightRating2 = 25,
    this.weightExam = 50,
    this.bands = nineGradeBands,
    this.passScore = 50,
    this.method = GpaMethod.letterScale,
    this.linearMax = 4,
    this.countFailed = true,
    this.confirmed = false,
  });

  /// Weights in percent. They must add up to 100.
  final double weightRating1;
  final double weightRating2;
  final double weightExam;

  /// Letter bands from the highest to the lowest.
  final List<GradeBand> bands;

  /// Minimum total for a subject to count as passed.
  final double passScore;

  final GpaMethod method;

  /// Top of the scale for [GpaMethod.linear].
  final double linearMax;

  /// Whether failed subjects lower the GPA.
  final bool countFailed;

  /// False until the student checks the formula against their university.
  final bool confirmed;

  /// The nine grades requested for the app. Thresholds and GPA values follow
  /// the scale of the Ministry of Education and Science of Tajikistan
  /// (30.12.2016, No. 19/24); C- and D+ are folded into D.
  static const List<GradeBand> nineGradeBands = [
    GradeBand('A', 95, 4.0),
    GradeBand('A-', 90, 3.67),
    GradeBand('B+', 85, 3.33),
    GradeBand('B', 80, 3.0),
    GradeBand('B-', 75, 2.67),
    GradeBand('C+', 70, 2.33),
    GradeBand('C', 65, 2.0),
    GradeBand('D', 50, 1.0),
    GradeBand('F', 0, 0),
  ];

  /// The full scale of the same regulation (clause 41, table 1).
  static const List<GradeBand> ministryBands = [
    GradeBand('A', 95, 4.0),
    GradeBand('A-', 90, 3.67),
    GradeBand('B+', 85, 3.33),
    GradeBand('B', 80, 3.0),
    GradeBand('B-', 75, 2.67),
    GradeBand('C+', 70, 2.33),
    GradeBand('C', 65, 2.0),
    GradeBand('C-', 60, 1.67),
    GradeBand('D+', 55, 1.33),
    GradeBand('D', 50, 1.0),
    GradeBand('Fx', 45, 0),
    GradeBand('F', 0, 0),
  ];

  double get weightSum => weightRating1 + weightRating2 + weightExam;

  /// The highest GPA that this scheme can give.
  double get maxGpa => method == GpaMethod.linear
      ? linearMax
      : bands.fold<double>(0, (m, b) => b.points > m ? b.points : m);

  GradeBand bandFor(double score) {
    for (final band in bands) {
      if (score >= band.minScore) return band;
    }
    return bands.last;
  }

  double pointsFor(double score) => switch (method) {
        GpaMethod.letterScale => bandFor(score).points,
        GpaMethod.linear => score / 100 * linearMax,
      };

  List<SchemeProblem> validate() {
    final problems = <SchemeProblem>{};
    for (final w in [weightRating1, weightRating2, weightExam]) {
      if (w.isNaN || w < 0 || w > 100) problems.add(SchemeProblem.weightOutOfRange);
    }
    if ((weightSum - 100).abs() > 0.001) problems.add(SchemeProblem.weightsNotHundred);
    if (passScore.isNaN || passScore < 0 || passScore > 100) {
      problems.add(SchemeProblem.passScoreOutOfRange);
    }
    if (linearMax.isNaN || linearMax <= 0 || linearMax > 100) {
      problems.add(SchemeProblem.linearMaxOutOfRange);
    }
    if (bands.isEmpty || bands.last.minScore != 0) {
      problems.add(SchemeProblem.lowestBandNotZero);
    }
    final seen = <String>{};
    for (var i = 0; i < bands.length; i++) {
      final band = bands[i];
      if (band.letter.trim().isEmpty) problems.add(SchemeProblem.emptyLetter);
      if (!seen.add(band.letter.trim().toUpperCase())) {
        problems.add(SchemeProblem.duplicateLetter);
      }
      if (band.minScore.isNaN || band.minScore < 0 || band.minScore > 100) {
        problems.add(SchemeProblem.bandScoreOutOfRange);
      }
      if (band.points.isNaN || band.points < 0 || band.points > 100) {
        problems.add(SchemeProblem.bandPointsOutOfRange);
      }
      if (i > 0) {
        if (band.minScore >= bands[i - 1].minScore) {
          problems.add(SchemeProblem.bandsNotDescending);
        }
        if (band.points > bands[i - 1].points) {
          problems.add(SchemeProblem.pointsNotDescending);
        }
      }
    }
    return problems.toList();
  }

  GradingScheme copyWith({
    double? weightRating1,
    double? weightRating2,
    double? weightExam,
    List<GradeBand>? bands,
    double? passScore,
    GpaMethod? method,
    double? linearMax,
    bool? countFailed,
    bool? confirmed,
  }) =>
      GradingScheme(
        weightRating1: weightRating1 ?? this.weightRating1,
        weightRating2: weightRating2 ?? this.weightRating2,
        weightExam: weightExam ?? this.weightExam,
        bands: bands ?? this.bands,
        passScore: passScore ?? this.passScore,
        method: method ?? this.method,
        linearMax: linearMax ?? this.linearMax,
        countFailed: countFailed ?? this.countFailed,
        confirmed: confirmed ?? this.confirmed,
      );

  Map<String, Object?> toJson() => {
        'w1': weightRating1,
        'w2': weightRating2,
        'wx': weightExam,
        'bands': [for (final b in bands) b.toJson()],
        'pass': passScore,
        'method': method.name,
        'linearMax': linearMax,
        'countFailed': countFailed,
        'confirmed': confirmed,
      };

  static GradingScheme fromJson(Map<String, Object?> json) {
    double number(String key, double fallback) => (json[key] as num?)?.toDouble() ?? fallback;
    final rawBands = json['bands'] as List<Object?>?;
    return GradingScheme(
      weightRating1: number('w1', 25),
      weightRating2: number('w2', 25),
      weightExam: number('wx', 50),
      bands: rawBands == null
          ? nineGradeBands
          : [
              for (final b in rawBands)
                GradeBand.fromJson(Map<String, Object?>.from(b! as Map)),
            ],
      passScore: number('pass', 50),
      method: GpaMethod.values.firstWhere(
        (m) => m.name == json['method'],
        orElse: () => GpaMethod.letterScale,
      ),
      linearMax: number('linearMax', 4),
      countFailed: json['countFailed'] as bool? ?? true,
      confirmed: json['confirmed'] as bool? ?? false,
    );
  }
}
