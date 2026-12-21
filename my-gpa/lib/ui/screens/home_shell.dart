import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../state/scopes.dart';
import '../../state/study_controller.dart';
import '../widgets/common.dart';
import 'dashboard_screen.dart';
import 'semesters_screen.dart';
import 'settings_screen.dart';
import 'stats_screen.dart';
import 'tools_screen.dart';

/// The five main sections.
class HomeShell extends StatefulWidget {
  const HomeShell({super.key});

  @override
  State<HomeShell> createState() => _HomeShellState();
}

class _HomeShellState extends State<HomeShell> {
  int _tab = 0;
  SaveState _lastSave = SaveState.saved;

  @override
  Widget build(BuildContext context) {
    final save = context.study.saveState;
    if (save == SaveState.failed && _lastSave != SaveState.failed) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        if (!mounted) return;
        showMessage(
          this.context,
          this.context.t('save.failed'),
          action: this.context.t('common.retry'),
          onAction: this.context.readStudy.retrySave,
        );
      });
    }
    _lastSave = save;
    return PopScope(
      canPop: _tab == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop) setState(() => _tab = 0);
      },
      child: Scaffold(
        body: IndexedStack(
          index: _tab,
          children: [
            DashboardScreen(onOpenTab: (tab) => setState(() => _tab = tab)),
            const SemestersScreen(),
            const StatsScreen(),
            const ToolsScreen(),
            const SettingsScreen(),
          ],
        ),
        bottomNavigationBar: NavigationBar(
          selectedIndex: _tab,
          onDestinationSelected: (tab) => setState(() => _tab = tab),
          destinations: [
            NavigationDestination(
              icon: const Icon(Icons.home_outlined),
              selectedIcon: const Icon(Icons.home),
              label: context.t('tab.home'),
            ),
            NavigationDestination(
              icon: const Icon(Icons.menu_book_outlined),
              selectedIcon: const Icon(Icons.menu_book),
              label: context.t('tab.semesters'),
            ),
            NavigationDestination(
              icon: const Icon(Icons.insights_outlined),
              selectedIcon: const Icon(Icons.insights),
              label: context.t('tab.stats'),
            ),
            NavigationDestination(
              icon: const Icon(Icons.calculate_outlined),
              selectedIcon: const Icon(Icons.calculate),
              label: context.t('tab.tools'),
            ),
            NavigationDestination(
              icon: const Icon(Icons.settings_outlined),
              selectedIcon: const Icon(Icons.settings),
              label: context.t('tab.settings'),
            ),
          ],
        ),
      ),
    );
  }
}
