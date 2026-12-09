#pragma once
#include "Arduino.h"
class Stepper { public: Stepper(int steps, int p1, int p2, int p3, int p4); void setSpeed(long rpm); void step(int n); };
