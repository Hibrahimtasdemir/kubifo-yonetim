# GitHub Actions kalite kapısı

KUBIFO repository kalite kontrolü `.github/workflows/quality-gates.yml`
workflow'u ile otomatik çalışır.

## Tetikleyiciler

Workflow şu durumlarda çalışır:

- `develop` branch'ini hedefleyen pull request
- `main` branch'ini hedefleyen pull request
- `develop` branch'ine push
- `main` branch'ine push
- GitHub Actions ekranından manuel `workflow_dispatch`

Aynı PR veya branch için yeni commit geldiğinde önceki devam eden koşu iptal
edilir. Bu davranış gereksiz GitHub Actions kullanımını azaltır ve yalnız en
güncel commit'in sonucunu esas alır.

## Çalıştırılan kontroller

Tek job aşağıdaki sırayı izler:

1. Node.js 24 kurulumu ve npm cache
2. `npm ci --no-audit --no-fund`
3. `npm run lint`
4. `npx tsc --noEmit`
5. `npm run i18n:audit`
6. `npm run i18n:ui-audit`
7. `npm run build`

Job adı:

`Lint, TypeScript, i18n and build`

## Güvenlik modeli

- Workflow yalnız `contents: read` iznine sahiptir.
- `pull_request_target` kullanılmaz; PR kodu yüksek yetkili bir bağlamda
  çalıştırılmaz.
- Checkout sonrasında Git kimlik bilgileri çalışma alanında tutulmaz.
- Gerçek Supabase, SEPA, VAPID veya Resend secret'ı kullanılmaz.
- Build için yalnız sözdizimsel olarak geçerli ve hiçbir gerçek backend'e
  erişim vermeyen CI placeholder değerleri tanımlanır.
- E-posta modülü ve teslimat modu CI içinde kapalıdır.
- GitHub tarafından yayınlanan checkout ve setup-node action'ları doğrulanmış
  commit SHA değerlerine sabitlenmiştir.

Placeholder değerler yalnız build-time konfigürasyon doğrulamasını geçirmek
içindir. Entegrasyon, migration, e-posta gönderimi veya production smoke testi
yerine geçmez.

## Lokal karşılığı

PR öncesinde Windows üzerinde tam kontrol:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass `
  -File .\scripts\production-cutover-preflight.ps1
```

GitHub Actions sonucu ile lokal sonuç farklıysa önce Node/npm sürümü,
`package-lock.json`, environment yükleme davranışı ve workflow logundaki ilk
başarısız adım karşılaştırılır.

## Merge kontrolü

İlk başarılı workflow koşusundan sonra GitHub repository ayarları izin
veriyorsa `develop` için bu job required status check olarak seçilmelidir:

`Lint, TypeScript, i18n and build`

Private repository planı branch protection/required check kullanımına izin
vermiyorsa workflow sonucu PR üzerinde manuel olarak doğrulanır ve merge
öncesinde Vercel kontrolüyle birlikte başarılı olması beklenir. Bu alternatif,
branch protection kadar güçlü değildir; doğrudan push'ı teknik olarak
engellemez.

## Kapsam sınırı

Bu workflow:

- Supabase'e bağlanmaz ve migration uygulamaz.
- Vercel deployment oluşturmaz veya promote etmez.
- Gerçek e-posta göndermez.
- UAT, rol smoke testi, backup veya restore kanıtı üretmez.

Bu operasyon kapıları `docs/FINAL_PRODUCTION_CUTOVER_AUDIT.md` içinde ayrıca
takip edilir.
