import 'dart:convert';
import 'dart:typed_data';

/// A small ZIP writer without compression: enough for an .xlsx file, and it
/// works in a browser too, where dart:io does not exist.
class ZipWriter {
  final BytesBuilder _body = BytesBuilder();
  final BytesBuilder _directory = BytesBuilder();
  int _count = 0;

  static final List<int> _table = List<int>.generate(256, (n) {
    var c = n;
    for (var k = 0; k < 8; k++) {
      c = c & 1 == 1 ? 0xEDB88320 ^ (c >> 1) : c >> 1;
    }
    return c;
  });

  static int crc32(List<int> data) {
    var c = 0xFFFFFFFF;
    for (final b in data) {
      c = _table[(c ^ b) & 0xFF] ^ (c >> 8);
    }
    return c ^ 0xFFFFFFFF;
  }

  void addText(String path, String text) => add(path, utf8.encode(text));

  void add(String path, List<int> data) {
    final name = utf8.encode(path);
    final offset = _body.length;
    // Fields shared by the local header and the central directory.
    final common = BytesBuilder()
      ..add(_u16(20)) // version needed
      ..add(_u16(0x0800)) // UTF-8 names
      ..add(_u16(0)) // stored
      ..add(_u16(0)) // time
      ..add(_u16(0x21)) // date: 1980-01-01, so equal data gives equal files
      ..add(_u32(crc32(data)))
      ..add(_u32(data.length))
      ..add(_u32(data.length))
      ..add(_u16(name.length))
      ..add(_u16(0)); // extra field length
    final shared = common.toBytes();
    _body
      ..add(_u32(0x04034B50))
      ..add(shared)
      ..add(name)
      ..add(data);
    _directory
      ..add(_u32(0x02014B50))
      ..add(_u16(20)) // version made by
      ..add(shared)
      ..add(_u16(0)) // comment length
      ..add(_u16(0)) // disk
      ..add(_u16(0)) // internal attributes
      ..add(_u32(0)) // external attributes
      ..add(_u32(offset))
      ..add(name);
    _count++;
  }

  Uint8List finish() {
    final start = _body.length;
    final directory = _directory.toBytes();
    return (BytesBuilder()
          ..add(_body.toBytes())
          ..add(directory)
          ..add(_u32(0x06054B50))
          ..add(_u16(0))
          ..add(_u16(0))
          ..add(_u16(_count))
          ..add(_u16(_count))
          ..add(_u32(directory.length))
          ..add(_u32(start))
          ..add(_u16(0)))
        .toBytes();
  }

  static List<int> _u16(int v) => [v & 0xFF, (v >> 8) & 0xFF];
  static List<int> _u32(int v) =>
      [v & 0xFF, (v >> 8) & 0xFF, (v >> 16) & 0xFF, (v >> 24) & 0xFF];
}
