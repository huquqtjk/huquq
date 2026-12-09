#pragma once
#include "Arduino.h"
#include <functional>
class WebServer {
 public:
  explicit WebServer(int port);
  void on(const char *uri, std::function<void(void)> handler);
  void begin();
  void handleClient();
  String arg(const char *name);
  void send(int code, const char *type = nullptr, const String &content = String(""));
  void sendHeader(const char *name, const char *value);
};
