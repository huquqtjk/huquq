#pragma once
#include "Arduino.h"
class Adafruit_BME280 { public: bool begin(uint8_t addr = 0x77); float readTemperature(); float readHumidity(); float readPressure(); };
