// TJ MEDICAL — National Digital Health System (prototype)
// Developer & Project Initiator: Lakimov Abdurahmon
import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';

import 'l10n.dart';
import 'services/reminders.dart';
import 'services/session.dart';
import 'ui/screens/auth_screens.dart';
import 'ui/screens/common_screens.dart';
import 'ui/screens/doctor_screens.dart';
import 'ui/screens/patient_screens.dart';
import 'ui/theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await L10n.instance.load();
  await ReminderNotifications.instance.init();
  final session = Session();
  runApp(TjMedicalApp(session: session));
  await session.start();
}

class TjMedicalApp extends StatelessWidget {
  const TjMedicalApp({super.key, required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([session, L10n.instance]),
      builder: (context, _) {
        // Material widgets have no Tajik locale; Russian is used for their built-in labels while
        // every app string comes from the TJ/RU/EN dictionaries.
        final materialLocale = L10n.instance.lang == 'en' ? const Locale('en') : const Locale('ru');
        return MaterialApp(
          title: 'TJ MEDICAL',
          debugShowCheckedModeBanner: false,
          theme: buildTheme(),
          locale: materialLocale,
          supportedLocales: const [Locale('ru'), Locale('en')],
          localizationsDelegates: const [
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          home: _home(),
        );
      },
    );
  }

  Widget _home() {
    switch (session.phase) {
      case Phase.loading:
        return const Scaffold(body: Center(child: CircularProgressIndicator()));
      case Phase.signedOut:
        return LoginScreen(session: session);
      case Phase.locked:
        return LockScreen(session: session);
      case Phase.signedIn:
        if (session.role == 'citizen') return PatientShell(session: session);
        if (session.role == 'doctor') return DoctorShell(session: session);
        return AdminInfoScreen(session: session);
    }
  }
}
