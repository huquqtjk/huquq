#pragma once
#include "SPI.h"
#define RF24_PA_LOW 1
class RF24 { public: RF24(uint8_t ce, uint8_t csn); bool begin(); void setPALevel(uint8_t); void openWritingPipe(const uint8_t *); void openReadingPipe(uint8_t, const uint8_t *);
  void startListening(); void stopListening(); bool write(const void *, uint8_t); bool available(); void read(void *, uint8_t); };
