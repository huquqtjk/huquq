import '../core/l10n/l10n.dart';
import '../domain/gpa_engine.dart';
import '../domain/grading.dart';
import '../domain/models.dart';
import '../state/study_controller.dart';

enum ReportKind {
  /// Final scores, letters and credits only.
  transcript,

  /// Everything, with ratings and exam scores.
  full,

  /// One semester.
  semester,
}

/// Everything that a document needs, frozen at the moment of export.
class ReportData {
  ReportData({
    required this.kind,
    required this.l10n,
    required this.account,
    required this.record,
    required this.scheme,
    required this.results,
    required this.createdAt,
    this.semester,
  }) : engine = GpaEngine(scheme);

  factory ReportData.of(
    ReportKind kind, {
    required StudyController study,
    required UserAccount account,
    required L10n l10n,
    required DateTime now,
    int? semester,
  }) =>
      ReportData(
        kind: kind,
        l10n: l10n,
        account: account,
        record: study.record,
        scheme: study.scheme,
        results: study.results,
        createdAt: now,
        semester: semester,
      );

  final ReportKind kind;
  final L10n l10n;
  final UserAccount account;
  final StudyRecord record;
  final GradingScheme scheme;
  final GpaEngine engine;
  final List<SubjectResult> results;
  final DateTime createdAt;
  final int? semester;

  /// Semesters that the document lists. A transcript skips empty ones.
  List<int> get semesters {
    if (semester != null) return [semester!];
    final all = [for (var n = 1; n <= kSemesterCount; n++) n];
    if (kind == ReportKind.full) return all;
    final filled = all.where((n) => resultsOf(n).any((r) => r.isComplete)).toList();
    return filled;
  }

  List<SubjectResult> resultsOf(int n) =>
      results.where((r) => r.subject.semester == n).toList(growable: false);

  /// Rows of a semester table. A transcript lists finished subjects only.
  List<SubjectResult> rowsOf(int n) => kind == ReportKind.transcript
      ? resultsOf(n).where((r) => r.isComplete).toList(growable: false)
      : resultsOf(n);

  GpaSummary summaryOf(int n) => engine.summarizeResults(resultsOf(n));
  GpaSummary get overall => engine.summarizeResults(results);

  String get title => switch (kind) {
        ReportKind.transcript => l10n('report.transcript'),
        ReportKind.full => l10n('report.full'),
        ReportKind.semester => l10n('report.semester', [semester]),
      };

  String nameOf(Subject s) =>
      s.name.trim().isEmpty ? l10n('subject.untitled', [s.position]) : s.name.trim();

  String statusOf(SubjectResult r) => l10n(switch (r.status) {
        SubjectStatus.passed => 'status.passed',
        SubjectStatus.failed => 'status.failed',
        SubjectStatus.inProgress => 'status.inProgress',
        SubjectStatus.empty => 'status.empty',
      });

  /// Name, university and so on; blank fields are left out.
  List<(String, String)> get personLines => [
        (l10n('profile.fullName'), account.displayName),
        if (account.university.isNotEmpty) (l10n('profile.university'), account.university),
        if (account.faculty.isNotEmpty) (l10n('profile.faculty'), account.faculty),
        if (account.specialty.isNotEmpty) (l10n('profile.specialty'), account.specialty),
        (l10n('records.name'), record.title),
        (
          l10n('settings.currentSemester'),
          '${record.currentSemester} (${l10n('home.course', [
                courseOfSemester(record.currentSemester),
              ])})',
        ),
      ];

  /// `MyGPA_Transcript_2026-12-21`, in Latin letters so that every phone and
  /// messenger keeps the name.
  String fileName(String date) => switch (kind) {
        ReportKind.transcript => 'MyGPA_Transcript_$date',
        ReportKind.full => 'MyGPA_Report_$date',
        ReportKind.semester => 'MyGPA_Semester${semester}_$date',
      };
}
