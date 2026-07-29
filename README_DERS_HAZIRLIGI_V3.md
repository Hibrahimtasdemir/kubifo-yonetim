# KUBIFO — Ders Planı ve Kaynak Yönetimi v3

Bu paket, daha önce staging'e uygulanan `20260729133000_create_curriculum_lesson_preparations.sql` migration'ının üzerine uygulanır.

## Değişiklikler

- Uzun uygulama içi ders hazırlığı formu kaldırıldı.
- İbadet/Siyer ve Ahlak/İtikat şeklindeki iki kaynak bölümü kaldırıldı.
- Her sınıf ve hafta için tek PDF/Word ders planı yüklenebilir.
- Bütün yardımcı dosya ve bağlantılar tek listede tutulur.
- Kaynaklara isteğe bağlı Genel/İtikat/Siyer/Ahlak/İbadet etiketi verilebilir.
- Sabit başarı/hata kutuları yerine `ToastNotification` kullanılır.
- Müfredat özeti kapalı bir açılır bölüm olarak gösterilir.
- Eski iki bölümde eklenen kaynaklar migration sırasında korunur ve ortak yardımcı kaynak listesine taşınır.

## Dosyaları uygulama

ZIP'i proje köküne çıkarın:

`C:\Users\halil.tasdemir\Projekts\kubifo-yonetim`

Paket dokuz güncellenmiş dosya ve bir yeni migration içerir.

## Staging migration

Production'a uygulanmamalıdır.

```powershell
Get-Content "supabase\.temp\project-ref"
```

Beklenen değer:

```text
kfiycnrsugidadhvxxty
```

Ardından:

```powershell
npx supabase migration list
npx supabase db push
```

Uygulanacak yeni migration:

```text
20260729143000_simplify_curriculum_lesson_preparations.sql
```

## Kontroller

```powershell
npm run lint
npm run build
npm run dev
```

## İlk test sırası

1. Bir müfredat haftasının Ders Planı ve Kaynaklar ekranını açın.
2. PDF veya DOCX ders planı yükleyin; toast mesajını ve yıllık plan durumunu kontrol edin.
3. Yeni bir PDF/DOCX yükleyerek mevcut planın değiştiğini kontrol edin.
4. Resim, PDF, Excel veya küçük MP4 yardımcı kaynak ekleyin.
5. YouTube ve web bağlantısı ekleyin.
6. Kaynakların tek listede göründüğünü kontrol edin.
7. Ders planını kaldırın; durumun `Ders planı yok` olarak güncellendiğini doğrulayın.
8. Aynı sınıfa atanmış Sorumlu/TDB ve Kur'an öğretmeniyle ortak erişimi test edin.
9. Atanmamış öğretmenin doğrudan URL ile erişemediğini doğrulayın.
