#pragma once
#include "Wire.h"
class VL53L0X { public: bool init(bool io2v8 = true); void setTimeout(uint16_t); uint16_t readRangeSingleMillimeters(); bool timeoutOccurred(); };
