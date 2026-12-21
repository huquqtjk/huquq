import 'package:flutter/material.dart';

import '../../core/l10n/l10n.dart';
import '../../core/theme/app_colors.dart';
import '../../data/auth_repository.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';
import '../widgets/fields.dart';
import 'auth_screen.dart';

class SecurityScreen extends StatelessWidget {
  const SecurityScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final app = context.app;
    return Scaffold(
      appBar: AppBar(title: Text(context.t('security.title'))),
      body: PageList(
        children: [
          PanelGroup(
            children: [
              SwitchListTile(
                secondary: const Icon(Icons.fingerprint),
                title: Text(context.t('security.biometric')),
                subtitle: Text(
                  context.t(
                    app.biometricsAvailable
                        ? 'security.biometricAbout'
                        : 'security.biometricMissing',
                  ),
                ),
                value: app.account.biometricEnabled,
                onChanged: app.biometricsAvailable || app.account.biometricEnabled
                    ? (on) async {
                        final ok = await context.readApp.setBiometrics(on);
                        if (!ok && context.mounted) {
                          showMessage(context, context.t('security.biometricFailed'));
                        }
                      }
                    : null,
              ),
              ListTile(
                leading: const Icon(Icons.timer_outlined),
                title: Text(context.t('security.autoLock')),
                trailing: DropdownButtonHideUnderline(
                  child: DropdownButton<int>(
                    value: app.autoLockSeconds,
                    borderRadius: BorderRadius.circular(12),
                    items: [
                      for (final (seconds, key) in const [
                        (0, 'autoLock.now'),
                        (30, 'autoLock.30s'),
                        (120, 'autoLock.2m'),
                        (600, 'autoLock.10m'),
                        (-1, 'autoLock.never'),
                      ])
                        DropdownMenuItem(value: seconds, child: Text(context.t(key))),
                    ],
                    onChanged: (v) => app.setAutoLock(v!),
                  ),
                ),
              ),
              ListTile(
                leading: const Icon(Icons.lock_outline),
                title: Text(context.t('security.lockNow')),
                onTap: app.lockNow,
              ),
              ListTile(
                leading: const Icon(Icons.password),
                title: Text(context.t('security.changePassword')),
                trailing: const Icon(Icons.chevron_right),
                onTap: () async {
                  final done = await showFormSheet<bool>(context, (_) => const _ChangePassword());
                  if (done == true && context.mounted) {
                    showMessage(context, context.t('security.changed'));
                  }
                },
              ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            context.t(app.isEncrypted ? 'security.note' : 'security.noteWeb'),
            style: Theme.of(context).textTheme.bodySmall),
          const SizedBox(height: 28),
          TextButton.icon(
            style: TextButton.styleFrom(foregroundColor: context.colors.red),
            onPressed: () => showFormSheet<void>(context, (_) => const _DeleteAccount()),
            icon: const Icon(Icons.delete_outline),
            label: Text(context.t('security.delete')),
          ),
        ],
      ),
    );
  }
}

class _ChangePassword extends StatefulWidget {
  const _ChangePassword();

  @override
  State<_ChangePassword> createState() => _ChangePasswordState();
}

class _ChangePasswordState extends State<_ChangePassword> {
  final _current = TextEditingController();
  final _next = TextEditingController();
  final _repeat = TextEditingController();
  String? _currentError, _nextError, _repeatError;
  bool _busy = false;

  @override
  void dispose() {
    _current.dispose();
    _next.dispose();
    _repeat.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy) return;
    setState(() {
      _currentError = _nextError = _repeatError = null;
      if (_next.text != _repeat.text) _repeatError = context.t('auth.mismatch');
    });
    if (_repeatError != null) return;
    setState(() => _busy = true);
    try {
      await context.readApp.changePassword(_current.text, _next.text);
      if (mounted) Navigator.pop(context, true);
    } on AuthException catch (e) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        if (e.problem == AuthProblem.passwordTooShort) {
          _nextError = authProblemText(context, e);
        } else {
          _currentError = context.t('auth.wrongPassword');
        }
      });
    }
  }

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            context.t('security.changePassword'),
            style: Theme.of(context).textTheme.headlineSmall,
          ),
          const SizedBox(height: 16),
          PasswordField(
            controller: _current,
            label: context.t('security.currentPassword'),
            error: _currentError,
          ),
          const SizedBox(height: 12),
          PasswordField(
            controller: _next,
            label: context.t('security.newPassword'),
            error: _nextError,
            isNew: true,
          ),
          const SizedBox(height: 12),
          PasswordField(
            controller: _repeat,
            label: context.t('auth.repeat'),
            error: _repeatError,
            isNew: true,
            action: TextInputAction.done,
            onSubmitted: _submit,
          ),
          const SizedBox(height: 16),
          FilledButton(
            onPressed: _busy ? null : _submit,
            child: Text(context.t('security.changePassword')),
          ),
        ],
      );
}

class _DeleteAccount extends StatefulWidget {
  const _DeleteAccount();

  @override
  State<_DeleteAccount> createState() => _DeleteAccountState();
}

class _DeleteAccountState extends State<_DeleteAccount> {
  final _password = TextEditingController();
  String? _error;
  bool _busy = false;

  @override
  void dispose() {
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_busy) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await context.readApp.deleteAccount(_password.text);
    } on AuthException {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = context.t('auth.wrongPassword');
      });
    }
  }

  @override
  Widget build(BuildContext context) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        mainAxisSize: MainAxisSize.min,
        children: [
          Text(
            context.t('security.delete'),
            style: Theme.of(context).textTheme.headlineSmall,
          ),
          const SizedBox(height: 8),
          Text(context.t('security.deleteText')),
          const SizedBox(height: 16),
          PasswordField(
            controller: _password,
            label: context.t('auth.password'),
            error: _error,
            action: TextInputAction.done,
            onSubmitted: _submit,
          ),
          const SizedBox(height: 16),
          FilledButton(
            style: FilledButton.styleFrom(
              backgroundColor: context.colors.red,
              foregroundColor: Theme.of(context).colorScheme.onError,
            ),
            onPressed: _busy ? null : _submit,
            child: Text(context.t('security.deleteYes')),
          ),
        ],
      );
}
