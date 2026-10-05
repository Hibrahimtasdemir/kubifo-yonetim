# KUBIFO Canlı Veri / GDPR Final Checklist

Tarih: 5 Ekim 2026

Bu checklist production'da gerçek kişisel veri kullanılmadan önce ve daha
sonra yılda en az bir kez çalıştırılır.

## Kullanıcı ve erişim

- [ ] Admin hesapları gerçekten yetkili kişilerden oluşuyor.
- [ ] Finance hesapları yalnız gerekli kişilere atanmış.
- [ ] Teacher kullanıcılarının finans erişimi yok.
- [ ] Guardian yalnız kendi aile verisini görebiliyor.
- [ ] Pending kullanıcı korumalı modüllere erişemiyor.
- [ ] Eski veya kullanılmayan kullanıcı hesapları pasif / kapalı.
- [ ] Ortak kullanılan kullanıcı hesabı bulunmuyor.

## Öğrenci verileri

- [ ] Aktif öğrencilerin verileri güncel.
- [ ] Pasif öğrenciler yeni ödeme veya enrollment alamıyor.
- [ ] Pasif öğrenci anonimleştirme akışı çalışıyor.
- [ ] Aktif enrollment bulunan öğrenci anonimleştirilemiyor.
- [ ] Gereksiz eski eğitim verileri retention review listesine alınmış.

## Veli verileri

- [ ] Veli yalnız kendi çocuklarıyla ilişkili.
- [ ] Aktif öğrencisi bulunan veli yanlışlıkla anonimleştirilemiyor.
- [ ] Eski Guardian portal hesapları kapatılabiliyor.
- [ ] Hesap kapatılırken push / notification state temizleniyor.

## Öğretmenler

- [ ] Aktif öğretmen atamaları doğru.
- [ ] Ayrılan öğretmenler pasif.
- [ ] Pasif öğretmenin gereksiz sistem erişimi yok.
- [ ] Eski öğretmen profilleri yıllık retention review'a dahil.

## Üyeler ve bağışçılar

- [ ] Aktif / pasif statüler doğru.
- [ ] Gereksiz iletişim verisi tutulmuyor.
- [ ] Finansal kayıt ile iletişim profilinin retention ihtiyacı ayrı değerlendiriliyor.

## Finans

- [ ] IBAN yalnız gerekli rollerde görüntülenebiliyor.
- [ ] IBAN şifreli tutuluyor.
- [ ] Finansal belgeler doğru kayda bağlı.
- [ ] Expense receipt Storage private.
- [ ] Finansal kayıtlar retention süresi dolmadan silinmiyor.
- [ ] İptal edilmiş kayıtların audit izi korunuyor.

## Dosyalar / Storage

- [ ] Private bucket'lar gerçekten private.
- [ ] Yetkisiz signed URL üretilemiyor.
- [ ] Orphan Storage objeleri kontrol edildi.
- [ ] Upload MIME ve dosya boyutu limitleri aktif.
- [ ] Geçici dosyalar gereksiz yere saklanmıyor.

## E-posta

- [ ] Resend sender domain doğrulanmış.
- [ ] RESEND_API_KEY yalnız server environment içinde.
- [ ] Alıcılar yalnız yetkili hedef gruplardan üretiliyor.
- [ ] Kampanya gönderimleri audit'e yazılıyor.
- [ ] Eski recipient / delivery kayıtları retention review'a dahil.

## Audit

- [ ] Kritik mutation'lar audit log oluşturuyor.
- [ ] Audit metadata gereksiz hassas veri içermiyor.
- [ ] Audit log yalnız yetkili roller tarafından görülebiliyor.
- [ ] 3 yıldan eski audit kayıtları retention review'a dahil.

## Backup

- [ ] Backup Git repository dışında.
- [ ] Backup şifreli.
- [ ] Backup parolası ayrı tutuluyor.
- [ ] Restore testi yapılmış.
- [ ] Normal backup'lar 30 günlük rolling retention politikasına tabi.
- [ ] Cutover backup'ları 90 günden uzun tutuluyorsa gerekçe kayıtlı.
- [ ] Restore testindeki geçici plaintext veri temizlenmiş.

## Data subject request

- [ ] Öğrenci anonimleştirme akışı staging'de test edildi.
- [ ] Guardian anonimleştirme akışı staging'de test edildi.
- [ ] Aktif ilişki bulunan kişinin yanlışlıkla silinmesi engelleniyor.
- [ ] Yasal saklama zorunluluğu bulunan finans kayıtları korunuyor.
- [ ] İşlem audit log'da görünüyor.

## Final karar

Tarih:

Sorumlu:

Sonuç:

- [ ] PASS
- [ ] PASS WITH FOLLOW-UP
- [ ] FAIL

Notlar: