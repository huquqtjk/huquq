import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../state/scopes.dart';
import '../widgets/fields.dart';
import 'start_screen.dart';

/// Covers the app until the student proves who they are.
class LockScreen extends StatefulWidget {
  const LockScreen({super.key});

  @override
  State<LockScreen> createState() => _LockScreenState();
}

class _LockScreenState extends State<LockScreen> {
  final _password = TextEditingController();
  bool _busy = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted && context.readApp.account.biometricEnabled) _biometric();
    });
  }

  @override
  void dispose() {
    _password.dispose();
    super.dispose();
  }

  Future<void> _biometric() async {
    if (_busy) return;
    setState(() => _busy = true);
    await context.readApp.unlockWithBiometrics();
    if (mounted) setState(() => _busy = false);
  }

  Future<void> _submit() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    final ok = await context.readApp.unlockWithPassword(_password.text);
    if (!mounted) return;
    setState(() {
      _busy = false;
      if (!ok) _error = context.t('auth.wrongPassword');
    });
  }

  @override
  Widget build(BuildContext context) {
    final app = context.app;
    final text = Theme.of(context).textTheme;
    return PopScope(
      canPop: false,
      child: Scaffold(
        backgroundColor: context.colors.background,
        body: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              padding: const EdgeInsets.all(24),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 400),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    const Center(child: Emblem(size: 96)),
                    const SizedBox(height: 20),
                    Text(
                      context.t('lock.title'),
                      textAlign: TextAlign.center,
                      style: text.headlineMedium,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      app.account.displayName,
                      textAlign: TextAlign.center,
                      style: text.bodySmall,
                    ),
                    const SizedBox(height: 22),
                    PasswordField(
                      key: const ValueKey('unlock-password'),
                      controller: _password,
                      label: context.t('auth.password'),
                      error: _error,
                      action: TextInputAction.done,
                      onSubmitted: _submit,
                    ),
                    const SizedBox(height: 14),
                    FilledButton(
                      onPressed: _busy ? null : _submit,
                      child: Text(context.t('lock.unlock')),
                    ),
                    if (app.account.biometricEnabled) ...[
                      const SizedBox(height: 10),
                      OutlinedButton.icon(
                        onPressed: _busy ? null : _biometric,
                        icon: const Icon(Icons.fingerprint),
                        label: Text(context.t('auth.biometric')),
                      ),
                    ],
                    const SizedBox(height: 6),
                    TextButton(
                      onPressed: _busy ? null : app.signOut,
                      child: Text(context.t('settings.signOut')),
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
