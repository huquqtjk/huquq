#pragma once
#include "Wire.h"
class Adafruit_INA219 { public: bool begin(); float getBusVoltage_V(); float getShuntVoltage_mV(); float getCurrent_mA(); float getPower_mW(); };
