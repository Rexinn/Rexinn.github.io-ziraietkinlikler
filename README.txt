© 2026 Tüm Hakları Saklıdır.

Bu yazılımın kaynak kodu, tasarımı, algoritmaları ve tüm bileşenleri eser sahibinin fikrî mülkiyetindedir.

Eser sahibinin yazılı izni olmaksızın kodun tamamının veya bir bölümünün kopyalanması, çoğaltılması, değiştirilmesi, dağıtılması, yayımlanması ya da ticari amaçlarla kullanılması yasaktır.

İzinsiz kullanım ve telif hakkı ihlalleri hâlinde yasal yollara başvurma hakkı saklıdır.

Geliştirici: Yiğit ERBİL
Telif Hakkı: © 2026 – Tüm Hakları Saklıdır.



ÇEKİLİŞ SİTESİ — CANLI (SUNUCULU) KURULUM REHBERİ

Klasör Yapısı:
- index.html        -> Ana sayfa
- css/style.css     -> Tüm tasarım ve mobil uyumluluk stilleri
- js/config.js      -> Sunucu (Firebase) bağlantı adresi ayarı
- js/state.js       -> Sunucu + yerel depolama senkronizasyonu
- js/qr.js          -> QR kod oluşturucu
- js/draw.js        -> Heyecanlı çekiliş ve yedek talihli motoru
- js/app.js         -> Arayüz, şifre kilidi ve yönetim paneli

HERKESİN TELEFONUNDAN KAYIT OLMASI İÇİN 2 ADIMLI KURULUM:

1. Ücretsiz Ortak Veritabanı (Firebase Realtime Database):
   a) https://console.firebase.google.com adresine girip ücretsiz yeni bir proje oluşturun.
   b) Sol menüden "Build" -> "Realtime Database" -> "Create Database" (Veritabanı Oluştur) seçin.
   c) Güvenlik kuralını "Start in test mode" (Test modunda başlat) olarak seçin.
   d) Size verilen adresi kopyalayın (örnek: https://cekilis-12345-default-rtdb.europe-west1.firebasedatabase.app).
   e) Bu klasördeki js/config.js dosyasını metin editörüyle açıp firebaseDatabaseUrl kısmına yapıştırın ve kaydedin.

2. Ücretsiz İnternette Yayınlama (Netlify Drop / Cloudflare Pages):
   a) https://app.netlify.com/drop adresine gidin (veya Cloudflare Pages / Neocities kullanın).
   b) Tüm bu klasörü sürükleyip bırakın.
   c) Size verilen https://...netlify.app adresini açtığınızda QR kod otomatik olarak bu canlı adresi gösterir!
   d) Katılımcılar kendi telefonlarından QR'ı okutup ad-soyad girdiğinde kayıtlar anında sizin Yönetim Panelinizde ve canlı ekranda görünür.

Notlar:
- Yönetim Paneli kısayol tuşu: Y (Varsayılan şifre: 1234).
- js/config.js boş bırakılırsa site yalnızca açıldığı cihazın hafızasında (Yerel Mod) çalışır.
