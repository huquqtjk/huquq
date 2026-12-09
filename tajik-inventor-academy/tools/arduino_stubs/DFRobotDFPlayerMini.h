#pragma once
#include "Arduino.h"
class DFRobotDFPlayerMini { public: bool begin(Stream &, bool ack = true, bool reset = true); void volume(uint8_t); void play(int); void next(); void pause(); void start(); void loop(int); };
