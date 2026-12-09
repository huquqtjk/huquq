#pragma once
#include "Wire.h"
#define TCS34725_INTEGRATIONTIME_50MS 0xEB
#define TCS34725_GAIN_4X 0x01
class Adafruit_TCS34725 { public: Adafruit_TCS34725(uint8_t it = 0, uint8_t gain = 0); bool begin(); void getRawData(uint16_t *r, uint16_t *g, uint16_t *b, uint16_t *c); };
