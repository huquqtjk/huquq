#pragma once
#include "Arduino.h"
#include "Wire.h"
#define SSD1306_SWITCHCAPVCC 0x02
#define SSD1306_WHITE 1
class Adafruit_SSD1306 : public Print {
 public:
  Adafruit_SSD1306(uint8_t w, uint8_t h, TwoWire *twi, int8_t rst);
  bool begin(uint8_t vcs, uint8_t addr);
  void clearDisplay(); void display(); void setTextColor(uint16_t); void setTextSize(uint8_t); void setCursor(int16_t, int16_t);
};
