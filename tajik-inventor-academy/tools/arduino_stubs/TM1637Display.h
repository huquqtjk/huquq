#pragma once
#include "Arduino.h"
class TM1637Display { public: TM1637Display(uint8_t clk, uint8_t dio); void setBrightness(uint8_t b, bool on = true); void clear();
  void showNumberDec(int n, bool lz = false, uint8_t len = 4, uint8_t pos = 0); void showNumberDecEx(int n, uint8_t dots, bool lz = false, uint8_t len = 4, uint8_t pos = 0); };
