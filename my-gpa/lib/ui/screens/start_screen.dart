import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';

/// Shown while the database opens, and when it cannot be opened.
class StartScreen extends StatelessWidget {
  const StartScreen({super.key, this.failed = false});

  final bool failed;

  @override
  Widget build(BuildContext context) => Scaffold(
        backgroundColor: failed ? null : Navy.deep,
        body: SafeArea(
          child: Center(
            child: failed ? const _Failure() : const Emblem(size: 128),
          ),
        ),
      );
}

/// The app icon.
class Emblem extends StatelessWidget {
  const Emblem({super.key, required this.size});

  final double size;

  @override
  Widget build(BuildContext context) => ClipRRect(
        borderRadius: BorderRadius.circular(size * .22),
        child: Image.asset(
          'assets/images/emblem.png',
          width: size,
          height: size,
          semanticLabel: 'MY GPA',
        ),
      );
}

class _Failure extends StatelessWidget {
  const _Failure();

  @override
  Widget build(BuildContext context) => SingleChildScrollView(
        padding: const EdgeInsets.all(24),
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 440),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Icon(Icons.storage_rounded, size: 44, color: context.colors.red),
              const SizedBox(height: 16),
              Text(
                context.t('boot.failedTitle'),
                style: Theme.of(context).textTheme.headlineMedium,
                textAlign: TextAlign.center,
              ),
              const SizedBox(height: 8),
              Text(context.t('boot.failedText'), textAlign: TextAlign.center),
              const SizedBox(height: 24),
              FilledButton(
                onPressed: context.readApp.retryBoot,
                child: Text(context.t('common.retry')),
              ),
              const SizedBox(height: 10),
              OutlinedButton(
                onPressed: () async {
                  final app = context.readApp;
                  final yes = await confirm(
                    context,
                    title: context.t('boot.freshTitle'),
                    text: context.t('boot.freshText'),
                    yes: context.t('boot.freshYes'),
                    destructive: true,
                  );
                  if (yes) await app.startFresh();
                },
                child: Text(context.t('boot.freshYes')),
              ),
            ],
          ),
        ),
      );
}
