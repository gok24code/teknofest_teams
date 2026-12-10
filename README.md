# TTS · Teknofest Takım Takip Sistemi

ISUBÜ Teknofest takımları için üye kaydı, birim (yazılım / donanım / elektronik / mekanik) ve görev dağılımı ile haftalık ilerleme takip sistemi.

Hiyerarşi: **Admin → Danışman hoca → Kaptan → Üye.** Her katman yalnızca kendi altındakileri görür; arayüz de bu sırayla katman katman açılır (Admin › Danışman › Takım › Özet · Üyeler · Görevler · Yoklama).

| Adres | Kim kullanır | Ne yapar |
| --- | --- | --- |
| `/admin` | Yönetim | Danışman hesaplarını açar ve takımlara atar; takım oluşturur, arşivler, siler, takım bilgilerini düzenler. Genel Bakış'ta danışmanları, takımlarının durumunu (rapor gecikmesi, sınır aşan üye, açık görev) ve son hareketleri görür. Takım içinde danışmanın yapabildiği her şeyi yapabilir. |
| `/danisman` | Danışman hoca | **Ad + kendi şifresi** ile giriş. Yalnızca kendisine atanmış takımlarda: üye ekler/düzenler/siler, haftalık rapor girer (*İzinli* dahil), görev atar, kaptan ve üye şifresini yeniler, CSV indirir. Takım ayarlarına (ad, arşiv, silme) erişemez. |
| `/` | Takım kaptanı (telefondan) | **Takım + kaptan şifresi** ile giriş. Haftalık katılımı (*Geldi / Gelmedi*) ve üyelerin o hafta yaptığı işi girer; üye ekler/düzenler, görev atar. |
| `/uye` | Takım üyesi | **Okul numarası + üye şifresi** ile giriş (takımı otomatik belirlenir). Kendisine atanan görevlerin ilerlemesini bildirir. |

Teknoloji: Next.js (App Router, Server Actions) · Tailwind CSS · Cloudflare R2 (private bucket) · Vercel.

## Veri modeli

- **Danışman:** ad, unvan, iletişim, kendi şifresi; bir veya birden çok takıma atanır.
- **Takım:** ad, kaptan adı, danışmanı, Teknofest kategorisi, kaptan ve üye şifresi, devamsızlık sınırı.
- **Üye:** ad soyad, öğrenci no, telefon, bölüm, **birim** (yazılım / donanım / elektronik / mekanik / diğer) ve **uygulama planındaki görevi**.
- **Haftalık rapor:** hafta, tarih, özet, her üye için katılım durumu ve **o hafta yaptığı işin notu**; kimin girdiği (yönetim / danışman / kaptan).
- **Görev:** üyeye atanır; üye ilerleme yüzdesi ve not bildirir.
- **Aktivite kaydı:** danışman, kaptan ve üyelerin yaptığı değişikliklerin kısa kaydı (son 1000); admin Genel Bakış'ta ve danışman sayfasında görünür.

## Güvenlik

- **Admin oturumu:** `.env` içindeki `ADMIN_PASSWORD` ile açılır. Oturum sunucuda kayıtlıdır, açıldığı tarayıcıya bağlıdır ve `ADMIN_SESSION_MINUTES` (varsayılan 120 dk) sonunda biter. *Oturumlar* sayfasından kapatılabilir. Çerez `httpOnly`, `Secure`, `SameSite=Strict`, yalnızca `/admin` yoluna gönderilir.
- **Danışman oturumu:** 30 gün geçerlidir, çerez yalnızca `/danisman` yoluna gönderilir. Admin danışmanın şifresini değiştirdiği veya hesabı sildiği anda açık oturumları geçersiz olur.
- **Danışman yetkisi:** Her işlemde, güncel veri üzerinde hedef takımın o danışmana atanmış ve arşivlenmemiş olduğu yeniden doğrulanır; üye/görev/rapor kimlikleri de takıma göre kontrol edilir. Başka takımın sayfaları 404 döner. Takım oluşturma, arşivleme, silme, takım bilgileri ve danışman ataması yalnızca admin'dedir.
- **Kaptan oturumu:** Süresizdir. Kaptan şifresi (admin veya danışman tarafından) değiştirildiği anda tüm açık kaptan oturumları geçersiz olur. Takım arşivlenir veya silinirse de oturum düşer.
- **Kaptan yetkisi:** Yalnızca kendi takımında haftalık rapor girmek/düzeltmek, üye eklemek/düzenlemek/çıkarmak ve görev atamak/silmek. Rapor silemez, *İzinli* giremez; takım kimliği istemciden değil imzalı oturumdan alınır.
- **Şifreler:** Danışman, kaptan ve üye şifreleri bcrypt ile saklanır, geri okunamaz; oluşturulurken bir kez gösterilir.
- **Kaba kuvvet koruması:** Aynı IP'den 15 dk içinde 5 hatalı giriş → 15 dk kilit (admin, danışman, kaptan ve üye girişi ayrı ayrı).
- **SMS ile şifre sıfırlama:** Üye (`/uye/sifremi-unuttum`) ve danışman (`/danisman/sifremi-unuttum`) hesapları kayıtlı cep telefonlarına gönderilen 6 haneli tek kullanımlık SMS koduyla (5 dk geçerli, en fazla 5 deneme, 60 sn yeniden gönderim aralığı) yeni şifre belirleyebilir; kodlar tuzlu SHA-256 özetiyle saklanır, şifre yenilendiğinde açık oturumlar kapanır.
- **Diğer:** HSTS, clickjacking koruması, `nosniff`, `noindex`, kişisel veri içeren sayfalarda `no-store`, CSV'de Excel formül enjeksiyonu koruması.

