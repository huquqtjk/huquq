import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../core/l10n/l10n.dart';
import '../../state/scopes.dart';
import '../widgets/common.dart';

/// Optional details that appear on the transcript. Saved while typing.
class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _fullName = TextEditingController();
  final _university = TextEditingController();
  final _faculty = TextEditingController();
  final _specialty = TextEditingController();
  bool _loaded = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_loaded) return;
    _loaded = true;
    final a = context.readApp.account;
    _fullName.text = a.fullName;
    _university.text = a.university;
    _faculty.text = a.faculty;
    _specialty.text = a.specialty;
  }

  @override
  void dispose() {
    _fullName.dispose();
    _university.dispose();
    _faculty.dispose();
    _specialty.dispose();
    super.dispose();
  }

  void _save(String _) => context.readApp.updateProfile(
        fullName: _fullName.text,
        university: _university.text,
        faculty: _faculty.text,
        specialty: _specialty.text,
      );

  @override
  Widget build(BuildContext context) {
    Widget field(TextEditingController controller, String key, {bool last = false}) => Padding(
          padding: const EdgeInsets.only(bottom: 14),
          child: TextField(
            key: ValueKey(key),
            controller: controller,
            textCapitalization: TextCapitalization.words,
            textInputAction: last ? TextInputAction.done : TextInputAction.next,
            inputFormatters: [LengthLimitingTextInputFormatter(120)],
            decoration: InputDecoration(labelText: context.t(key)),
            onChanged: _save,
          ),
        );
    return Scaffold(
      appBar: AppBar(title: Text(context.t('profile.title'))),
      body: PageList(
        children: [
          Text(
            context.t('profile.note', [context.app.account.username]),
            style: Theme.of(context).textTheme.bodySmall,
          ),
          const SizedBox(height: 18),
          field(_fullName, 'profile.fullName'),
          field(_university, 'profile.university'),
          field(_faculty, 'profile.faculty'),
          field(_specialty, 'profile.specialty', last: true),
        ],
      ),
    );
  }
}
