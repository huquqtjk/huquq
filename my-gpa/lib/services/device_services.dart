// Android and iOS plugins do not exist in a browser, so each platform gets its
// own implementation at compile time.
export 'native/native_services.dart' if (dart.library.js_interop) 'web/web_services.dart';
