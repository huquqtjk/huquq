#pragma once
#include "Arduino.h"
#define makeKeymap(x) ((char *)x)
#define NO_KEY '\0'
class Keypad { public: Keypad(char *map, uint8_t *rows, uint8_t *cols, uint8_t nr, uint8_t nc); char getKey(); };
