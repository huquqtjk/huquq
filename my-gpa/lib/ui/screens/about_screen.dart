import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../widgets/common.dart';
import 'start_screen.dart';

const String appVersion = '1.0.0';

class AboutScreen extends StatelessWidget {
  const AboutScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    Widget part(String key) => Padding(
          padding: const EdgeInsets.only(bottom: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(context.t('$key.title'), style: text.titleMedium),
              const SizedBox(height: 4),
              Text(context.t('$key.text')),
            ],
          ),
        );
    return Scaffold(
      appBar: AppBar(title: Text(context.t('about.title'))),
      body: PageList(
        children: [
          const SizedBox(height: 8),
          const Center(child: Emblem(size: 104)),
          const SizedBox(height: 12),
          Text(
            context.t('about.version', [appVersion]),
            textAlign: TextAlign.center,
            style: text.bodySmall,
          ),
          const SizedBox(height: 24),
          part('about.offline'),
          part('about.gpa'),
          part('about.scale'),
          part('about.unofficial'),
          OutlinedButton(
            onPressed: () => showLicensePage(
              context: context,
              applicationName: 'MY GPA',
              applicationVersion: appVersion,
              applicationIcon: const Padding(
                padding: EdgeInsets.all(12),
                child: Emblem(size: 72),
              ),
            ),
            child: Text(context.t('about.licenses')),
          ),
        ],
      ),
    );
  }
}
