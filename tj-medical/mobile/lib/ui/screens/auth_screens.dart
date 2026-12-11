import 'package:flutter/material.dart';

import '../../api/api_client.dart';
import '../../l10n.dart';
import '../../services/session.dart';
import '../theme.dart';
import '../widgets.dart';

class LanguageMenu extends StatelessWidget {
  const LanguageMenu({super.key, this.session});
  final Session? session;

  @override
  Widget build(BuildContext context) => PopupMenuButton<String>(
        tooltip: t('common.language'),
        icon: const Icon(Icons.language),
        onSelected: (c) {
          if (session != null) {
            session!.setLanguage(c);
          } else {
            L10n.instance.setLang(c);
          }
        },
        itemBuilder: (_) => L10n.languages.entries
            .map((e) => CheckedPopupMenuItem(value: e.key, checked: L10n.instance.lang == e.key, child: Text(e.value)))
            .toList(),
      );
}

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key, required this.session});
  final Session session;
  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  bool staff = false;
  final user = TextEditingController();
  final pass = TextEditingController();
  final code = TextEditingController();
  Json? step;
  bool busy = false;
  String? error;

  Future<void> _go(Future<void> Function() fn) async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await fn();
    } on ApiException catch (e) {
      error = e.message();
    } on NetworkException catch (e) {
      error = e.message();
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('TJ MEDICAL'), actions: const [LanguageMenu()]),
      body: SafeArea(
        child: ListView(padding: const EdgeInsets.all(20), children: [
          Center(child: ClipRRect(borderRadius: BorderRadius.circular(20), child: Image.asset('assets/brand/logo.png', width: 96, height: 96))),
          const SizedBox(height: 16),
          Text(t('auth.login_title'), textAlign: TextAlign.center, style: Theme.of(context).textTheme.headlineSmall?.copyWith(color: TjColors.navy, fontWeight: FontWeight.w700)),
          const SizedBox(height: 20),
          if (step == null) ...[
            SegmentedButton<bool>(
              segments: [ButtonSegment(value: false, label: Text(t('auth.citizen'))), ButtonSegment(value: true, label: Text(t('auth.staff')))],
              selected: {staff},
              onSelectionChanged: (s) => setState(() => staff = s.first),
            ),
            const SizedBox(height: 16),
            TextField(controller: user, keyboardType: staff ? TextInputType.text : TextInputType.phone, autofillHints: const [AutofillHints.username],
                decoration: InputDecoration(labelText: staff ? t('auth.username') : t('auth.phone'), hintText: staff ? null : '+992 90 000 00 00')),
            const SizedBox(height: 12),
            TextField(controller: pass, obscureText: true, autofillHints: const [AutofillHints.password], decoration: InputDecoration(labelText: t('auth.password'))),
            const SizedBox(height: 16),
            if (error != null) ...[Banner2(text: error!, icon: Icons.error_outline, color: TjColors.red, bg: TjColors.redSoft), const SizedBox(height: 12)],
            FilledButton(
              onPressed: busy ? null : () => _go(() async {
                    final s = await widget.session.login(user.text.trim(), pass.text, staff: staff);
                    setState(() => step = s);
                  }),
              child: busy ? const SizedBox(width: 20, height: 20, child: CircularProgressIndicator(strokeWidth: 2)) : Text(t('auth.continue')),
            ),
            TextButton(onPressed: () => Navigator.push(context, MaterialPageRoute(builder: (_) => RegisterScreen(session: widget.session))), child: Text(t('auth.no_account'))),
            const SizedBox(height: 8),
            Text(t('auth.separate_accounts'), textAlign: TextAlign.center, style: const TextStyle(color: TjColors.muted, fontSize: 12)),
          ] else ...[
            Banner2(text: t('auth.otp_sent', {'phone': step!['phone_hint'] ?? ''}), icon: Icons.sms_outlined),
            if (step!['dev_code'] != null) ...[
              const SizedBox(height: 8),
              Banner2(text: '${t('auth.dev_code')}: ${step!['dev_code']}', icon: Icons.warning_amber, color: TjColors.amber, bg: TjColors.amberSoft),
            ],
            const SizedBox(height: 12),
            TextField(controller: code, keyboardType: TextInputType.number, maxLength: 6, autofillHints: const [AutofillHints.oneTimeCode],
                textAlign: TextAlign.center, style: const TextStyle(fontSize: 24, letterSpacing: 8), decoration: InputDecoration(labelText: t('auth.otp'))),
            if (error != null) ...[Banner2(text: error!, icon: Icons.error_outline, color: TjColors.red, bg: TjColors.redSoft), const SizedBox(height: 12)],
            FilledButton(
              onPressed: busy ? null : () => _go(() async {
                    if (step!['phone_unverified'] == true) {
                      await widget.session.api.post('/auth/register/verify', {'challenge_id': step!['challenge_id'], 'code': code.text.trim()});
                      setState(() => step = null);
                      if (context.mounted) showInfo(context, t('auth.phone_verified'));
                      return;
                    }
                    await widget.session.verifyOtp(step!['challenge_id'] as String, code.text.trim());
                  }),
              child: Text(t('auth.confirm')),
            ),
            TextButton(onPressed: () => setState(() => step = null), child: Text(t('common.back'))),
          ],
        ]),
      ),
    );
  }
}

