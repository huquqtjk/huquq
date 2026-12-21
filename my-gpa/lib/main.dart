import 'package:flutter/material.dart';

import 'app.dart';
import 'services/device_services.dart';
import 'state/app_controller.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  final controller = AppController(deviceServices());
  runApp(MyGpaApp(controller: controller));
  controller.boot();
}
