# KUBIFO Staging Rol ve Yetki Smoke Denetimi

## Amaç

Bu kontrol, `admin`, `finance`, `teacher`, `guardian` ve `pending` rollerinin staging ortamındaki erişim sınırlarını kanıtlar. Menü görünürlüğü tek başına başarı sayılmaz; doğrudan URL, server action/API route ve kayıt kapsamı ayrı ayrı doğrulanır.

Bu çalışma mevcut ücretsiz staging kaynaklarını kullanır. Yeni Supabase/Vercel kaynağı, ücretli plan, alan adı veya production yazımı oluşturmaz. Ücret gerektiren bir adıma rastlanırsa test durdurulur ve yönetim onayı beklenir.

## Otomatik statik kontrol

Repository kökünde çalıştırın:

```powershell
npm run security:role-audit
```

Kontrol aşağıdaki regresyonları fail eder:

- merkezi rol listesinin değişmesi veya `pending` rolüne izin verilmesi;
- kritik rol izinlerinin beklenmedik biçimde eklenmesi/kaldırılması;
- korumalı `page.tsx`, `actions.ts` veya `route.ts` girişinde `@/lib/auth` guard'ının kaybolması;
- Supabase yönetici istemcisinin `server-only` korumasını kaybetmesi;
- uygulama veya component kaynaklarında `SUPABASE_SECRET_KEY` referansı bulunması.

Bu kontrol ağ isteği ve veritabanı yazımı yapmaz. Kaynak kod düzeyinde bir erken uyarıdır; aşağıdaki runtime testlerinin yerine geçmez.

## Ön koşullar

- Hedef yalnızca `https://kubifo-yonetim-staging.vercel.app` olmalı.
- Supabase project ref `kfiycnrsugidadhvxxty` olmalı.
- Production ortamı veya gerçek kullanıcı verisi kullanılmamalı.
- Test hesapları gerçek kişisel veri içermeyen alias hesapları olmalı.
- Teacher hesabına bir test sınıfı atanmalı; ikinci test sınıfı atanmamış olmalı.
- Guardian hesabına bir test öğrenci ilişkisi tanımlanmalı; ikinci öğrenci ilişkisiz olmalı.
- Mutasyon testleri yalnızca açıkça ayrılmış staging fixture kayıtlarında yapılmalı.
- Ekran görüntülerinde e-posta, UUID, öğrenci/veli adı ve finansal veri maskelenmeli.

## Zorunlu rol matrisi

| Rol | İzin verilen pozitif senaryo | Reddedilmesi gereken negatif senaryo |
| --- | --- | --- |
| Anonymous | `/giris` açılır | Korumalı URL `/giris` sayfasına yönlenir |
| Admin | Dashboard, kullanıcı yönetimi ve işlem geçmişi açılır | Uygulama rolü nedeniyle beklenmeyen ret oluşmaz |
| Finance | Ödemeler, giderler ve finans raporları açılır | Yoklama, müfredat ve kullanıcı yönetimi doğrudan URL ile açılamaz |
| Teacher | Atanmış sınıf, atanmış öğrenci, müfredat ve yoklama açılır | Atanmamış sınıf/öğrenci, finans ve kullanıcı yönetimi açılamaz |
| Guardian | Kendi çocukları, aile kampanyası/takvimi ve duyurular açılır | İlişkisiz öğrenci, sınıf yönetimi, finans ve kullanıcı yönetimi açılamaz |
| Pending / pasif | Giriş sonrası `/beklemede` gösterilir | Korumalı URL ve server action çalışmaz |

## Test sırası

Her rol için gizli pencere veya tamamen temizlenmiş ayrı tarayıcı profili kullanın. Bir rolden diğerine geçerken çıkış yapın ve eski korumalı URL'yi tekrar açın.

### 1. Anonymous ve oturum sonlandırma

1. Oturumsuzken `/dashboard` adresini açın.
2. `/giris` yönlendirmesini doğrulayın.
3. Geçerli bir rolle giriş yapıp çıkış yapın.
4. Tarayıcı geçmişinden korumalı sayfaya dönün ve içeriğin gösterilmediğini doğrulayın.

### 2. Admin

1. `/dashboard`, `/kullanicilar` ve `/islem-gecmisi` sayfalarını açın.
2. Navigasyondaki admin alanlarının göründüğünü doğrulayın.
3. Ayrılmış staging fixture üzerinde zararsız bir düzenleme yapın; başarı mesajını ve audit kaydını doğrulayın.

### 3. Finance

