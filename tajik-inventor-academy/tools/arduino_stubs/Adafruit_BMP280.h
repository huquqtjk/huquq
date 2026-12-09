#pragma once
#include "Wire.h"
class Adafruit_BMP280 { public: bool begin(uint8_t addr = 0x77); float readTemperature(); float readPressure(); float readAltitude(float p0 = 1013.25); };
