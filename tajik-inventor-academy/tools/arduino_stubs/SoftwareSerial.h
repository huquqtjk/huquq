#pragma once
#include "Arduino.h"
class SoftwareSerial : public Stream { public: SoftwareSerial(uint8_t rx, uint8_t tx); void begin(long); };
