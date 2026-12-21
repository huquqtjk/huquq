import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../domain/models.dart';
import '../../reports/report_model.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import 'profile_screen.dart';
import 'report_preview_screen.dart';

class ReportsScreen extends StatelessWidget {
  const ReportsScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final account = context.app.account;
    Widget item(IconData icon, String title, String about, ReportKind kind) => ListTile(
          contentPadding: const EdgeInsets.fromLTRB(16, 8, 12, 8),
          leading: Icon(icon, color: context.colors.teal, size: 28),
          title: Text(title),
          subtitle: Text(about),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => pushPage(context, ReportPreviewScreen(kind: kind)),
        );
    return Scaffold(
      appBar: AppBar(title: Text(context.t('reports.title'))),
      body: PageList(
        children: [
          PanelGroup(
            children: [
              item(
                Icons.workspace_premium_outlined,
                context.t('report.transcript'),
                context.t('report.transcriptAbout'),
                ReportKind.transcript,
              ),
              item(
                Icons.description_outlined,
                context.t('report.full'),
                context.t('report.fullAbout'),
                ReportKind.full,
              ),
            ],
          ),
          if (account.university.isEmpty) ...[
            const SizedBox(height: 12),
            EmptyNote(
              icon: Icons.badge_outlined,
              text: context.t('report.addProfile'),
              action: context.t('profile.title'),
              onAction: () => pushPage(context, const ProfileScreen()),
            ),
          ],
          SectionHeader(context.t('report.bySemester')),
          PanelGroup(
            children: [
              for (var n = 1; n <= kSemesterCount; n++)
                ListTile(
                  title: Text(context.t('semester.n', [n])),
                  subtitle: Text(
                    context.t('semester.passedOf', [
                      context.study.semester(n).passed,
                      kSubjectsPerSemester,
                    ]),
                  ),
                  trailing: const Icon(Icons.chevron_right),
                  onTap: () => pushPage(
                    context,
                    ReportPreviewScreen(kind: ReportKind.semester, semester: n),
                  ),
                ),
            ],
          ),
        ],
      ),
    );
  }
}