class RegisterScreen extends StatefulWidget {
  const RegisterScreen({super.key, required this.session});
  final Session session;
  @override
  State<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends State<RegisterScreen> {
  final f = <String, TextEditingController>{
    for (final k in ['last_name', 'first_name', 'patronymic', 'birth_date', 'phone', 'password']) k: TextEditingController()
  };
  String sex = 'female';
  bool consent = false;
  Json? step;
  final code = TextEditingController();
  bool done = false;
  String? error;
  bool busy = false;

  Future<void> _run(Future<void> Function() fn) async {
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await fn();
    } on ApiException catch (e) {
      error = e.message();
    } on NetworkException catch (e) {
      error = e.message();
    } finally {
      if (mounted) setState(() => busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: Text(t('reg.title'))),
      body: ListView(padding: const EdgeInsets.all(20), children: [
        if (done) ...[
          Banner2(text: t('reg.done'), icon: Icons.check_circle_outline, color: TjColors.green, bg: TjColors.greenSoft),
          const SizedBox(height: 12),
          for (final k in ['p.identity.step1', 'p.identity.step2', 'p.identity.step3']) Padding(padding: const EdgeInsets.only(bottom: 6), child: Text('• ${t(k)}')),
          const SizedBox(height: 12),
          FilledButton(onPressed: () => Navigator.pop(context), child: Text(t('nav.login'))),
        ] else if (step == null) ...[
          Banner2(text: t('reg.explain'), icon: Icons.shield_outlined),
          const SizedBox(height: 12),
          for (final k in ['last_name', 'first_name', 'patronymic']) Padding(padding: const EdgeInsets.only(bottom: 10), child: TextField(controller: f[k], decoration: InputDecoration(labelText: t('f.$k')))),
          TextField(
            controller: f['birth_date'],
            readOnly: true,
            decoration: InputDecoration(labelText: t('f.birth_date'), suffixIcon: const Icon(Icons.calendar_month)),
            onTap: () async {
              final d = await showDatePicker(context: context, firstDate: DateTime(1900), lastDate: DateTime.now(), initialDate: DateTime(1990));
              if (d != null) f['birth_date']!.text = d.toIso8601String().substring(0, 10);
            },
          ),
          const SizedBox(height: 10),
          SegmentedButton<String>(
            segments: [ButtonSegment(value: 'female', label: Text(t('sex.female'))), ButtonSegment(value: 'male', label: Text(t('sex.male')))],
            selected: {sex},
            onSelectionChanged: (s) => setState(() => sex = s.first),
          ),
          const SizedBox(height: 10),
          TextField(controller: f['phone'], keyboardType: TextInputType.phone, decoration: InputDecoration(labelText: t('auth.phone'), hintText: '+992 …')),
          const SizedBox(height: 10),
          TextField(controller: f['password'], obscureText: true, decoration: InputDecoration(labelText: t('auth.password'), helperText: t('auth.password_rules'))),
          CheckboxListTile(value: consent, onChanged: (v) => setState(() => consent = v ?? false), title: Text(t('reg.consent')), controlAffinity: ListTileControlAffinity.leading, contentPadding: EdgeInsets.zero),
          if (error != null) ...[Banner2(text: error!, icon: Icons.error_outline, color: TjColors.red, bg: TjColors.redSoft), const SizedBox(height: 12)],
          FilledButton(
            onPressed: !consent || busy
                ? null
                : () => _run(() async {
                      final r = await widget.session.api.post('/auth/register/start', {
                        for (final e in f.entries) e.key: e.value.text.trim(),
                        'sex': sex,
                        'consent_accepted': true,
                        'language': L10n.instance.lang,
                      });
                      setState(() => step = Map<String, dynamic>.from(r as Map));
                    }),
            child: Text(t('reg.submit')),
          ),
        ] else ...[
          Banner2(text: t('auth.otp_sent', {'phone': step!['phone_hint'] ?? ''}), icon: Icons.sms_outlined),
          if (step!['dev_code'] != null) ...[const SizedBox(height: 8), Banner2(text: '${t('auth.dev_code')}: ${step!['dev_code']}', icon: Icons.warning_amber, color: TjColors.amber, bg: TjColors.amberSoft)],
          const SizedBox(height: 12),
          TextField(controller: code, keyboardType: TextInputType.number, maxLength: 6, textAlign: TextAlign.center, decoration: InputDecoration(labelText: t('auth.otp'))),
          if (error != null) Banner2(text: error!, icon: Icons.error_outline, color: TjColors.red, bg: TjColors.redSoft),
          FilledButton(
            onPressed: busy
                ? null
                : () => _run(() async {
                      await widget.session.api.post('/auth/register/verify', {'challenge_id': step!['challenge_id'], 'code': code.text.trim()});
                      setState(() => done = true);
                    }),
            child: Text(t('auth.confirm')),
          ),
        ],
      ]),
    );
  }
}

class LockScreen extends StatelessWidget {
  const LockScreen({super.key, required this.session});
  final Session session;

  @override
  Widget build(BuildContext context) => Scaffold(
        body: SafeArea(
          child: Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(mainAxisSize: MainAxisSize.min, children: [
                ClipRRect(borderRadius: BorderRadius.circular(20), child: Image.asset('assets/brand/logo.png', width: 96, height: 96)),
                const SizedBox(height: 20),
                Text(t('m.lock_title'), style: const TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: TjColors.navy)),
                const SizedBox(height: 8),
                Text(t('m.lock_hint'), textAlign: TextAlign.center, style: const TextStyle(color: TjColors.muted)),
                const SizedBox(height: 20),
                FilledButton.icon(onPressed: () => session.unlock(), icon: const Icon(Icons.fingerprint), label: Text(t('m.unlock'))),
                TextButton(onPressed: () => session.logout(), child: Text(t('m.use_password'))),
              ]),
            ),
          ),
        ),
      );
}
