import 'package:flutter/foundation.dart';

import '../data/study_repository.dart';
import '../domain/gpa_engine.dart';
import '../domain/grading.dart';
import '../domain/models.dart';

enum SaveState { saved, saving, failed }

/// The open study record with every number derived from it.
///
/// Each change is shown at once and written to SQLite right away; there is no
/// "save" button that could be forgotten.
class StudyController extends ChangeNotifier {
  StudyRepository? _repository;
  int? _userId;

  StudyRecord? _record;
  List<StudyRecord> _records = const [];
  List<Subject> _subjects = Subject.blankSet();
  GradingScheme _scheme = const GradingScheme();

  late GpaEngine _engine = GpaEngine(_scheme);
  List<SubjectResult> _results = const [];
  Map<int, GpaSummary> _semesters = const {};
  late GpaSummary _overall;

  SaveState _saveState = SaveState.saved;
  Future<void> _queue = Future<void>.value();
  int _pending = 0;

  StudyController() {
    _recalculate();
  }

  bool get isLoaded => _record != null;

  /// Never null, so that screens which fade out during sign-out stay valid.
  StudyRecord get record => _record ?? _none;
  static final StudyRecord _none = StudyRecord(
    id: -1,
    title: '',
    currentSemester: 1,
    createdAt: DateTime.fromMillisecondsSinceEpoch(0),
  );
  List<StudyRecord> get records => _records;
  GradingScheme get scheme => _scheme;
  GpaEngine get engine => _engine;
  List<Subject> get subjects => _subjects;
  GpaSummary get overall => _overall;
  SaveState get saveState => _saveState;
  int get currentSemester => _record?.currentSemester ?? 1;

  GpaSummary semester(int number) => _semesters[number]!;

  List<SubjectResult> semesterResults(int number) =>
      _results.where((r) => r.subject.semester == number).toList(growable: false);

  SubjectResult result(int semester, int position) => _results[_index(semester, position)];

  Subject subject(int semester, int position) => _subjects[_index(semester, position)];

  List<SubjectResult> get results => _results;

  /// Subjects of the semesters up to the current one that still need scores.
  List<SubjectResult> get missing => _results
      .where((r) => r.subject.semester <= currentSemester && !r.isComplete)
      .toList(growable: false);

  Forecast? get forecast => _engine.forecast(_subjects);

  GoalPlan? get goalPlan {
    final goal = _record?.goalGpa;
    return goal == null ? null : _engine.planGoal(_subjects, goal);
  }

  static int _index(int semester, int position) =>
      (semester - 1) * kSubjectsPerSemester + (position - 1);

  // --- loading -------------------------------------------------------------

  Future<void> load(StudyRepository repository, UserAccount user) async {
    final records = await repository.records(user.id);
    final active = records.firstWhere(
      (r) => r.id == user.activeRecordId,
      orElse: () => records.first,
    );
    final scheme = await repository.gradingScheme(user.id);
    final subjects = await repository.subjects(active.id);
    _repository = repository;
    _userId = user.id;
    _records = records;
    _record = active;
    _scheme = scheme;
    _subjects = subjects;
    _saveState = SaveState.saved;
    _recalculate();
    notifyListeners();
  }

  Future<void> clear() async {
    await flush();
    _repository = null;
    _userId = null;
    _record = null;
    _records = const [];
    _subjects = Subject.blankSet();
    _scheme = const GradingScheme();
    _recalculate();
    notifyListeners();
  }

  void _recalculate() {
    _engine = GpaEngine(_scheme);
    _results = _subjects.map(_engine.evaluate).toList(growable: false);
    _semesters = {
      for (var n = 1; n <= kSemesterCount; n++) n: _engine.summarizeResults(semesterResults(n)),
    };
    _overall = _engine.summarizeResults(_results);
  }

  // --- editing -------------------------------------------------------------

  void updateSubject(Subject s) {
    final next = [..._subjects];
    next[_index(s.semester, s.position)] = s;
    _subjects = next;
    _recalculate();
    final recordId = record.id;
    _write((repo) => repo.saveSubject(recordId, s));
    notifyListeners();
  }

  /// Clears the subject and returns its previous state, for "undo".
  Subject resetSubject(int semester, int position) {
    final before = subject(semester, position);
    updateSubject(Subject(id: before.id, semester: semester, position: position));
    return before;
  }

