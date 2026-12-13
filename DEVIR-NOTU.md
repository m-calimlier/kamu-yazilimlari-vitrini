# Proje devir notu

Bu proje, Murat ÇALIMLIER tarafından geliştirilen, il/ilçe millî eğitim müdürlükleri ve okullardaki personelin işlerini kolaylaştıran masaüstü programlarının tanıtım sitesidir.

## Kaynak ve yayın

- GitHub: https://github.com/m-calimlier/kamu-yazilimlari-vitrini
- Ana dal: `main`. Statik HTML/CSS/JS; derleme veya bağımlılık gerekmez.
- Yerel önizleme için klasörde `python -m http.server 8765` çalıştırıp `http://localhost:8765/` açılabilir.
- Eski ChatGPT Sites yayını: https://murat-calimlier-program-vitrini.ripecloud16.chatgpt.site/ (GitHub'daki son indirme değişiklikleri bu eski yayında doğrulanmadı).
- GitHub + Vercel yayını isteniyor. 13 Aralık 2026 itibarıyla Vercel uygulama bağlantısı yeniden kimlik doğrulama istedi; Vercel'de proje veya dağıtım durumu doğrulanamadı. Önce mevcut projeleri kontrol et, yoksa GitHub reposunu Vercel'e import et. Framework: Other; kök dizin: `/`; build command yok; çıktı kök dizin. Ücretsiz Hobby planını seç ve projeyi GitHub'a bağla. Her main güncellemesi otomatik yayınlanmalı.

## Tasarım ve tercihler

Kullanıcı lacivert/altın renkli mevcut görünümü ve gerçek ekran görüntülerini beğeniyor. Düzeni, yelpaze şeklindeki ürün ekranlarını, animasyonları ve mobil uyumu koru. Üst barda adı Murat ÇALIMLIER aynı yazı karakteriyle gösterilir. WhatsApp iletişim bağlantısı sitededir. Profesyonel olmayan yürüyen karakter denemeleri kullanıcı isteğiyle kaldırıldı; yeniden ekleme.

## İndirme bağlantıları

- EDHS: https://github.com/m-calimlier/Ek-Ders-Hakedis-Sistemi/releases/tag/v1.0.20
- DoğruFatura: https://github.com/m-calimlier/DogruFatura/releases/tag/v1.2.1
- DoğruTemin: https://github.com/m-calimlier/DogruTemin/releases/tag/v4.5.0
- Görev Yollukları için bağlantı verilmedi; sahte bağlantı ekleme.

Bağlantılar `index.html` içindeki `programs` dizisindedir; belirli sürümlere sabittir, yeni sürümlerde güncellenmeleri gerekir. `vitrin.css` görünümü içerir. Üç PNG gerçek program ekranlarıdır.

## Sonraki kontrol

Vercel yayınını doğruladıktan sonra masaüstü ve mobil görünümü, ürün seçimi, üç GitHub bağlantısı ve WhatsApp düğmesini test et. GitHub'daki site ile Vercel yayınındaki sürümün eşleştiğini doğrula. Sitedeki kişisel telefon numarası zaten kullanıcı isteğiyle herkese açık iletişim düğmesinde kullanılmıştır.
