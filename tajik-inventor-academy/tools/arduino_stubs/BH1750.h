#pragma once
#include "Wire.h"
class BH1750 { public: bool begin(); float readLightLevel(); };
