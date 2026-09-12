# GovernIQ- KURUMSAL VERİ YÖNETİŞİMİ

<div align="center">

**Kurumsal Veri Yönetişimi ve Analitik Platformu**

[![React](https://img.shields.io/badge/React-18.2.0-61DAFB?style=flat-square&logo=react&logoColor=white)](https://reactjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0.0-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.0.0-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![License](https://img.shields.io/badge/License-MIT-green.svg?style=flat-square)](LICENSE)

</div>

##  Hakkında

GovernIQ, kurumsal verileri tek platform üzerinden yöneten, veri kalitesini analiz eden ve yapay zekâ ile karar desteği sunan modern bir veri yönetişimi platformudur. Bu proje, veri katalogu, kalite yönetimi, AI destekli analizler ve yönetici özetlerini bir arada sunarak organizasyonların veri yönetişimi süreçlerini optimize etmesini sağlar.

##  Özellikler

-  **Dashboard**: Yönetişim durumu, KPI göstergeleri ve interaktif grafikler
-  **Veri Kataloğu**: Varlık listesi ve sekme tabanlı detaylı görünüm
-  **Veri Kalitesi**: Metrikler ve alan bazlı kalite analizi
-  **AI Analiz Merkezi**: Yapay zeka destekli öneriler ve aksiyonlar
-  **AI Asistan**: Kaynaklı soru-cevap sistemi
-  **Yönetici Özeti**: Haftalık AI brifingi ve öncelikli aksiyonlar

##  Kurulum

### Gereksinimler

- Node.js 18+ 
- npm veya yarn

### Adımlar

```bash
# Repository'yi klonlayın
git clone https://github.com/KULLANICI_ADINIZ/GovernIQ.git
cd GovernIQ

# Bağımlılıkları yükleyin
npm install

# Development sunucusunu başlatın
npm run dev
```

Uygulama http://localhost:5173 adresinde çalışacaktır.

### Build

```bash
# Production build oluşturun
npm run build

# Build'i önizleyin
npm run preview
```

##  Proje Yapısı

```
GovernIQ/
├── src/
│   ├── components/       # Reusable bileşenler
│   │   ├── charts/       # Grafik bileşenleri
│   │   └── layout/       # Layout bileşenleri (Sidebar, Topbar)
│   ├── data/            # Veri yönetimi ve mock data
│   ├── hooks/           # Custom React hooks
│   ├── pages/           # Sayfa bileşenleri
│   ├── types/           # TypeScript type tanımları
│   ├── utils/           # Yardımcı fonksiyonlar
│   ├── App.tsx          # Ana uygulama bileşeni
│   ├── index.css        # Global stiller
│   └── main.tsx         # Entry point
├── public/              # Statik dosyalar
└── package.json         # Proje bağımlılıkları
```

##  Teknoloji Stack

- **Frontend**: React 18, TypeScript 5
- **Build Tool**: Vite 5
- **Routing**: React Router DOM
- **Charts**: Recharts
- **Icons**: Lucide React
- **Styling**: Custom CSS with CSS Variables




