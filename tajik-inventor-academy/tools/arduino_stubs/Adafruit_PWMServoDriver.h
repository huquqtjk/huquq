#pragma once
#include "Wire.h"
class Adafruit_PWMServoDriver { public: Adafruit_PWMServoDriver(uint8_t addr = 0x40); void begin(); void setPWMFreq(float); void setPWM(uint8_t ch, uint16_t on, uint16_t off); };
