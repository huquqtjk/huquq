#pragma once
#include "Arduino.h"
class TwoWire { public: bool begin(int sda, int scl); bool begin(); };
extern TwoWire Wire;
