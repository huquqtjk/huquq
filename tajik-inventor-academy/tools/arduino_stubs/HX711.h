#pragma once
#include "Arduino.h"
class HX711 { public: void begin(uint8_t dout, uint8_t sck); void set_scale(float s = 1.f); void tare(uint8_t n = 10); float get_units(uint8_t n = 1); bool is_ready(); long read(); long read_average(uint8_t n = 10); };
