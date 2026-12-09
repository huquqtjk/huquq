#pragma once
#include "Arduino.h"
#include "Wire.h"
class DateTime { public: DateTime(uint32_t t = 0); DateTime(const __FlashStringHelper *date, const __FlashStringHelper *time); DateTime(uint16_t y, uint8_t mo, uint8_t d, uint8_t h = 0, uint8_t mi = 0, uint8_t s = 0);
  uint16_t year() const; uint8_t month() const; uint8_t day() const; uint8_t hour() const; uint8_t minute() const; uint8_t second() const; uint8_t dayOfTheWeek() const; uint32_t unixtime() const; };
class RTC_DS3231 { public: bool begin(); void adjust(const DateTime &); DateTime now(); bool lostPower(); float getTemperature(); };
