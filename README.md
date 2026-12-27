# ARASTA — Dijital Zanaat ve Sanat Çarşısı

Bağımsız ustalar, kadın kooperatifleri ve el emeği atölyeleri için geliştirilmiş dijital pazaryeri uygulaması.

## Mimari

- **`frontend/`**: Next.js (App Router) + React 19 + TypeScript + Tailwind CSS
- **`backend/`**: ASP.NET Core (.NET 10) Clean Architecture (`Arasta.Domain`, `Arasta.Application`, `Arasta.Infrastructure`, `Arasta.Api`)
- **`docs/`**: Sistem mimarisi, veritabanı tasarımı, RBAC matrisi ve REST API v1 sözleşmesi

## Çalıştırma

### 1. Backend (.NET 10)
```bash
cd backend
dotnet restore
dotnet run --project Arasta.Api
```

### 2. Frontend (Next.js)
```bash
cd frontend
npm install
npm run dev
```
Uygulama `http://localhost:3000` adresinde açılır.
