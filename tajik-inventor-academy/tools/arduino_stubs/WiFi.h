#pragma once
#include "Arduino.h"
#define WL_CONNECTED 3
#define WIFI_STA 1
#define WIFI_AP 2
class IPAddress { public: operator String() const; };
size_t operator<<(Print &, const IPAddress &);
class WiFiClass {
 public:
  bool softAP(const char *ssid, const char *pass = nullptr);
  bool mode(int);
  int begin(const char *ssid, const char *pass);
  int status();
  IPAddress localIP();
};
extern WiFiClass WiFi;
inline size_t printIP(Print &p, const IPAddress &) { return 0; }
// Serial.println(IPAddress) дар Arduino ба воситаи Printable кор мекунад:
class PrintableIP {};