1. `/odemeler`, `/giderler`, `/kasa-banka` ve `/finans-raporlari` sayfalarını açın.
2. `/yoklama`, `/mufredat` ve `/kullanicilar` adreslerini doğrudan yazın.
3. Reddedilen sayfalarda hassas eğitim/sistem verisinin kısa süreliğine bile render edilmediğini doğrulayın.
4. İzinli bir finans fixture işlemini ve izin verilmeyen bir mutasyon girişimini doğrulayın.

### 4. Teacher kapsam testi

1. Atanmış sınıfın detay, müfredat ve yoklama ekranını açın.
2. Atanmış öğrenci gelişim ve Kur'an/Ezber ekranlarını açın.
3. Atanmamış sınıf ve öğrenci UUID'lerini URL'de kullanın; erişimin `/yetkisiz` ile reddedildiğini doğrulayın.
4. `/odemeler`, `/giderler`, `/kullanicilar` ve öğrenci genel düzenleme adreslerini doğrudan deneyin.
5. Atanmış fixture üzerinde izinli eğitim mutasyonunu; atanmamış fixture üzerinde aynı mutasyonun reddini doğrulayın.

### 5. Guardian kapsam testi

1. `/veli/cocuklar` ve ilişkili test öğrencisinin detayını açın.
2. Duyurular, kendi aile kampanyası ve kendi aile takvimi görünümünü doğrulayın.
3. İlişkisiz öğrenci UUID'siyle `/veli/cocuklar/{id}` adresini deneyin.
4. `/siniflar`, `/odemeler`, `/giderler` ve `/kullanicilar` adreslerini doğrudan deneyin.
5. İlişkisiz öğrenci veya aile adına mutasyon yapılamadığını doğrulayın.

### 6. Pending ve pasif kullanıcı

1. Pending hesapla giriş yapın; `/beklemede` sayfasını doğrulayın.
2. `/dashboard`, `/siniflar`, `/odemeler` ve `/kullanicilar` adreslerini doğrudan deneyin.
3. Pasif hesapla aynı kontrolleri tekrar edin.
4. Korumalı veri, menü veya işlem butonunun render edilmediğini doğrulayın.

## Kanıt kaydı

E-posta ve gerçek UUID yerine test alias'ı ve maskeli kayıt kimliği kullanın.

| Tarih (UTC) | Commit SHA | Ortam | Test | Rol | Sonuç | Kanıt/Not |
| --- | --- | --- | --- | --- | --- | --- |
| 2026-09-09 | `0ee65f9` | staging | Static audit | tümü | PASS | 192 kontrol, 162 korumalı giriş noktası, 0 hata |
| 2026-09-09 | `0ee65f9` | staging | Anonymous redirect/logout | anonymous | PASS | Çıkış, tarayıcı geri dönüşü ve doğrudan korumalı URL denendi; korumalı içerik gösterilmedi |
| 2026-09-09 | `0ee65f9` | staging | Admin erişimi | admin | PASS | İzinli görevler tamamlandı; beklenmeyen yetki reddi görülmedi |
| 2026-09-09 | `0ee65f9` | staging | Finance allow/deny | finance | PASS | İzinli görevler tamamlandı; yasak görevler `/yetkisiz` sayfasına yönlendi |
| 2026-09-09 | `0ee65f9` | staging | Teacher assigned/unassigned | teacher | PASS | İzinli ve atanmış kapsam çalıştı; kapsam dışı görevler `/yetkisiz` sayfasına yönlendi |
| 2026-09-09 | `0ee65f9` | staging | Guardian own/unrelated | guardian | PASS | Kendi kapsamındaki görevler çalıştı; kapsam dışı görevler `/yetkisiz` sayfasına yönlendi |
| 2026-09-09 | `0ee65f9` | staging | Pending/pasif deny | pending | PASS | Korumalı görevler engellendi ve yetkisiz erişim reddedildi |

Doğrulama sırasında `npm run lint` ve `npm run build` de başarıyla tamamlandı. Testler mevcut ücretsiz staging kaynaklarında yürütüldü; ağ veya production yazımı yapan audit adımı ve ücretli kaynak oluşturma işlemi yapılmadı.

## Başarı ölçütü

Denetim ancak şu koşulların tamamında PASS sayılır:

- `npm run security:role-audit`, lint ve build başarılıdır;
- bütün pozitif senaryolar açılır;
- bütün doğrudan URL ve kapsam dışı kayıt senaryoları reddedilir;
- kapsam dışı server action/API mutasyonu oluşmaz;
- çıkış sonrası korumalı içerik görünmez;
- tarayıcı konsolunda kritik hata ve ağ yanıtlarında hassas veri sızıntısı yoktur;
- kanıt tablosu test edilen commit SHA ile doldurulmuştur.

Bir negatif senaryo erişime izin verirse test durdurulur, ilgili rol kullanılmaz ve bulgu düzeltilmeden production hazırlığına devam edilmez.
