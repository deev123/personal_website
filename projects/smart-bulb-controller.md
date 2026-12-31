---
title: Smart Bulb Controller
image: bulb-controller-wood-table.jpg
technologies:
- ESP32-C5
- C
- ESP-IDF
- AI Assisted Development
- Wi-Fi
- SNTP
- RTC
- IoT
- LCD
- UI/UX
---

I built an embedded smart bulb controller designed to locally operate a TL13E 2.4 GHz smart bulb in an environment with only 5 GHz Wi-Fi, such as rented accommodation.

The **ESP32-C5** dev board with a built-in display synchronises its **RTC** with an **SNTP** server before switching to a local 2.4 GHz access point, providing time synchronisation and local bulb control without requiring internet connectivity from then on. **Wi-Fi** transmission power is tuned for room-only coverage, with a hidden SSID to minimise network clutter.