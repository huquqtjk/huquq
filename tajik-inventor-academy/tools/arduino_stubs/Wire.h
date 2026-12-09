#pragma once
#include "Arduino.h"
class TwoWire : public Stream { public: bool begin(int sda, int scl); bool begin(); void setClock(uint32_t);
  void beginTransmission(uint8_t); uint8_t endTransmission(bool stop = true); uint8_t requestFrom(uint8_t addr, uint8_t n, bool stop = true); };
extern TwoWire Wire;
