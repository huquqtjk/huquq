#pragma once
#include "Arduino.h"
class Servo { public: uint8_t attach(int pin); uint8_t attach(int pin, int mn, int mx); void write(int angle); void writeMicroseconds(int us); int read(); void detach(); };
