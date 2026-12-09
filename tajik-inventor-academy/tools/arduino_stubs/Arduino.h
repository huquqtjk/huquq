// Сарлавҳаҳои ивазкунанда (stub) барои санҷиши синтаксиси кодҳо бо g++. Дар плата истифода намешаванд.
#pragma once
#include <cstdint>
#include <cmath>
#include <cstdlib>
#include <string>
typedef uint8_t byte;
#define HIGH 1
#define LOW 0
#define INPUT 0
#define OUTPUT 1
#define INPUT_PULLUP 2
#define PROGMEM
#define A0 14
#define A1 15
#define A2 16
#define A3 17
using std::abs;
using std::isnan;
void pinMode(uint8_t, uint8_t);
void digitalWrite(uint8_t, uint8_t);
int digitalRead(uint8_t);
int analogRead(uint8_t);
void analogWrite(uint8_t, int);
void delay(unsigned long);
void delayMicroseconds(unsigned int);
unsigned long millis();
unsigned long pulseIn(uint8_t, uint8_t, unsigned long timeout = 1000000UL);
long map(long, long, long, long, long);
template <class T, class L, class H> T constrain(T x, L a, H b) { return x < a ? a : (x > b ? b : x); }
class __FlashStringHelper;
#define F(s) (reinterpret_cast<const __FlashStringHelper *>(s))
class String {
 public:
  String(const char *s = "");
  String(const __FlashStringHelper *s);
  String(int); String(unsigned int); String(long); String(unsigned long);
  String(float, unsigned char d = 2); String(double, unsigned char d = 2);
  String &operator+=(const String &);
  String &operator+=(const char *);
  String &operator+=(const __FlashStringHelper *);
  friend String operator+(const String &, const String &);
  friend String operator+(const String &, const char *);
  friend String operator+(const char *, const String &);
  bool operator==(const char *) const;
  long toInt() const;
  const char *c_str() const;
};
class Print {
 public:
  size_t print(const char *); size_t print(const String &); size_t print(char); size_t print(int); size_t print(long); size_t print(unsigned long); size_t print(double, int = 2);
  size_t println(const char *); size_t println(const String &); size_t println(int); size_t println(long); size_t println(unsigned long); size_t println(double, int = 2); size_t println(); template <class T> size_t println(const T &x) { return 0; }
};
class HardwareSerial : public Print { public: void begin(unsigned long); };
extern HardwareSerial Serial;
class IPAddress;
size_t __println_ip(const IPAddress &);
