#pragma once
#include "Wire.h"
typedef enum { TSL2591_GAIN_LOW = 0, TSL2591_GAIN_MED = 0x10, TSL2591_GAIN_HIGH = 0x20, TSL2591_GAIN_MAX = 0x30 } tsl2591Gain_t;
typedef enum { TSL2591_INTEGRATIONTIME_100MS = 0, TSL2591_INTEGRATIONTIME_600MS = 5 } tsl2591IntegrationTime_t;
class Adafruit_TSL2591 { public: Adafruit_TSL2591(int32_t id = -1); bool begin(); void setGain(tsl2591Gain_t); void setTiming(tsl2591IntegrationTime_t);
  uint32_t getFullLuminosity(); float calculateLux(uint16_t ch0, uint16_t ch1); };
