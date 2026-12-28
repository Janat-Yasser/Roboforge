// Uses every driver library the way generated firmware does: PlatformIO only resolves what a library
// itself depends on (Wire, SPI, Adafruit BusIO) when the project includes that library.
#include <Arduino.h>
#include <Adafruit_BNO08x.h>
#include <VL53L0X.h>
#if defined(ARDUINO_ARCH_ESP32)
#include <ESP32Servo.h>
#elif defined(ARDUINO_ARCH_AVR)
#include <Servo.h>
#endif
void setup() {}
void loop() {}
