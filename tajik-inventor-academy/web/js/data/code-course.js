/* Омӯзиши барномасозӣ (банди 11): Arduino C/C++, MicroPython, ESP32, Raspberry Pi Pico.
   Ҳар код бо шарҳи ҳар сатр. Синтаксис санҷида шудааст; дар платаи воқеӣ санҷида нашудааст. */
'use strict';
window.DB = window.DB || {};
DB.code = [
  { id: 'C1', lvl: 3, plat: 'Arduino', lang: 'cpp', t: ['Сохтори барнома ва Blink', 'Структура программы и Blink'],
    d: 'Аввалин барномаи ҳар ихтироъкор — милт-милти LED. LED-и дохилӣ дар пини 13 аст; LED-и берунӣ бо резистори 220 Ом.',
    wiring: 'D13 → резистори 220 Ом → аноди LED (пойи дароз); катод → GND.',
    src: `// C1: Blink — LED ҳар сония даргирад ва хомӯш шавад
const int LED = 13;            // рақами пин дар доимӣ

void setup() {                 // як бор ҳангоми оғоз иҷро мешавад
  pinMode(LED, OUTPUT);        // пинро баромад мекунем
}

void loop() {                  // бе охир такрор мешавад
  digitalWrite(LED, HIGH);     // 5 В → LED даргирад
  delay(1000);                 // 1000 мс = 1 сония интизорӣ
  digitalWrite(LED, LOW);      // 0 В → LED хомӯш
  delay(1000);
}
`, task: 'Барномаро тағйир диҳед, ки LED сигнали SOS (··· ––– ···) диҳад.' },
  { id: 'C2', lvl: 3, plat: 'Arduino', lang: 'cpp', t: ['Тугма ва digitalRead', 'Кнопка и digitalRead'],
    d: 'Пин метавонад ҳолати тугмаро хонад. INPUT_PULLUP резистори дохилиро фаъол мекунад: бе пахш — HIGH, бо пахш — LOW.',
    wiring: 'Тугма: як пой → D2, пойи дигар → GND. LED дар D13.',
    src: `// C2: тугма LED-ро идора мекунад
const int BTN = 2;               // тугма
const int LED = 13;              // LED

void setup() {
  pinMode(BTN, INPUT_PULLUP);    // вуруд бо резистори дохилии ба +5 В
  pinMode(LED, OUTPUT);
}

void loop() {
  bool pressed = (digitalRead(BTN) == LOW);  // пахш → пин ба GND → LOW
  digitalWrite(LED, pressed ? HIGH : LOW);    // пахш — даргирад
}
`, task: 'Тугма ҳамчун калид кор кунад: пахши якум — даргирад, дуюм — хомӯш (ҳолатро дар тағйирёбанда нигоҳ доред ва «ларзиши контакт»-ро бо delay(50) бартараф кунед).' },
  { id: 'C3', lvl: 3, plat: 'Arduino', lang: 'cpp', t: ['analogRead, потенсиометр ва Serial', 'analogRead, потенциометр и Serial'],
    d: 'Вуруди аналогӣ шиддати 0–5 В-ро ба рақами 0–1023 табдил медиҳад. Serial қиматҳоро ба компютер мефиристад.',
    wiring: 'Потенсиометр: канорҳо → 5V ва GND, миёна → A0.',
    src: `// C3: хондани потенсиометр ва табдил ба волт
void setup() {
  Serial.begin(9600);                 // суръати пайваст бо компютер
}

void loop() {
  int raw = analogRead(A0);           // 0..1023
  float volts = raw * 5.0 / 1023.0;   // ба волт
  Serial.print("ADC: ");
  Serial.print(raw);
  Serial.print("  U = ");
  Serial.print(volts, 2);             // 2 рақам пас аз вергул
  Serial.println(" V");
  delay(200);                         // 5 ченак дар сония
}
`, task: 'Ба ҷойи потенсиометр фоторезисторро бо резистори 10 кОм гузоред ва равшаниро чен кунед.' },
  { id: 'C4', lvl: 3, plat: 'Arduino', lang: 'cpp', t: ['PWM: равшании LED ва серво', 'ШИМ: яркость LED и серво'],
    d: 'analogWrite() сигнали PWM медиҳад: пин зуд даргирад/хомӯш мешавад ва тавоноии миёна танзим мешавад. Серво бо импулсҳои 1–2 мс идора мешавад.',
    wiring: 'LED + 220 Ом дар D9. Потенсиометр дар A0. Серво: сигнал → D6, сурх → 5V, қаҳваранг → GND.',
    src: `// C4: потенсиометр равшании LED ва кунҷи сервоҳоро идора мекунад
#include <Servo.h>
Servo sv;
const int LED = 9;                  // пини PWM (~)

void setup() {
  sv.attach(6);                     // серво дар D6
}

void loop() {
  int raw = analogRead(A0);                 // 0..1023
  analogWrite(LED, raw / 4);                // 0..255 — равшанӣ
  sv.write(map(raw, 0, 1023, 0, 180));      // 0..180° — кунҷ
  delay(15);
}
`, task: 'LED-ро «нафаскашанда» кунед: равшанӣ оҳиста аз 0 то 255 ва баръакс (бо даври for).' },
  { id: 'C5', lvl: 3, plat: 'Arduino', lang: 'cpp', t: ['Сенсори масофа HC-SR04', 'Датчик расстояния HC-SR04'],
    d: 'Сенсор импулси ултрасадо мефиристад ва ECHO ба давомнокии роҳи садо HIGH мемонад. Масофа = вақт · суръати садо / 2.',
    wiring: 'VCC → 5V, GND → GND, TRIG → D12, ECHO → D11.',
    src: `// C5: ченкунии масофа ва огоҳӣ бо LED
const int TRIG = 12, ECHO = 11, LED = 13;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(LED, OUTPUT);
  Serial.begin(9600);
}

void loop() {
  digitalWrite(TRIG, LOW);  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH); delayMicroseconds(10);  // импулси 10 мкс
  digitalWrite(TRIG, LOW);
  long t = pulseIn(ECHO, HIGH, 30000UL);            // вақти акси садо (мкс)
  float cm = t * 0.0343 / 2.0;                      // 343 м/с = 0,0343 см/мкс
  Serial.println(cm);
  digitalWrite(LED, (t > 0 && cm < 30) ? HIGH : LOW); // наздиктар аз 30 см — огоҳӣ
  delay(60);
}
`, task: 'Сенсори таваққуфгоҳ созед: чӣ қадар наздик — зангзанак ҳамон қадар зудтар садо диҳад.' },
  { id: 'C6', lvl: 3, plat: 'Arduino', lang: 'cpp', t: ['Идораи муҳаррик бо L298N', 'Управление мотором через L298N'],
    d: 'Драйвер ду сигнали самт (IN1, IN2) ва як сигнали суръат (ENA, PWM) мегирад.',
    wiring: 'ENA → D5, IN1 → D7, IN2 → D8; муҳаррик → OUT1/OUT2; батарея → +12V/GND; GND умумӣ.',
    src: `// C6: муҳаррик тадриҷан суръат мегирад, меистад ва баръакс мегардад
const int ENA = 5, IN1 = 7, IN2 = 8;

void motor(int speed) {                 // −255..255
  digitalWrite(IN1, speed > 0);         // самт
  digitalWrite(IN2, speed < 0);
  analogWrite(ENA, abs(speed));         // суръат
}

void setup() {
  pinMode(ENA, OUTPUT); pinMode(IN1, OUTPUT); pinMode(IN2, OUTPUT);
}

void loop() {
  for (int s = 0; s <= 255; s += 5) { motor(s); delay(30); }   // тезшавӣ ба пеш
  motor(0); delay(1000);                                        // ист
  for (int s = 0; s >= -255; s -= 5) { motor(s); delay(30); }  // тезшавӣ ба ақиб
  motor(0); delay(1000);
}
`, task: 'Ду муҳаррикро идора кунед ва функсияҳои forward(), back(), left(), right()-ро нависед.' },
  { id: 'C7', lvl: 3, plat: 'Raspberry Pi Pico', lang: 'py', t: ['MicroPython: Blink ва тугма (Pico)', 'MicroPython: Blink и кнопка (Pico)'],
    d: 'MicroPython — Python барои микроконтроллерҳо. Дар Thonny IDE «MicroPython (Raspberry Pi Pico)»-ро интихоб кунед. Дар Pico W LED-и дохилӣ «LED» ном дорад.',
    wiring: 'Тугма: GP14 → тугма → GND. LED-и берунӣ (ихтиёрӣ): GP15 → 220 Ом → LED → GND.',
    src: `# C7: MicroPython — LED бо тугма (Raspberry Pi Pico / Pico W)
from machine import Pin          # идоракунии пинҳо
import time                      # таъхир

led = Pin("LED", Pin.OUT)        # LED-и дохилӣ (дар Pico-и оддӣ: Pin(25, Pin.OUT))
btn = Pin(14, Pin.IN, Pin.PULL_UP)  # тугма бо резистори дохилӣ

while True:                      # даври беохир
    if btn.value() == 0:         # пахш → 0
        led.value(1)             # даргирад
    else:
        led.toggle()             # бе пахш — милт-милт
        time.sleep(0.5)          # 0,5 сония
`, task: 'Ҳисобкунаки пахшҳо созед ва шумораро бо print() нишон диҳед.' },
  { id: 'C8', lvl: 3, plat: 'Raspberry Pi Pico', lang: 'py', t: ['MicroPython: ADC ва PWM', 'MicroPython: АЦП и ШИМ'],
    d: 'Дар Pico ADC 0–3,3 В-ро ба 0–65535 табдил медиҳад (read_u16). PWM басомад ва ҳиссаи вақти фаъол дорад.',
    wiring: 'Потенсиометр: канорҳо → 3V3 ва GND, миёна → GP26 (ADC0). LED + 220 Ом → GP15.',
    src: `# C8: потенсиометр равшании LED-ро идора мекунад
from machine import Pin, ADC, PWM
import time

pot = ADC(26)                    # ADC0 дар GP26
led = PWM(Pin(15))               # PWM дар GP15
led.freq(1000)                   # 1000 Гс — милт-милт намоён нест

while True:
    raw = pot.read_u16()         # 0..65535
    volts = raw * 3.3 / 65535    # ба волт
    led.duty_u16(raw)            # ҳамон қимат — равшанӣ
    print("U = {:.2f} V".format(volts))
    time.sleep(0.2)
`, task: 'Ба ҷойи LED сервоҳоро идора кунед: басомад 50 Гс, импулс 1–2 мс (duty_ns 1 000 000 … 2 000 000).' },
  { id: 'C9', lvl: 3, plat: 'ESP32', lang: 'cpp', t: ['ESP32: Wi-Fi ва веб-сервер', 'ESP32: Wi-Fi и веб-сервер'],
    d: 'ESP32 шабакаи худро месозад ва саҳифаи веб медиҳад, ки бо он LED-ро аз телефон идора мекунем.',
    wiring: 'LED + 220 Ом → GPIO2 (дар бисёр платаҳо LED-и дохилӣ ҳам дар GPIO2 аст).',
    src: `// C9: LED-ро аз телефон идора мекунем (ESP32, реҷаи нуқтаи дастрасӣ)
#include <WiFi.h>
#include <WebServer.h>

WebServer server(80);              // сервер дар порти 80
const int LED = 2;

void handleRoot() {
  String s = "<meta name=viewport content='width=device-width'>"
             "<h2>ESP32</h2><a href='/on'>ON</a> | <a href='/off'>OFF</a>";
  server.send(200, "text/html", s); // саҳифаро мефиристем
}

void setup() {
  pinMode(LED, OUTPUT);
  WiFi.softAP("TIA-ESP32", "12345678");   // номи шабака ва парол
  server.on("/", handleRoot);
  server.on("/on", []() { digitalWrite(LED, HIGH); handleRoot(); });
  server.on("/off", []() { digitalWrite(LED, LOW); handleRoot(); });
  server.begin();
}

void loop() {
  server.handleClient();          // дархостҳоро коркард
}
`, task: 'Ба саҳифа ҳарорати сенсори DHT22-ро илова кунед.' },
  { id: 'C10', lvl: 3, plat: 'Arduino', lang: 'cpp', t: ['Автоматика: millis() ва мошини ҳолатҳо', 'Автоматика: millis() и конечный автомат'],
    d: 'Светофори ду ҳолата бо тугмаи пиёдагард. Бе delay() — барнома ҳамеша ба тугма ҷавоб медиҳад.',
    wiring: 'LED-и сабз → D10, сурх → D11 (ҳар кадом бо 220 Ом). Тугма → D2 ва GND.',
    src: `// C10: светофор бо мошини ҳолатҳо ва millis()
enum State { GREEN, YELLOW_WAIT, RED };   // ҳолатҳо
State state = GREEN;
unsigned long t0 = 0;                      // вақти ворид шудан ба ҳолат
const int G = 10, R = 11, BTN = 2;

void enter(State s) { state = s; t0 = millis(); }   // гузариш ба ҳолати нав

void setup() {
  pinMode(G, OUTPUT); pinMode(R, OUTPUT);
  pinMode(BTN, INPUT_PULLUP);
  enter(GREEN);
}

void loop() {
  unsigned long dt = millis() - t0;        // чанд мс дар ҳолати ҷорӣ
  switch (state) {
    case GREEN:
      digitalWrite(G, HIGH); digitalWrite(R, LOW);
      if (digitalRead(BTN) == LOW) enter(YELLOW_WAIT);  // пиёдагард тугмаро пахш кард
      break;
    case YELLOW_WAIT:
      digitalWrite(G, (dt / 250) % 2);                   // сабз милт-милт мекунад
      if (dt > 3000) enter(RED);                         // пас аз 3 с — сурх
      break;
    case RED:
      digitalWrite(G, LOW); digitalWrite(R, HIGH);
      if (dt > 8000) enter(GREEN);                       // 8 с барои гузаштан
      break;
  }
}
`, task: 'Ҳолати «шаб» илова кунед: агар фоторезистор торикиро нишон диҳад, чароғи зард милт-милт кунад.' },
];
