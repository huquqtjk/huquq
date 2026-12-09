#pragma once
#include "Arduino.h"
#define NEO_GRB 0x52
#define NEO_KHZ800 0x0000
class Adafruit_NeoPixel { public: Adafruit_NeoPixel(uint16_t n, int16_t pin, uint16_t type = NEO_GRB + NEO_KHZ800);
  void begin(); void show(); void clear(); void setBrightness(uint8_t); void setPixelColor(uint16_t, uint8_t, uint8_t, uint8_t); void setPixelColor(uint16_t, uint32_t);
  static uint32_t Color(uint8_t, uint8_t, uint8_t); static uint32_t ColorHSV(uint16_t h, uint8_t s = 255, uint8_t v = 255); static uint32_t gamma32(uint32_t); uint16_t numPixels() const; void fill(uint32_t c = 0, uint16_t first = 0, uint16_t count = 0); };
