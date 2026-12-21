import 'package:flutter/widgets.dart';

import 'app_controller.dart';
import 'study_controller.dart';

/// Gives the widget tree access to the controllers. Widgets that call `of`
/// rebuild when something changes; `read` only fetches the controller.
class AppScope extends InheritedNotifier<AppController> {
  const AppScope({super.key, required AppController super.notifier, required super.child});

  static AppController of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AppScope>()!.notifier!;

  static AppController read(BuildContext context) =>
      context.getInheritedWidgetOfExactType<AppScope>()!.notifier!;
}

class StudyScope extends InheritedNotifier<StudyController> {
  const StudyScope({super.key, required StudyController super.notifier, required super.child});

  static StudyController of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<StudyScope>()!.notifier!;

  static StudyController read(BuildContext context) =>
      context.getInheritedWidgetOfExactType<StudyScope>()!.notifier!;
}

extension ScopeContext on BuildContext {
  /// Rebuilds the caller on every change.
  AppController get app => AppScope.of(this);
  StudyController get study => StudyScope.of(this);

  /// For callbacks: no rebuild.
  AppController get readApp => AppScope.read(this);
  StudyController get readStudy => StudyScope.read(this);
}
