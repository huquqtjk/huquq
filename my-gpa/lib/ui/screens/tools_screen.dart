import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../widgets/common.dart';
import 'backup_screen.dart';
import 'calculator_screen.dart';
import 'goals_screen.dart';
import 'reports_screen.dart';
import 'what_if_screen.dart';

class ToolsScreen extends StatelessWidget {
  const ToolsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    Widget tool(IconData icon, String key, Widget page) => ListTile(
          contentPadding: const EdgeInsets.fromLTRB(16, 8, 12, 8),
          leading: Icon(icon, color: context.colors.teal, size: 28),
          title: Text(context.t('$key.title')),
          subtitle: Text(context.t('$key.about')),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => pushPage(context, page),
        );
    return Scaffold(
      appBar: AppBar(title: Text(context.t('tab.tools'))),
      body: PageList(
        children: [
          PanelGroup(
            children: [
              tool(Icons.calculate_outlined, 'calc', const CalculatorScreen()),
              tool(Icons.alt_route, 'whatif', const WhatIfScreen()),
              tool(Icons.flag_outlined, 'goal', const GoalsScreen()),
            ],
          ),
          const SizedBox(height: 14),
          PanelGroup(
            children: [
              tool(Icons.description_outlined, 'reports', const ReportsScreen()),
              tool(Icons.shield_outlined, 'backup', const BackupScreen()),
            ],
          ),
        ],
      ),
    );
  }
}