  void setCurrentSemester(int semester) {
    _replaceRecord(currentSemester: semester);
    final id = record.id;
    _write((repo) => repo.updateRecord(id, currentSemester: semester));
    notifyListeners();
  }

  void setGoal(double? goal) {
    _replaceRecord(goal: () => goal);
    final id = record.id;
    _write((repo) => repo.updateRecord(id, goalGpa: () => goal));
    notifyListeners();
  }

  void saveScheme(GradingScheme scheme) {
    assert(scheme.validate().isEmpty);
    _scheme = scheme;
    _recalculate();
    final userId = _userId!;
    _write((repo) => repo.saveGradingScheme(userId, scheme));
    notifyListeners();
  }

  void renameRecord(int recordId, String title) {
    _records = [for (final r in _records) r.id == recordId ? _copy(r, title: title) : r];
    _record = _records.firstWhere((r) => r.id == record.id);
    _write((repo) => repo.updateRecord(recordId, title: title));
    notifyListeners();
  }

  /// Starts a new course of study. Earlier records stay in the archive.
  Future<void> startNewRecord(String title) async {
    await flush();
    final repo = _repository!, userId = _userId!;
    final id = await repo.createRecord(userId, title);
    await _open(repo, userId, id);
  }

  Future<void> openRecord(int recordId) async {
    await flush();
    final repo = _repository!, userId = _userId!;
    await repo.setActiveRecord(userId, recordId);
    await _open(repo, userId, recordId);
  }

  Future<void> deleteRecord(int recordId) async {
    assert(recordId != record.id);
    await flush();
    await _repository!.deleteRecord(recordId);
    _records = _records.where((r) => r.id != recordId).toList();
    notifyListeners();
  }

  Future<List<Subject>> subjectsOf(int recordId) => _repository!.subjects(recordId);

  Future<void> _open(StudyRepository repo, int userId, int recordId) async {
    _records = await repo.records(userId);
    _record = _records.firstWhere((r) => r.id == recordId);
    _subjects = await repo.subjects(recordId);
    _recalculate();
    notifyListeners();
  }

  void _replaceRecord({int? currentSemester, double? Function()? goal}) {
    final next = _copy(record, currentSemester: currentSemester, goal: goal);
    _records = [for (final r in _records) r.id == next.id ? next : r];
    _record = next;
  }

  static StudyRecord _copy(
    StudyRecord r, {
    String? title,
    int? currentSemester,
    double? Function()? goal,
  }) => StudyRecord(
    id: r.id,
    title: title ?? r.title,
    currentSemester: currentSemester ?? r.currentSemester,
    goalGpa: goal == null ? r.goalGpa : goal(),
    createdAt: r.createdAt,
  );

  // --- autosave ------------------------------------------------------------

  /// Writes run one after another, in the order in which they were typed.
  void _write(Future<void> Function(StudyRepository repo) action) {
    final repo = _repository;
    if (repo == null) return;
    _pending++;
    _saveState = SaveState.saving;
    _queue = _queue
        .then((_) => action(repo))
        .then<void>(
          (_) => _finished(ok: true),
          onError: (Object error, StackTrace stack) {
            FlutterError.reportError(
              FlutterErrorDetails(exception: error, stack: stack, library: 'autosave'),
            );
            _finished(ok: false);
          },
        );
  }

  void _finished({required bool ok}) {
    _pending--;
    if (_disposed) return;
    if (!ok) {
      _saveState = SaveState.failed;
    } else if (_pending == 0 && _saveState != SaveState.failed) {
      _saveState = SaveState.saved;
    }
    notifyListeners();
  }

  bool _disposed = false;

  @override
  void dispose() {
    _disposed = true;
    super.dispose();
  }

  /// Completes when every change so far is stored.
  Future<void> flush() => _queue;

  /// Writes the whole open record again after a failed save.
  Future<void> retrySave() async {
    _saveState = SaveState.saving;
    final id = record.id;
    final copy = [..._subjects];
    _write((repo) async {
      for (final s in copy) {
        await repo.saveSubject(id, s);
      }
    });
    notifyListeners();
    await flush();
  }
}
