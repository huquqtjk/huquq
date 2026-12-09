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
#define A4 18
#define A5 19
#define A6 20
#define A7 21
#define LED_BUILTIN 13
#define CHANGE 1
#define FALLING 2
#define RISING 3
#define HEX 16
#define DEC 10
#define PI 3.14159265358979
#define DEG_TO_RAD 0.017453292519943
#define RAD_TO_DEG 57.29577951308232
#define SERIAL_8N1 0x06
#define INTERNAL 3
#define DEFAULT 1
#define IRAM_ATTR
#define sq(x) ((x) * (x))
#define digitalPinToInterrupt(p) (p)
using std::abs;
using std::isnan;
void pinMode(uint8_t, uint8_t);
void digitalWrite(uint8_t, uint8_t);
int digitalRead(uint8_t);
int analogRead(uint8_t);
void analogWrite(uint8_t, int);
void analogReference(uint8_t);
void delay(unsigned long);
void delayMicroseconds(unsigned int);
unsigned long millis();
unsigned long pulseIn(uint8_t, uint8_t, unsigned long timeout = 1000000UL);
long map(long, long, long, long, long);
template <class A, class B> auto min(A a, B b) -> decltype(a + b) { return a < b ? a : b; }
template <class A, class B> auto max(A a, B b) -> decltype(a + b) { return a > b ? a : b; }
void attachInterrupt(uint8_t, void (*)(void), int);
void detachInterrupt(uint8_t);
unsigned long micros();
void tone(uint8_t, unsigned int, unsigned long d = 0);
void noTone(uint8_t);
long random(long);
long random(long, long);
void randomSeed(unsigned long);
// ESP32
void ledcAttach(uint8_t pin, uint32_t freq, uint8_t bits);
void ledcWrite(uint8_t pin, uint32_t duty);
void analogReadResolution(uint8_t);
uint16_t touchRead(uint8_t);
void esp_sleep_enable_timer_wakeup(uint64_t);
void esp_deep_sleep_start();
template <class T, class L, class H> T constrain(T x, L a, H b) { return x < a ? a : (x > b ? b : x); }
class __FlashStringHelper;
#define F(s) (reinterpret_cast<const __FlashStringHelper *>(s))
class String {
 public:
  String(const char *s = "");
  String(const __FlashStringHelper *s);
  String(char); String(int); String(unsigned int); String(long); String(unsigned long);
  String(float, unsigned char d = 2); String(double, unsigned char d = 2);
  String &operator+=(const String &);
  String &operator+=(const char *);
  String &operator+=(char);
  String &operator+=(int);
  String &operator+=(long);
  String &operator+=(unsigned long);
  String &operator+=(double);
  String &operator+=(const __FlashStringHelper *);
  friend String operator+(const String &, const String &);
  friend String operator+(const String &, const char *);
  friend String operator+(const char *, const String &);
  friend String operator+(const String &, int);
  friend String operator+(const String &, long);
  friend String operator+(const String &, unsigned long);
  friend String operator+(const String &, double);
  friend String operator+(const String &, char);
  bool operator==(const char *) const;
  bool operator==(const String &) const;
  char operator[](unsigned int) const;
  unsigned int length() const;
  long toInt() const;
  float toFloat() const;
  void trim();
  int indexOf(char) const;
  int indexOf(const char *) const;
  String substring(unsigned int) const;
  String substring(unsigned int, unsigned int) const;
  bool startsWith(const char *) const;
  const char *c_str() const;
};
class Print {
 public:
  template <class T> size_t print(const T &, int = 2) { return 0; }
  template <class T> size_t println(const T &, int = 2) { return 0; }
  size_t println() { return 0; }
  size_t write(uint8_t);
  size_t write(const uint8_t *, size_t);
};
class Stream : public Print {
 public:
  int available(); int read(); int peek(); long parseInt(); float parseFloat();
  String readStringUntil(char); void setTimeout(unsigned long);
};
class HardwareSerial : public Stream { public: void begin(unsigned long); void begin(unsigned long, int, int, int); };
extern HardwareSerial Serial;
extern HardwareSerial Serial1;
extern HardwareSerial Serial2;
class IPAddress;
