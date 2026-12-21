{{flutter_js}}
{{flutter_build_config}}

// Every file is served from this folder, never from a CDN, and one CanvasKit
// build is used in all browsers, so that the offline copy stays small.
_flutter.loader.load({
  config: { canvasKitBaseUrl: 'canvaskit/', canvasKitVariant: 'full' },
});
