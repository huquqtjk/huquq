/// Plain data classes shared by every layer.
library;

const int kSemesterCount = 8;
const int kSubjectsPerSemester = 8;
const int kSubjectCount = kSemesterCount * kSubjectsPerSemester;
const double kDefaultCredits = 3;
const double kMaxCredits = 30;

/// Year of study for a semester: semesters 1-2 are year 1, 7-8 are year 4.
int courseOfSemester(int semester) => (semester + 1) ~/ 2;

class Subject {
  const Subject({
    this.id,
    required this.semester,
    required this.position,
    this.name = '',
    this.rating1,
    this.rating2,
    this.exam,
    this.credits = kDefaultCredits,
  });

  final int? id;

  /// 1..8
  final int semester;

  /// 1..8 inside the semester.
  final int position;

  /// Empty until the student types a name; the UI then shows "Subject N".
  final String name;

  /// Scores from 0 to 100, or null while not entered.
  final double? rating1;
  final double? rating2;
  final double? exam;
  final double credits;

  bool get hasAnyScore => rating1 != null || rating2 != null || exam != null;
  bool get isBlank => name.trim().isEmpty && !hasAnyScore;

  /// Nullable scores are passed as closures so that they can be cleared:
  /// `copyWith(exam: () => null)`.
  Subject copyWith({
    int? id,
    String? name,
    double? Function()? rating1,
    double? Function()? rating2,
    double? Function()? exam,
    double? credits,
  }) =>
      Subject(
        id: id ?? this.id,
        semester: semester,
        position: position,
        name: name ?? this.name,
        rating1: rating1 == null ? this.rating1 : rating1(),
        rating2: rating2 == null ? this.rating2 : rating2(),
        exam: exam == null ? this.exam : exam(),
        credits: credits ?? this.credits,
      );

  Map<String, Object?> toJson() => {
        'semester': semester,
        'position': position,
        'name': name,
        'r1': rating1,
        'r2': rating2,
        'exam': exam,
        'credits': credits,
      };

  static Subject fromJson(Map<String, Object?> json) => Subject(
        semester: (json['semester']! as num).toInt(),
        position: (json['position']! as num).toInt(),
        name: json['name'] as String? ?? '',
        rating1: (json['r1'] as num?)?.toDouble(),
        rating2: (json['r2'] as num?)?.toDouble(),
        exam: (json['exam'] as num?)?.toDouble(),
        credits: (json['credits'] as num?)?.toDouble() ?? kDefaultCredits,
      );

  /// The 64 empty subjects of a new study record.
  static List<Subject> blankSet() => [
        for (var s = 1; s <= kSemesterCount; s++)
          for (var p = 1; p <= kSubjectsPerSemester; p++) Subject(semester: s, position: p),
      ];
}

/// One full course of study (8 semesters). A student can start a new one
/// without losing the earlier ones.
class StudyRecord {
  const StudyRecord({
    required this.id,
    required this.title,
    required this.currentSemester,
    required this.createdAt,
    this.goalGpa,
  });

  final int id;
  final String title;
  final int currentSemester;
  final DateTime createdAt;
  final double? goalGpa;
}

class UserAccount {
  const UserAccount({
    required this.id,
    required this.username,
    this.fullName = '',
    this.university = '',
    this.faculty = '',
    this.specialty = '',
    this.biometricEnabled = false,
    this.activeRecordId,
  });

  final int id;
  final String username;
  final String fullName;
  final String university;
  final String faculty;
  final String specialty;
  final bool biometricEnabled;
  final int? activeRecordId;

  String get displayName => fullName.trim().isEmpty ? username : fullName.trim();

  UserAccount copyWith({
    String? fullName,
    String? university,
    String? faculty,
    String? specialty,
    bool? biometricEnabled,
    int? activeRecordId,
  }) =>
      UserAccount(
        id: id,
        username: username,
        fullName: fullName ?? this.fullName,
        university: university ?? this.university,
        faculty: faculty ?? this.faculty,
        specialty: specialty ?? this.specialty,
        biometricEnabled: biometricEnabled ?? this.biometricEnabled,
        activeRecordId: activeRecordId ?? this.activeRecordId,
      );
}
