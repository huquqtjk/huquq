#pragma once
#include "Arduino.h"
#include "Wire.h"
class LiquidCrystal_I2C : public Print { public: LiquidCrystal_I2C(uint8_t addr, uint8_t cols, uint8_t rows);
  void init(); void backlight(); void noBacklight(); void clear(); void setCursor(uint8_t, uint8_t); };
