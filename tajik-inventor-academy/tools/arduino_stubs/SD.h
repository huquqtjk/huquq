#pragma once
#include "SPI.h"
#define FILE_WRITE 1
class File : public Print { public: operator bool() const; void close(); void flush(); };
class SDClass { public: bool begin(uint8_t cs = 10); File open(const char *, uint8_t mode = 0); bool exists(const char *); };
extern SDClass SD;