## Kurulum

### 1. Cloudflare R2

1. **R2 → Create bucket** ile bucket oluşturun (ör. `tts`). Public erişimi **kapalı** bırakın.
2. **R2 → Manage R2 API Tokens → Create API token**: izin *Object Read & Write*, kapsam yalnızca bu bucket.
3. Son ekrandaki **Access Key ID**, **Secret Access Key** ve endpoint'teki Account ID'yi kaydedin.

### 2. Ortam değişkenleri

```bash
openssl rand -base64 24   # ADMIN_PASSWORD
openssl rand -base64 48   # SESSION_SECRET (isteğe bağlı)
```

| Değişken | Açıklama |
| --- | --- |
| `ADMIN_PASSWORD` | `/admin` şifresi (en az 12 karakter) |
| `ADMIN_SESSION_MINUTES` | Admin oturum süresi, dakika (varsayılan 120) |
| `SESSION_SECRET` | *İsteğe bağlı.* Boşsa ilk çalışmada rastgele bir anahtar üretilip private bucket'ta (`tts/signing-secret.json`) saklanır. Doluysa en az 32 karakter olmalı. |
| `R2_ACCOUNT_ID` | Cloudflare hesap ID'si |
| `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` | R2 API token bilgileri |
| `R2_BUCKET_NAME` | Bucket adı |
| `NETGSM_USERCODE` | Netgsm abone numarası (SMS şifre sıfırlama için) |
| `NETGSM_PASSWORD` | Netgsm API alt kullanıcı şifresi |
| `NETGSM_MSGHEADER` | Netgsm onaylı gönderici başlığı |

> Geliştirmede `R2_ACCOUNT_ID` boşsa veri yerel `.data/` klasörüne yazılır. Production'da R2 zorunludur.
> Geliştirmede `NETGSM_*` değişkenleri boşsa doğrulama kodları gerçek SMS yerine sunucu konsoluna yazdırılır. Production'da Netgsm değişkenleri zorunludur.

### 3. Çalıştırma

```bash
npm install
npm run dev
```

### 4. Vercel

1. Projeyi GitHub'a gönderin, Vercel'de **Add New → Project** ile içe aktarın.
2. **Settings → Environment Variables** altına tüm değişkenleri ekleyin.
3. Deploy edin. (IP tabanlı giriş kilidi Vercel'in `x-vercel-forwarded-for` başlığına dayanır.)

## Kullanım

1. `/admin` → **Danışmanlar**: danışman hocaları ekleyin (şifreyi boş bırakırsanız güçlü bir şifre üretilir). Danışman `/danisman` adresinden adını seçip bu şifreyle girer.
2. `/admin` → **Takımlar → Yeni takım**: takımı oluşturun ve danışmanını seçin (veya aynı formda yeni danışman açın). Kaptan şifresi (ve yeni danışmanın şifresi) bir kez gösterilir; kaptana takım adı ve şifreyi iletin.
3. Üyeleri girin (admin, danışman veya kaptan): her üye için **birim** seçin ve **görevini** yazın. Excel'den `ad soyad, numara, telefon, bölüm, birim, görev` sütunlarını yapıştırabilirsiniz. Üye girişi için takımın **Şifreler/Ayarlar** sekmesinden üye şifresi belirleyin.
4. Kaptan telefondan her hafta **“N. hafta raporunu gir”** ile katılımı işaretler ve her üyenin o hafta yaptığı işi yazar.
5. Danışman kendi takımlarını **Özet · Üyeler · Görevler · Yoklama** sekmelerinden yönetir. Admin, Genel Bakış'ta danışmanları ve takımlarının durumunu, son hareketleri görür; ayrıntı için danışmana ve takıma iner. CSV çıktısı birim, görev ve haftalık notları da içerir.
