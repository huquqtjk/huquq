import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'core/l10n/framework_localizations.dart';
import 'core/l10n/l10n.dart';
import 'core/theme/app_theme.dart';
import 'state/app_controller.dart';
import 'state/scopes.dart';
import 'ui/screens/auth_screen.dart';
import 'ui/screens/home_shell.dart';
import 'ui/screens/lock_screen.dart';
import 'ui/screens/start_screen.dart';

class MyGpaApp extends StatefulWidget {
  const MyGpaApp({super.key, required this.controller});

  final AppController controller;

  @override
  State<MyGpaApp> createState() => _MyGpaAppState();
}

class _MyGpaAppState extends State<MyGpaApp> {
  final GlobalKey<NavigatorState> _navigator = GlobalKey<NavigatorState>();
  late AppStage _stage;
  Route<void>? _lockRoute;

  @override
  void initState() {
    super.initState();
    _stage = widget.controller.stage;
    widget.controller.addListener(_follow);
  }

  @override
  void dispose() {
    widget.controller.removeListener(_follow);
    super.dispose();
  }

  /// Keeps the open pages in step with the session: signing out closes them,
  /// and the lock covers them without losing the place.
  void _follow() {
    final app = widget.controller;
    final navigator = _navigator.currentState;
    if (navigator == null) return;
    if (app.stage != _stage) {
      _stage = app.stage;
      if (_stage != AppStage.signedIn) {
        _lockRoute = null;
        navigator.popUntil((route) => route.isFirst);
      }
    }
    if (app.locked && _lockRoute == null) {
      final route = PageRouteBuilder<void>(
        pageBuilder: (_, _, _) => const LockScreen(),
        transitionDuration: Duration.zero,
      );
      _lockRoute = route;
      navigator.push(route);
    } else if (!app.locked && _lockRoute != null) {
      final route = _lockRoute!;
      _lockRoute = null;
      if (route.isActive) navigator.removeRoute(route);
    }
  }

  @override
  Widget build(BuildContext context) => AppScope(
    notifier: widget.controller,
    child: StudyScope(
      notifier: widget.controller.study,
      child: Builder(
        builder: (context) {
          final app = context.app;
          return MaterialApp(
            navigatorKey: _navigator,
            title: 'MY GPA',
            debugShowCheckedModeBanner: false,
            theme: buildTheme(Brightness.light),
            darkTheme: buildTheme(Brightness.dark),
            themeMode: app.themeMode,
            locale: app.locale,
            supportedLocales: L10n.supported,
            localizationsDelegates: const [
              L10n.delegate,
              ...tajikFrameworkDelegates,
              GlobalMaterialLocalizations.delegate,
              GlobalWidgetsLocalizations.delegate,
              GlobalCupertinoLocalizations.delegate,
            ],
            // Pages without an app bar need the bar colors too.
            builder: (context, child) => AnnotatedRegion<SystemUiOverlayStyle>(
              value: systemBars(Theme.of(context).brightness),
              child: child!,
            ),
            home: AnimatedSwitcher(
              duration: const Duration(milliseconds: 250),
              child: switch (app.stage) {
                AppStage.booting => const StartScreen(key: ValueKey('booting')),
                AppStage.failed => const StartScreen(key: ValueKey('failed'), failed: true),
                AppStage.signedOut => const AuthScreen(key: ValueKey('auth')),
                AppStage.signedIn => const HomeShell(key: ValueKey('home')),
              },
            ),
          );
        },
      ),
    ),
  );
}
