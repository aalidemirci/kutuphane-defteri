# Kütüphane Defteri — Genel Tasarım ve Geliştirme Planı

*Tarih: 21.09.2026 · Durum: **TASLAK v2**. Denetimden geçti: 124 bulgu, işlenişi
§19'da. Kararlar: on iki kullanıcı kararı alındı (§2.1). Kalan kararlar varsayılanla
ilerler (§15). Kanıt dayanağı:
[keşif raporları](../kesif/2026-09-21-kesif-raporlari.md) (R1-R9) ·
[tasarım denetimi](../kesif/2026-09-21-tasarim-denetimi.md) (GA/KM/UY/SU/EK
bulguları)*

---

## 1. Altmış saniyede proje

Kütüphane Defteri, bir okul kütüphanesinin işlerini yürüten çevrimdışı bir masaüstü
programıdır (Windows 10/11 + Pardus). Kapsadığı işler:

- katalog ve etiket;
- üyelik, ödünç ve iade, sınıf kitaplığına teslim;
- sayım;
- komisyon ve ayıklama;
- Taşınır Mal Yönetmeliği (TMY) hazırlık çıktıları.

Kardeşlerinden tek farkı şudur: aynı okul ağındaki **bilgisayarlar ve etkileşimli
tahtalar kataloğu tarayıcıyla tarayabilir**. Bu tarama salt okurdur ve kişisel veri
içermez.

**Köken.**
- İş mantığı: OYS'nin (okulapp) `apps/kutuphane` modülü (ADR-0040, K1-K5 turları, ön
  yüzde KF1-KF6).
- Masaüstü, paketleme ve okul çekirdeği iskeleti: **kelebek-sinav (KS)**. KS,
  disiplin-defteri'nden (DD) türetildi ve masaüstü katmanında onu geride bıraktı
  (R7 §A1-A5).
- DD'den yalnız tatil takvimi ve iş günü aritmetiği alınır, o da uyarlanarak (§6.1).

| Katman | Teknoloji |
|---|---|
| Backend | Django 5.1 + DRF 3.15, **SQLite** (WAL, `synchronous=FULL`), Python 3.12 (KS sabitlemeleri) |
| Evrak | WeasyPrint 68 + openpyxl + pypdf (KS), tek kapı `shared/pdf.py`, gömülü DejaVu · QR: **segno** · 1D: bağımlılıksız **`shared/barcode128.py`** (Code128-C) |
| Yönetim arayüzü | React 18 + TS + Vite 6 + Tailwind (KS M3 kiti) |
| Ağ kataloğu | WSGI uygulaması. Django'nun istek zincirini, middleware'ini ve ORM'sini **kullanmaz**, yalnız `django.template` kullanır. Sunucu tarafında sade HTML üretir, JavaScript yoktur. SQLite'a salt okur bağlanır |
| Masaüstü | pywebview + **iki** waitress dinleyicisi. Yönetim: 127.0.0.1, rastgele port. Katalog: 8765 portu, varsayılan kapalı. Sistem tepsisi: Windows'ta pystray, Linux'ta Qt |
| Paket | Windows: PyInstaller onedir + Inno Setup (**yönetici kurulumu**) · Linux: `.deb` (KS hattı) |
| Güvenlik | **Zorunlu** yönetici parolası · Fernet alan şifrelemesi: adlar, okul no, kart no ve kişi metinleri · kimlik alanları için HMAC **kör indeks** · şifreli yedek · görevli/yönetici kipi |
| Sürüm | CalVer (`VERSION`) + `surum.json` damgası + GitHub Release (denetim buradan) + indir.okulapp.org (elle indirme alanı; T11, 27.09.2026 kullanıcı kararı) |

Geliştirme ve test yalnız Docker'da yapılır, host'a Python ya da Node kurulmaz.
Kapı zinciri `scripts/gates.sh` KS'den gelir ve **F0'dan itibaren** CI'da koşar.

---

## 2. Verilmiş kararlar

### 2.1 Kullanıcı kararları (21.09.2026; U13 23.09.2026)

| # | Konu | Karar | Sonucu |
|---|---|---|---|
| U1 | Hukuki konum | **Tam kapsam, yerel araç** | Program bütün işlevleri kapsar. "Bakanlık sisteminin yerine geçer" iddiası taşımaz (§3). Açık ve belgelenmiş dışa aktarımla geçişe hazır durur. Bakanlık sistemi ödünçte kullanılmaya başlarsa bir çıkış planı vardır (§3) |
| U2 | Ağdan kim erişir | **Okul/kütüphane bilgisayarları + etkileşimli tahtalar** | Öğrenci telefonları v1 dışındadır. Tahtalar ayrı VLAN'da olduğu için ağ talebi gerekebilir. Bu, saha hattında erken başlar (§14.2) |
| U3 | Katalog ne zaman açık | **Program tepside çalışır** (okulzili deseni) | Çarpı düğmesi pencereyi gizler, programı kapatmaz. Oturum açılışında kendiliğinden başlar. Katalog açıkken **boşta kalma uykusu** engellenir; kullanıcının başlattığı uyku engellenmez (§4.5) |
| U4 | Kurulum yetkisi | **Kurucu her zaman yönetici ister** (okulzili deseni) | Program Files'a kurulur. Güvenlik duvarı kuralı kurulumda eklenir. Her güncelleme de yönetici (BTR) ister (§16) |
| U5 | Masayı kim kullanır | **Öğrenci görevliler de: iki kip** | Yönetici parolası **zorunludur**, sihirbazın ilk adımıdır. Görevli kipi yalnız dolaşım masasını ve katalog okumayı açar (§4.4) |
| U6 | İlk katalog girişi | **Excel (asıl yol) + isteğe bağlı AI köprüsü** | Doğrudan Excel içe aktarma yeniden yazılır. AI köprüsünde listeyi dış hizmete kullanıcı taşır, program kendisi bağlanmaz (§8) |
| U7 | Mevcut barkodlar | **Yok, yeniden etiketlenecek** | Barkod şemasını program belirler: salt rakam, Code128 (§7). Kitaptaki eski damga ya da defter no **isteğe bağlı** sütunla yakalanır |
| U8 | Ad | **Kütüphane Defteri** | Kısa ad `kutuphane-defteri`, önek **KD**. TMY'deki resmî defter çıktısı "Taşınır Kütüphane Defteri dökümü" diye adlandırılır |
| U9 | Masadan dosya erişimi riski | **Şifrele + ayrı masa hesabı** | Okul no ve kart no da şifrelenir, eşleştirme HMAC kör indeksle yapılır (T14; KS'den bilinçli sapma). Kurulum belgesi yönetici yetkisi olmayan bir **kütüphane masası Windows hesabı** ve BitLocker önerir (§4.3, §4.5) |
| U10 | Ağ kataloğu izni | **Okul BTR'sinin bilgisi yeterli** | Program, BTR ve müdür imzalı bir "Ağ Hizmeti Bilgi Notu" üretir, not okulda saklanır. Yönerge metni ve ilçe yolu kullanıcıya sunuldu; bu seçim bilinçli bir karardır (§3, §16) |
| U11 | Sınıf kitaplığı / öğretmene toplu teslim | **v1'e alınır** | "Teslim" ödünç değildir, Yön. Md. 18 sayı sınırı uygulanmaz. Teslim listesi basılır, geri alma toplu okutmayla yapılır. Sayımdaki yeri TMY 32/5'e **kıyasen** belirlenir, sayım kurulu seçer (§9-11) |
| U12 | Kartını unutan öğrenci | **Kartsız ödünç yalnız yönetici kipinde** | Görevli kipinde kart şarttır. Yönetici kipinde okul no ile ve gerekçeli ödünç verilebilir. "Kartı yenile" akışı eski numarayı iptal eder (§4.4) |
| U13 *(23.09.2026)* | ISBN ile künye getirme | **İki kaynak + iki yol, varsayılan KAPALI, F3 ile** | Kaynak sırası: önce Kültür ve Turizm Bakanlığı halk kütüphaneleri kataloğu, bulunamazsa Open Library. Çalışma yeri: hem program içinde (ayarla açılır) hem de internetsiz masa için "ISBN listesini dışa aktar → internetli cihazda doldur → geri aktar" dosya yolu. Zamanlama: F3 (§8.5, §14.1) |

### 2.2 Teknik kararlar (bu belgenin önerisi — itiraz edilebilir)

| # | Karar | Gerekçe |
|---|---|---|
| T1 | **Temel KS'dir.** `desktop/`, `packaging/`, `shared/`, okul çekirdeği, FE `ui/` ve `lib/` KS'den alınır. Değişen her dosya §12'de UYARLA sınıfındadır | KS 149 commit ve saha kullanımıyla DD'nin masaüstü kusurlarını kapattı (R7) |
| T2 | Ön yüz kiti **KS'nin M3 kitidir**, Mürekkep taşınmaz | 12 ortak bileşenin prop'ları aynı (R3 §4) |
| T3 | **İki ayrı sunucu.** Yönetim sunucusu KS'deki gibi kalır. Katalog için ayrı bir waitress kullanılır; ayrı WSGI uygulaması Django'nun istek zinciri, ORM'si ve URLconf'u olmadan çalışır | Tek sunucu + izin listesi yönetim API'sini ağa açardı. waitress'in çoklu `listen` özelliğinde uygulama ve iş parçacığı havuzu ortaktır (R9 §2) |
| T4 | Ağ kataloğu **sunucu tarafında HTML** üretir, JavaScript yoktur | Eski tahta tarayıcılarında çalışır, CSP sıkı tutulabilir |
| T5 | **HTTP**, doğrudan IP, adres ve yer imi kullanılır. TLS ve mDNS yoktur | Kişisel veri yok. OYS'nin sertifika dağıtım yükü (R8 §2d). mDNS VLAN'lar arasında çalışmaz (R8 §2c) |
| T6 | **Katalog alanları asla şifrelenmez.** Kişi verisi taşıyan alanlar §6.3 listesine göre şifrelenir | Şifreli alanda DB araması yapılamaz. Katalog, program kilitliyken de çalışmalıdır |
| T7 | Türkçe arama için `search_key`, sıralama için `sort_key`, `author_sort_key` ve `subject_sort_key` alanları eklenir. Hepsi TR katlamalıdır | SQLite'ın LIKE'ı ve BINARY sıralaması Türkçe harflerde çalışmaz. Yön. Md. 8/1-a ve 11/1 yazar, eser adı ve konuya göre alfabetik katalog ister |
| T8 | Barkod **salt rakamdır**, Code128-C ile basılır. Üreteç bağımlılıksızdır: `shared/barcode128.py`, bilinen test vektörleriyle | TR-Q klavyede okuyucunun "-" karakteri "*" olur (R3 §2). Harfli kodlarda ı/i karışması da beklenir. Rakam bu sorunları ortadan kaldırır |
| T9 | Celery yoktur. Periyodik işler **"gün değişimi kapısından"** geçer: açılışta ve süreç içinde saatte bir, son çalışma tarihi bugünden eskiyse günlük yedek, rotasyon, saklama taraması ve IP denetimi koşar | Program tepside günlerce açık kalabilir. KS'nin "her gün yeniden açılır" varsayımı geçersizdir (SU-17, EK-17) |
| T10 | SMS, veli bildirimi ve bildirim modülü yoktur. Yerine **tek kişilik iade hatırlatma pusulası** gelir | Veli verisi toplanmaz |
| T11 *(v4: 27.09.2026)* | **Dış istek yalnız kullanıcının başlattığı iki kapıdan çıkar:** (1) **güncelleme denetimi** — "Şimdi denetle" düğmesiyle, **GitHub Release'ten** (`api.github.com`; kurulum dosyası `github.com`'dan, SHA-256 doğrulamalı). GitHub'a ulaşılamazsa ileti dürüsttür: "GitHub'a ulaşılamadı; okul ağında engellenmiş olabilir. Yeni sürümü indir.okulapp.org'dan elle denetleyebilirsiniz." — program indir.okulapp.org'a istek ATMAZ, o alan paketlerin elle indirildiği yerdir; (2) **ISBN ile künye sorgusu** (U13, §8.5) — ayarla açılır, **varsayılan kapalıdır**, her sorguyu kullanıcı başlatır. Başka hiçbir dış bağlantı yoktur: **açılışta ağ yok, telemetri yok, kişisel veri çıkmaz** (koruma testleri: `apps/okul/tests/test_dis_istek_kapilari.py` kaynak düzeyinde, `desktop/tests/test_acilista_dis_istek.py` gerçek açılışta ve gün değişimi kapısının işlerinde ağ tuzağıyla — F11 düzeltme turu D-8) | *v4 (27.09.2026 kullanıcı kararı, F5 ekleri 15 kapandı):* denetim GitHub'da kalır; manifest yolu açılmadı. MEB ağında GitHub engellenebilir (R6 §4) — bu yüzden ulaşılamama iletisi elle indirme alanını gösterir. KS'nin UpdateBanner'ı her açılışta dış istek atıyor (EK-5). U13'ten önce tek kapı vardı; künye sorgusu ikinci kapıyı açar, ama ilkenin özü (kullanıcı başlatır, açılışta ağ yok, dışarı kişisel veri çıkmaz) korunur. Cümlenin bütün kopyaları eşitlenir: CLAUDE.md §3, `docs/kurulum.md`, `HakkindaPage.tsx`, `denetimOlayi.ts`, §5.9 E3 |
| T12 | Servis katmanı baştan alt modüllere bölünür | KS'de `services.py` 2.800 satıra şişti (TB12) |
| T13 | OpenAPI ve drf-spectacular yoktur. Tipler elle yazılır, serializer alan listesi anlık görüntüyle test edilir | KS/DD kalıbı |
| T14 | **Kör indeks.** Okul no ve kart no için `HMAC-SHA256(HKDF(DEK, "kd-kor-indeks"), normalize(değer))` hesaplanır. Tam eşleşme bu indeksle yapılır, sıralama Python'da yapılır | U9. KS'nin "BLIND INDEX YOKTUR" kararından (crypto.py:28) bilinçli sapmadır. Okuma geçmişi okul no ve kart no üzerinden kişiye bağlanıyordu (GA-1, KM-3) |
| T15 | `PRAGMA synchronous=FULL`. Temiz kapanış işareti yoksa pano "son işlemleri kontrol edin" kartını gösterir | WAL + NORMAL kipi elektrik kesintisinde son işlemleri geri alabilir. Dolaşımda bu sessiz kayıp demektir (SU-18) |
| T16 | **Kip durumu tek süreç içi nesnedir** (`KipDurumu`). Onu KipMiddleware, tepsi ve katalog kontrolü okur. Masaüstü ile backend arasında tek kanal vardır: `desktop/katalog_kontrol.py`, açılışta backend'e **kanca** olarak kaydedilir | Tepsi ve katalog sunucusu HTTP dışında kalır. Aksi hâlde iki durum kaynağı ve tanımsız kontrol kanalı doğar (GA-8, UY-17) |
| T17 | `SECRET_KEY` KS'deki gibi sabit kalır. Program imza, oturum ve CSRF kullanmaz; katalog imza ve çerez kullanmaz | Anahtarı "kurulumda üretmek" yönetici kurucuda uygulanamaz ve bugün bir etkisi yoktur (GA-14). İmza gerektiren bir özellik eklenirse ilk açılışta rastgele üretilir |

### 2.3 Kimlik sabitleri (F0'da toplu — KS/DD kalıntısına sıfır tolerans)

| Öğe | Değer |
|---|---|
| Ortam değişkeni öneki | `KD_*`. KS adları alınır. **`CATALOG_DIR` ve `COURSE_ALIAS_FILE` alınmaz**, çünkü ders çizelgeleri bu projede yok. `KD_UPDATE_REPOSITORY` yalnız geliştirme ve test içindir (öntanımlı proje deposu); güncelleme denetimi GitHub Release'ten yapılır (T11 v4, 27.09.2026 kullanıcı kararı — önceki metin "manifestten" diyordu). `KD_KATALOG_PORT` ve `KD_KATALOG_HOST` yalnız geliştirme ve test içindir; gerçek kaynak `KatalogAyari`dır |
| Veri dizini | `%LOCALAPPDATA%\KutuphaneDefteri` · XDG `kutuphane-defteri` |
| Oturum | çerez `kd_oturum`, başlık `X-KD-Token` |
| Yedek | `.kdbak`, MAGIC `KDBAK\x02`, HKDF bilgisi `KutuphaneDefteri/backup/...` · kör indeks HKDF bilgisi `kd-kor-indeks` |
| Windows | yeni Inno AppId GUID · mutex **`KutuphaneDefteri` ve `Global\KutuphaneDefteri`**. Inno `AppMutex` **kullanılmaz**; kapatma yolu §4.2-5'tedir · adlı olaylar `KutuphaneDefteri.Goster` / `.Kapat` · AUMID `KutuphaneDefteri.Desktop` · exe `kutuphane-defteri.exe` |
| Paket | `kutuphane_defteri.spec`, `rthook_kd.py`, logger `kutuphane_defteri`, iş parçacıkları `kd-wsgi` / `kd-katalog` / `kd-tepsi` (yalnız Windows) / `kd-gunluk` |
| Güvenlik duvarı | `Kutuphane Defteri Katalog` (ASCII) · port kaynağı HKLM kayıt defteri değeri (§5.7) |
| Site / dağıtım | palet `kd`, `src/data/kd-release.json`, R2 `kutuphane-defteri/` (elle indirme alanı; manifest yok, program oraya istek atmaz — T11 v4; F11 düzeltme turu D-10) |

**Kimlik kalıntısı taraması** (F0 kapısı): büyük/küçük harfe duyarsız ve TR
katlamalıdır. Kaynak kodu, basılı evrak şablonlarını ve ön yüz metinlerini kapsar.
- **Kalıplar:** `kelebek`, `ks[_:-]`, `x-ks-`, `ksbak`, `disiplin[ _-]?defteri`,
  `disiplindefteri`, `x-dd-`, `ddbak`.
- **Kullanılmayanlar:** yalın "disiplin" ve "sınav". Meşru metinde yanlış pozitif
  üretirler. Gerekirse dosya adıyla muafiyet verilir (EK-25).

---

## 3. Hukuki konum ve mevzuat çerçevesi

### Otomasyon şartı

Okul Kütüphaneleri Yönetmeliği (RG 23.11.2024/32731) iki ayrı şeyi "Bakanlıkça
belirlenen" diye niteler:
- **Yön. Md. 9/2:** otomasyon sistemini;
- **Yön. Md. 8/1-a ve 11/1:** kataloglama ve sınıflama sistemini.

Yön. Md. 11/2, 16/2, 16/3, 17, 18 ve 20-23 ise yalnız "(kütüphane) otomasyon sistemi" der
(KM-6, EK-14).

**Bakanlık sistemi.** İkincil basına göre MEB, 14.09.2026 öncesinde "Okul
Kütüphaneleri Otomasyon Sistemi"ni devreye aldı. Resmî duyuru, adres ya da aktarım
biçimi bulunamadı (R5 §5).

**Sınıflama.** 2024 metni sınıflama sistemini adlandırmıyor, yeni bir Bakanlık
belirlemesi de bulunamadı. Mülga 2001 yönetmeliğinde Dewey ve AAKK II yazıyordu.
Bu yüzden:
- sınıflama kodu **serbest alandır**;
- Dewey fiilî standart (DOS) olarak kullanılır;
- ağ kataloğundaki `/konular` gezinmesi "DOS" notuyla sunulur ve kapatılabilir;
- AI köprüsünde "Dewey" yerine "sınıflama kodu (tahmini)" denir.

### Program nasıl konumlanır

1. **Konum dili.** Program kendini "okulun kütüphane işlerini yürüttüğü yerel araç"
   diye tanıtır. Bu kural arayüzü, kılavuzu, siteyi **ve evrakı** kapsar. Kartta (E2)
   ya da ilişik belgesinde (E5) madde atfı basılacaksa şu kalıp kullanılır: "… Yön. Md.
   20'de öngörülen kullanıcı kartının okulca düzenlenen yerel karşılığıdır; Bakanlık
   otomasyon sistemindeki kaydın yerine geçmez." (KM-7)
2. **Dışa aktarım.** Birinci sınıf bir özelliktir. Şema tek ve sürümlüdür (§8.4).
3. **Çıkış planı (U1).**
   - S5 cevabı Bakanlık sisteminin kullanıldığını gösterirse "Bakanlık sistemi
     kullanımda" ayarı açılır (F10).
   - Ayar açıkken mutabakat, ilişik ve kart akışlarında "bu işlemi Bakanlık
     sisteminde de yapın" hatırlatması ve "yapıldı" işareti çıkar.
   - Bakanlık sistemi ödünçte fiilen kullanılıyorsa yerel **kişisel** ödünç kaydı
     durdurulur ve mevcut kayıtlar ilk saklama döngüsünde imha edilir. Bu kipin
     ayrıntısı **S5 cevabına kadar tasarlanmaz** (A22): dolaşım masasının o kipteki
     davranışı, ilişik, gecikme ve sayım etkileşimi Bakanlık sisteminin gerçek
     işleyişine göre yazılacak.
   - Katalog, etiket, sayım, komisyon ve ağ kataloğu sürer (KM-8).

### TMY

Resmî taşınır kaydı KBS/TKYS'dedir. Program yalnız hazırlık çıktısı üretir.

Ödünç ve iade TMY anlamında giriş ya da çıkış **değildir**:
- TMY 13/1'deki çıkış hâlleri arasında ödünç yok.
- TMY 23/4'e göre kütüphane materyali "Taşınır Teslim Belgesi düzenlenmeden idarelerin
  ödünç takip sistemleri ile takip edilir".

Bu tespit sayım (§9-10) ve teslim (U11) kurallarının dayanağıdır (KM-5, KM-16).

Süreli yayınlar için VİF düzenlenmez (TMY 10/1-a-4). Cilt birliği sağlananlar ancak
ciltletildikten sonra kayda alınır (15/4). Bu yüzden ciltsiz süreli yayın Taşınır
Kütüphane Defteri dökümüne girmez (§8.4).

### MEB Bilgi ve Sistem Güvenliği Yönergesi

| Madde | Metin ve uygulaması |
|---|---|
| 11/7 | Aynen: "Kurum ağına sistem yöneticisinin bilgisi dışında herhangi bir **aktif ağ cihazı** eklenemez." Programın dinlediği port bu hükme ancak ihtiyatlı yorumla girer |
| 4/1-s | "Sistem yöneticisi": Başkanlığın uygulama ve sistemden sorumlu bilişim personeli ya da İl/İlçe MEM'deki MEBBİS Yöneticisi veya onun sorumluluğundaki bilişim personeli. Okul BTR'si ve müdür bu tanıma girmez. **U10 bu tanım bilinerek BTR'nin bilgisiyle yetinir.** Belgede "sistem yöneticisi" geçtiği her yerde 4/1-s anlamındadır |
| 11/9 | Kurum içi sunucu ve bilgisayarlara uzaktan erişim, zorunlu hâllerde Başkanlık onayıyla yapılır. 11/22'deki örneklere (rdp, ssh, telnet) göre bu hüküm yönetim erişimini anlatır; HTTP katalog bu kapsamda görünmüyor, ama yoruma açık |
| 5/11, 11/22 | Port ve hizmet açmayı asıl bağlayan hükümler. MEBNET'teki erişim ve port yönetimi Başkanlıktadır, 80/443'e öncelik verilir |
| 11/16 | Erişim hakkı yetkisiz kişilere verilemez |
| U10 kararı | Okul BTR'sinin bilgisi yeterli sayıldı. BTR ve müdür imzalı bilgi notu (§5.9) okulda saklanır. İlçe bildirimi gerekirse aynı not üst yazının eki olarak kullanılır |
| 11/8, 11/23 | Program **yalnız kurum demirbaşı bilgisayara** kurulur. Sihirbazda "bu bilgisayar okul demirbaşıdır" onayı ve demirbaş no alanı bulunur (KM-18) |
| 11/25 | Ağ kataloğunda veri toplayan form yoktur. Arama bir GET sorgusudur ve kaydedilmez |
| 11/20-21 | Program erişim noktası kurmaz; DHCP, DNS, proxy ya da NAT sunmaz |
| 14/3 | İnternet sitesi bağlamındadır. Ağ içi katalog bu kapsamda görünmüyor, ama yoruma açık |
| 11/23 ve 11/3-h/ı | Program veriyi buluta aktarmaz. İsteğe bağlı AI köprüsünde ise kitap listesini dış bir hizmete **kullanıcı** taşır. Bu adım bu hükümlerle çatışabilir; sorumluluk kullanıcıdadır ve asıl yol Excel'dir (KM-26) |
| 5/8, 6/7 | Öğretmen, öğrenci ve veliye ait kişisel bilgilerin üçüncü kişilerle paylaşılması yasaktır. **Kişisel veri paylaşımı yasağını kuran hükümler bunlardır; 11/8 değildir** (11/8 kişisel bilişim kaynaklarıyla ilgilidir). ISBN künye sorgusunda (§8.5) dışarı yalnız normalize ISBN çıkar; kural koruma testiyle kilitlenir |
| 11/12, 11/19, 11/22 | *(U13 eki, 23.09.2026)* Künye sorgusunun **operasyonel** engeli: kategorisi olmayan adrese erişim izni verilmez, talep Yardım Masası'ndan açılır (11/12) · MEBNET'te SSL denetimli proxy ve MEB kök sertifikası vardır, istemci sistem sertifika deposunu ve sistem proxy'sini kullanmak zorundadır (11/19) · port önceliği 21/80/443'tedir, Bakanlık ucu 210 portundadır (11/22). Sınama S15'tedir |
| 11/18 | Kurum bilgisayarına cep telefonu, mobil modem ya da kişisel erişim noktası bağlanarak MEBNET dışı bağlantı alınamaz. §8.5'teki çevrimdışı yol bu yüzden **ayrı cihaz** demektir, aynı cihaza ikinci hat değil |

### KVKK

**Dayanak.** 5/2-ç (hukuki yükümlülük). Yükümlülüğü kuran hükümler: Yön. Md.
8/1-f, 16/2, 16/3, 18 ve 23 (ödünç kaydı, iade takibi, ayrılışta iadenin sağlanması).
Program, Bakanlık sistemine erişilene dek bu yükümlülüğün yerine getirildiği yerel
araçtır (KM-8).

**Profil yasağı.** Nedeni şudur: ödünç verisi KVKK md. 6'ya kayabilir, 6/3'te ise genel bir
hukuki yükümlülük bendi yoktur. Bu yüzden şu kurallar CLAUDE.md'ye ve testlere girer
(KM-14):
- üye bazında konu ya da sınıf dağılımı üretilmez;
- şube × konu kırılımı en az k farklı üye eşiği olmadan yapılmaz;
- not ya da başarı verisi alanı eklenmez;
- adlı okuma sıralaması ağa, panoya, E9'a ve velilerle paylaşılabilecek raporlara
  girmez;
- Kılavuz 7'deki ödül için iç çıktı yalnız yönetici kipinde, "iç kullanım" ibaresiyle
  basılır.

**Aydınlatma metni (E13).** KVKK md. 10/1'in asgari unsurlarını taşır:
- veri sorumlusu: Millî Eğitim Bakanlığı — okul müdürlüğü;
- amaçlar;
- hukuki sebep: 5/2-ç ve yukarıdaki maddeler;
- kaynaklar: e-Okul listesi ve masa;
- kimlerin gördüğü, **masadaki öğrenci görevliler dahil**;
- Bakanlık sistemine geçişte taşınabilirlik;
- saklama süreleri (§6.4);
- KVKK md. 11 hakları ve başvuru yolu.

Metin **e-Okul aktarımından önce** duyurulur (KM-13).

**ISBN künye getirme (U13, §8.5) bu metne satır EKLEMEZ:** dışarı yalnız esere ait
ISBN çıkar, gerçek kişiye ilişkin bir bilgi çıkmaz (KVKK md. 3/1-d), bu yüzden KVKK md. 10
yükümlülüğü doğmaz. Özelliği anlatan satırlar E3 BTR bilgi notuna (§5.9), Hakkında
sayfasına ve `docs/kurulum.md`'ye girer.

**Ödünç ≠ okuduğu kitap.** Öğrenci bazlı ödünç sayısı öğretmene ya da e-Okul'a
aktarılmaz; yalnız sınıf düzeyinde toplam verilir. Bu, amaç sınırlamasının gereğidir
(SU-24).

### Mevzuat metinleri depoya girer (F0)

- Okul Kütüphaneleri Yönetmeliği ve Uygulama Kılavuzu.
- evrakmotoru/mevzuat'taki **tam metinler:** Bilgi ve Sistem Güvenliği Yönergesi,
  6698 sayılı KVKK, Aydınlatma Yükümlülüğü Tebliği, TMY (5/8, 10/1, 13/1, 15/4, 23/4,
  24, 27, 28, 31, 32, 34 dahil).
- TBK md. 92-93 alıntısı: sürenin hesaplanması ve son günün tatile rastlaması. İade
  tarihi kaydırmasının kıyas dayanağıdır (§9-5).
- Kişisel Verilerin Silinmesi, Yok Edilmesi veya Anonim Hâle Getirilmesi Hakkında
  Yönetmelik: resmî kaynaktan birebir alınır.
- Ortaöğretim Kurumları Yönetmeliği'nin ilgili maddeleri.

Her atıf bu metinlerden doğrulanır (KS kuralı) (KM-22).

### Okul türü

- Yön. Md. 19'daki kayıp bedeli yalnız ortaöğretimde uygulanır. `SchoolConfig.kademe` ile
  açılır.
- İlkokulda sınıf kitaplığı zorunludur (Yön. Md. 4/1-i, 5/1). U11 teslim akışı bunu
  karşılar.

---

## 4. Mimari

### 4.1 Süreç modeli

```
kutuphane-defteri.exe (tek süreç, tek kopya kilidi, KipDurumu tek nesne)
├── ana iş parçacığı: pywebview penceresi (gizlenebilir)
│     Linux: Qt olay döngüsü + QSystemTrayIcon (webview.start'tan önce kurulur)
├── kd-wsgi      waitress 127.0.0.1:<rastgele> → Django (tam API + SPA)
│                  SessionToken · RestartRequired · AppLock(423) · KipMiddleware
├── kd-katalog   waitress <dinleme adresi>:8765 (ayarla açılır) → katalog WSGI
│                  yalnız GET/HEAD · sqlite3 mode=ro + query_only + authorizer
├── kd-tepsi     yalnız Windows: pystray (daemon olmayan; Çık'ta icon.stop())
└── kd-gunluk    saatlik "gün değişimi kapısı" + uyku engelleme sahibi
```

**Değişmezler** (testle kilitlenir, §5.10):

- Yönetim `BackgroundServer`'ı `DEFAULT_HOST` (127.0.0.1) dışında bir host kabul etmez.
  0.0.0.0 yalnız `desktop/katalog_server.py` içinde geçer.
- Katalog uygulaması Django URLconf'unu, ORM'yi ve `django.db`'yi **import etmez**.
  Şablonlarında `{% url` ve `{% load` geçmez.
- Katalog uygulaması `HTTP_COOKIE` okumaz ve çerez yazmaz.
- **Ağ Kataloğu hiçbir dış bağlantı açmaz** (U13 eki, 23.09.2026). Katalog uygulaması
  ve şablonları dış istemci içermez: kaynak import taramasında `urllib.request`,
  `http.client`, `socket` ile giden bağlantı ve ISBN künye modülü bulunmaz. Program
  tek süreç olduğu için bu bir **kod yolu değişmezidir**; künye sorgusu yalnız
  yönetim yüzeyinden, kullanıcının eylemiyle çıkar (§8.5). Katalogtan gelen hiçbir
  istek dış ağa çıkmaz.
- Katalog yalnız `prepare_django` tamamlandıktan sonra kalkar.
- Yönetim portu hiçbir ekranda ya da belgede ilan edilmez. Program içindeki katalog
  bağlantıları 127.0.0.1 üzerinden değil seçili LAN IP'siyle kurulur ve harici
  tarayıcıda açılır. Çerezler portlar arasında yalıtılmadığı için bu gereklidir
  (GA-16).

### 4.2 Açılış ve kapanış

KS sırası izlenir: kilit → belirteç → sürüm damgası → bütünlük → yedek → migrate →
yönetim sunucusu → sağlık denetimi → WebView2 → pencere. Farkları:

1. **İkinci açılış.**
   - `lock.acquire()` hata fırlatmaya devam eder.
   - Pencereyi gösterme sinyali ayrı bir yardımcıdadır (`lock.signal_running_instance`).
     Yalnız bayraksız normal açılışta gönderilir: çalışan kopyanın penceresi öne gelir
     ve ikinci süreç 0 koduyla çıkar.
   - `--geri-yukle`, `--autotest` ve `--pdf-duman` çalışan bir kopya bulursa **2**
     koduyla çıkar. `--geri-yukle` şu iletiyi gösterir: "Program tepside çalışıyor.
     Tepsideki simgeden Çık'ı seçip yeniden deneyin." (GA-11, UY-9)
2. **Katalog.** Ayar açıksa ve güvenlik duvarı denetimi geçerse (§5.7) kalkar. Önce
   kendini sınar:
   - `api/` altındaki bütün desenler katalog portunda 404 döner;
   - `/` yolu katalog şablonunun imzasını döndürür.

   Sınama geçmezse katalog kapanır ve Ağ Doktoru'na kayıt düşer. **F0-F4'te** katalog
   yalnız 127.0.0.1'de dinler; 0.0.0.0'da dinleme kural denetimiyle birlikte F5'te
   gelir (UY-19).
3. **Otomatik başlatma.**
   - Kütüphane masası hesabında oturum açılınca program **kilit ekranı görünür** olarak
     açılır.
   - `--tepside` ile gizli açılış isteğe bağlıdır.
   - Windows oturumu açılmadan ne program ne ağ kataloğu kalkar. Kurulum belgesi bunu
     yazar (SU-1).
4. **Pencere kapatma** pencereyi gizler. **Çık** akışı:

   | Durum | Çık |
   |---|---|
   | Yönetici kipi | Doğrudan çıkar |
   | Görevli kipi | Pencere öne gelir → SPA'da yönetici parolası → `POST /api/v1/app/quit/` → kanca üzerinden düzenli kapanış (`icon.stop()`, pencere, iki sunucu, WAL checkpoint) |
   | Kilitli ya da `restart_required` | Parolasız çıkar |

   Bu koruma **kaza önleyicidir, güvenlik sınırı değildir**: Görev Yöneticisi süreci
   kapatabilir (GA-8, UY-18).
5. **Kurucu ve kaldırıcıda kapatma yolu tektir: adlı olay** (GA-15).
   - Inno `AppMutex` kullanılmaz. Kullanılsaydı kaldırıcı, olayı gönderecek aşamaya
     gelmeden "programı kapatın" iletisinde beklerdi.
   - `[Code]` içindeki `InitializeSetup` ve `InitializeUninstall` aşamaları
     `KutuphaneDefteri.Kapat` olayını gönderir. Ardından iki mutex serbest kalana dek
     en çok 30 sn bekler. Program bu sürede düzenli kapanır (WAL checkpoint).
   - Program bu sürede kapanmazsa kurucu "tepsideki simgeden Çık'ı seçin" iletisini
     gösterir ve yeniden dener. Süreç zorla sonlandırılmaz.
   - okulzili'nin `CloseMainWindow` adımı bu programda işe yaramaz, çünkü pencereyi
     kapatmak programı tepsiye gizler.
   - Bu akış F0 spike'ında Inno'nun gerçek aşama sırasıyla doğrulanır.
6. **Temiz kapanış işareti** veri dizinine yazılır. Açılışta işaret yoksa panoya "son
   oturumdaki ödünç ve iadeleri kontrol edin" kartı ve son işlemler listesi düşer
   (T15).
7. *F11 eki (27.09.2026) — eski program yeni veriyi açmaz, iki hat.* (a) Sürüm damgası
   (`data/surum.json`): damgadaki sürüm çalışandan yeniyse açılış bütünlük, yedek ve
   göçten ÖNCE 4 koduyla durur, damga ezilmez. (b) Geri yükleme damgayı SİLER (yedeğin
   sürümü bilinmez); bu yüzden Django hazırlandıktan sonra, göç ve göç öncesi yedekten
   önce veritabanının göç kaydı denetlenir: programın TANIDIĞI bir uygulamada
   tanımadığı uygulanmış göç varsa aynı hata ve kod (`SchemaTooNewError`, 4; ileti
   "…bu sürümün tanımadığı değişiklikler var…"). Kaldırılmış uygulamaların eski
   kayıtları ve squash'ın `replaces` adları alarm vermez. Uçtan uca kanıt gerçek
   süreçle koşar (`desktop/tests/test_eski_surum_kapisi.py`,
   `test_geri_yukleme_provasi.py::test_yeni_surumun_yedegi_eski_programda_acilmaz`).

### 4.3 Tehdit modeli

| Tehdit | Katman | Kalan risk |
|---|---|---|
| Aynı makinedeki başka bir süreç yönetim API'sine istek atar | KS oturum belirteci (fail-closed 403), yalnız loopback | — |
| **Masadaki öğrenci program üzerinden** okuma geçmişine, üye listesine ya da yedeğe ulaşmaya çalışır | Görevli kipi (sunucu tarafı, fail-closed izin listesi, §4.4) + yönetici parolası | Hatalı izin listesi: bunu URL desenlerini dolaşan test yakalar |
| **Masadaki öğrenci Windows oturumu üzerinden** veri dizinini kopyalar ya da tarayıcıda açık başka oturumlara erişir (GA-1, KM-2, EK-1) | U9: adlar, okul no, kart no ve kişi metinleri şifreli, eşleştirme kör indeksle · kurulum belgesi yönetici yetkisi olmayan ayrı bir **kütüphane masası Windows hesabı** önerir; bu hesapta e-Okul, MEBBİS, DYS ve e-posta açılmaz · BitLocker önerisi · görevlilerin müdürlükçe yazılı görevlendirilmesi ve gizlilik bilgilendirmesi (S7) | Düz metinde şube, üye türü ve ödünç zaman damgaları kalır. Küçük şubede kişi tahmin edilebilir. Personelin unvanı ve branşı **hiç alınmaz**, bu yüzden öğretmen branş üzerinden tanınmaz (V2-01). Aydınlatma metnine ve teknik borca yazılır |
| Kilitliyken `guvenlik.json` silinir ya da yeniden adlandırılır (GA-2) | DB'de parmak izi varken dosya yoksa durum **"güvenlik dosyası kayıp"** kilididir. Yalnız durum, kurtarma ve geri yükleme yolları açık kalır. `enable()` yalnız parmak izi boşken çalışır | Geri yükleme `guvenlik.json`'u yedekteki başlıktan yeniden yazar |
| Ağdaki bir cihaz yönetim işlevine ya da kişisel veriye ulaşmaya çalışır | Ayrı sunucu, ayrı uygulama, salt okur bağlantı, eylem kodlu authorizer, kişisel veri içermeyen görünümler (§5.3) | — |
| Kötü niyetli sayfa DNS rebinding yapar | Belirteç çerezi `SameSite=Strict` ve yalnız WebView2 profilinde. Paketli yapıda `ALLOWED_HOSTS` yalnız 127.0.0.1 ve localhost; `backend` adı yalnız `KD_SESSION_TOKEN` boşken (geliştirme ve test) eklenir (GA-13) | — |
| Disk, bilgisayar ya da yedek çalınır | Zorunlu parola + §6.3 şifreleme + X25519 şifreli yedek | Kopyalanan dosyada eser adları, şube, üye türü ve tarihler düzdür. Ad, okul no ve kart no olmadan kişiye doğrudan bağlanamazlar. Küçük gruplarda tahmin mümkündür (yukarıdaki satır). **Tam koruma için BitLocker** |
| Görevli, kart numaralarını sırayla yazarak üye adlarını çıkarır (GA-7) | Kart no: 6 rastgele hane + sağlama hanesi · art arda 5 geçersiz kart → yönetici parolası · son 10 dakikada 5 tanınmayan ya da iptal edilmiş kart → yönetici parolası; geçerli kart okutması bu sayıyı sıfırlamaz (§14.1 F6 ekleri 19) | Yavaş numaralandırma: pencere başına 4 deneme kilitsiz geçer; 1.000 üyeli okulda bir isabet için sürekli okutmayla onlarca saat gerekir |
| **Dış servisin yanıtı programın içine girer** (U13, §8.5): künye sorgusuna dönen eser adı, yazar ve yayınevi metni katalog alanlarına, oradan TR arama anahtarlarına ve WeasyPrint evrakına basılır | Yanıt **güvenilmeyen girdidir**: boyut ve uzunluk tavanı, denetim karakteri temizliği, **NFC normalleştirmesi**, kısa zaman aşımı, yönlendirme izlenmez · hiçbir alan kullanıcı onaylamadan yazılmaz (ön izleme + kaynak ve tarih etiketi) · yerel önbellek aynı ISBN'i ikinci kez sormaz | Bakanlık ucunda TLS yoktur; yol üzerindeki bir aktör künyeyi değiştirebilir. Onay ekranı son katmandır ve kullanıcının dikkatine dayanır (TB20). Özellik varsayılan kapalıdır |
| Ağdan yük bindirilir ya da slowloris saldırısı yapılır (GA-12) | Kendi havuzu, `connection_limit`, kısa zaman aşımı, IP başına token-bucket · kabul anında IP başına eşzamanlı bağlantı sınırı (dispatcher alt sınıfı) | Kalan risk yalnız katalogun erişilemez olmasıdır, veri riski yoktur |

*F1 eki (22.09.2026):* bozuk güvenlik dosyası da kayıp kilidine düşer; kayıp ekranında
koşullu "Güvenlik dosyasını sıfırla ve kuruluma dön" yolu vardır (§14.1 F1 ekleri, 1).

### 4.4 İki kip: görevli ve yönetici (U5)

**Terim.** "Kütüphane yöneticisi" kütüphaneci ya da kütüphaneden sorumlu öğretmen
demektir. Çoğu okulda kütüphaneci atanmaz (Yön. Md. 7/1).

**Durumlar.** `KİLİTLİ` → (parola ya da kurtarma anahtarı) → `YÖNETİCİ` ⇄ `GÖREVLİ`.
Ayrıca `GÜVENLİK_DOSYASI_KAYIP` ve `YENİDEN_BAŞLAT_GEREK` durumları vardır.

- **Kilit açılışı.** DEK'i yalnız yönetici parolası ya da kurtarma anahtarı çözer.
  Açılış yönetici kipine götürür.
- **Görevli kipine geçiş** parolasızdır. Tepsiden ya da klavye kısayoluyla anında
  yapılabilir.
- **Görevli kipinden çıkış** yönetici parolası ister.
- **Kilitle** her kipte parolasızdır. DEK bellekten silinir ve durum `KİLİTLİ` olur.

**Boşta dönüş.** Süre **sunucuda tembel olarak** dolar: KipMiddleware her istekte önce
`son_etkinlik + N < şimdi` koşulunu denetler, doluysa kipi görevliye indirir.
- `son_etkinlik` yalnız kullanıcı eylemi taşıyan isteklerde güncellenir. Ön yüz
  etkileşimde `X-KD-Etkinlik` başlığını gönderir; durum ve pano sorguları göndermez.
- Ön yüzdeki geri sayım yalnız görseldir.
- Varsayılanlar: N = **3 dk**. Ayrıca etkinlikten bağımsız **mutlak süre 30 dk**; süre
  dolunca parola yeniden sorulur. İkisi de ayarlanabilir (GA-9, KM-2).
- *F1 eki (22.09.2026):* kurulum sihirbazı bitene kadar süreler kipi DÜŞÜRMEZ (anahtar
  ekrandayken ekrandan atmasın); elle geçiş ve Kilitle çalışır (§14.1 F1 ekleri, 8).

**KipMiddleware kuralları.**
- Yalnız kilit açıkken ve kip görevliyken devreye girer.
- `HEALTH_PATH`, `setup/status/` ve `security/status/` uçlarını **hiçbir durumda**
  kesmez.
- Reddi 403 ile ve `{"code":"kip_yetkisiz"}` gövdesiyle döner. Böylece belirteç
  403'ünden ayırt edilir (UY-16).

**Görevli kipinin izin listesi** uç **ve parametre** düzeyinde, fail-closed çalışır:

| Açık | Kapalı |
|---|---|
| Kartla üye çözme: yalnız **ad** ve **kalan ödünç hakkı**. Sınıf gösterilmez | Okul no ya da ad ile üye arama |
| Ödünç ver. `override_reason` taşıyan istek **403** alır | Gecikme istisnası |
| Barkodla iade | İade sonrası ödünç alanın kimliği, "son işlemler" listesi |
| Nüsha durum sorgusu | Üye listesi, okuma geçmişi, gecikme listesi |
| Katalog okuma: `works` ve `copies` GET, ağ kataloğunun alan listesine denk serializer ile | `acquisitions`, `commission-decisions`, bağışçı, fiyat, TKYS alanları |
| Teslimden geri alma okutması (U11) | Teslim verme |
| Etiket doğrulama okutması (`library-label-verify` POST; yanıtta yalnız barkod ve eser adı — §14.1 F4 ekleri 11) | Etiket basımı, basım işareti ve geri alma, doğrulanmamışlar listesi, boş barkod aralığı, şablon ve kalibrasyon |
| Kip ve güvenlik durum uçları · kip yükseltme (gövdede yönetici parolası) · `app/quit/` (gövdede yönetici parolası; parolasız istek 403) | Raporlar, ayarlar, yedek, içe aktarma, sayım onayı, ayıklama, kayıp dosyaları, ilişik |

**Görevlinin gördüğü iletiler.**
- Gecikmesi olan üyede eser adı ve gecikme günü gösterilmez. Yalnız "Ödünç
  verilemiyor — kütüphane yöneticisine yönlendirin" yazar.
- Kişisel olmayan sebepler gösterilebilir: "sınır dolu", "bu kaynak ödünç verilmez"
  (KM-9, SU-4).

**İstisnalar.**
- Gerekçeli istisna yalnız **politika kuralı** olan gecikme engeline
  (`block_loan_if_overdue`) tanınır ve yalnız yönetici kipinde yapılır.
- Yön. Md. 18 sayı sınırı ile Yön. Md. 16/1'de sayılan kaynaklar **hiçbir kipte** istisna almaz.
  Bunu validator ve test sağlar.

**Kartsız ödünç (U12).**
- Yalnız yönetici kipinde yapılır: okul no ile üye bulunur, kapalı listeden bir
  gerekçe seçilir.
- Ödünç kaydına "kartsız" işareti düşer. Yön. Md. 23/1-a'dan sapma olarak kayda geçer.

**Kartı yenile.** Yalnız yönetici kipindedir.
- Yeni kart no verilir, eski no `CardRevocation` tablosuna yazılır.
- Eski kart okutulursa "iptal edilmiş kart" uyarısı çıkar.
- Açık ödünçler üyelikte kalır.

**Onay adımları.** Ayıklama, sayım ve teslim onayları yönetici kipinde yapılır.
- "Onaylayan" her zaman **şifreli ad metnidir**. Personnel'den seçim yalnız bu metni
  doldurur, FK tutulmaz (KM-12). Yanına tarih düşülür.
- Islak imza basılı tutanakta kalır. OYS'deki "hazırlayan ≠ onaylayan" rol kuralı yerine
  iki adımlı durum makinesi ve onay damgası vardır (KS B12 emsali).

**Kütüphane yöneticisi yokken** (SU-1):
- Kurulum belgesi yönetici parolasının görevlendirilmiş **en az iki kişide**
  bulunmasını önerir: sorumlu öğretmen ve memur ya da sorumlu müdür yardımcısı.
- Kurtarma anahtarı müdürlükte kapalı zarfta saklanır.
- "Kilitliyken iade" ve ikinci parola yuvası v1'de yoktur (A17).

**Görev devri** (SU-25). Güvenlik ekranında yönetici kipinde çalışır:
- parola değişir;
- kurtarma sarmalı yeni anahtarla yeniden yazılır; güncel güvenlik dosyasında kilidi
  yalnız yeni anahtar açar (*F1 eki (22.09.2026):* "Kurtarma anahtarını yenile" F1'e
  çekildi; DEK değişmediği için eski yedekler ve arşivlenen güvenlik dosyası eski
  anahtarla açılabilir kalır — §14.1 F1 ekleri, 8);
- yeni anahtar saklanır ve saklandığı doğrulanır (aynı damga);
- devir-teslim notu (E18) basılır.

Eski yedekler eski parola ve anahtarla açılabilir kalır; kılavuz bunu anlatır.
*F11 düzeltme turu (27.09.2026, D-5):* sınır bundan geniştir — eski parola ya da eski
anahtar, ESKİ bir güvenlik başlığıyla (devirden önceki yedek, `guvenlik-arsiv-*`,
`pre-parola-*`) DEK'i verir; yedek anahtar çifti DEK'ten türediği için devirden SONRA
alınan yedekler de açılır, arşiv `guvenlik.json` yerine konursa güncel veritabanı da.
"Eski parola kilidi artık açmaz" hiçbir metinde yazılmaz; görev devri, görevi
devredenin bu bilgisayara (masa hesabının parolası değişir — BSG Yönergesi 6/4 "erişim
hakları kaldırılır") ve yedeklere erişimi kesildiğinde anlam taşır (TB17, TB23).

*F11 eki (27.09.2026, bakım kolu):* ilk iki adım TEK sunucu çağrısıdır
(`POST library/handover/start/` → `app_password.start_handover`): parola ve kurtarma
sarmalı aynı atomik yazımla yenilenir (önce arşive kopya — "yarım devir" ara hâli
yoktur), kurtarma bölümü doğrulama damgasız ve görev devri damgasıyla yazılır.
Yeni parola eskisiyle aynı olamaz. Görev devri notu (E18, `POST
library/handover/note/`) ancak güncel kurtarma bölümünde devir + doğrulama damgası
varken basılır (aksi 409 `gorev_devri_eksik`); sonraki "Kurtarma anahtarını yenile"
devir damgasını düşürür. Görevi devreden ve devralanın adları yalnız basım anında
kullanılır, saklanmaz. DEK döndürme v1 dışında kalır (TB17, TB23): not ve kılavuz
bunu sayılarıyla yazar. Uçlar `library/` önekindedir (kilitliyken 423, görevli
kipinde 403); arayüz Ayarlar → Güvenlik → **Görev Devri** kartıdır.

**Tepsi kip matrisi** (tepsi `KipDurumu`'nu okur, testle kilitlenir):

| Komut | Kilitli | Görevli | Yönetici |
|---|---|---|---|
| Pencereyi aç | ✓ | ✓ | ✓ |
| Ağ kataloğu durumu ve adresi | ✓ (bilgi) | ✓ (bilgi) | ✓ |
| Ağ kataloğunu aç/kapa | — | — | ✓ |
| Görevli kipine geç | — | — | ✓ |
| Kilitle | — | ✓ | ✓ |
| Çık | ✓ | parola (SPA) | ✓ |

### 4.5 Pencere, tepsi, otomatik başlatma, uyku, hesap

**Tepsi.**
- **Windows:** `pystray` (0.19.5) ve `six` `requirements-paketleme.txt`'e
  `sys_platform == "win32"` işaretiyle girer. Spec `collect_submodules("pystray")`,
  `six.moves` ve `PIL.ImageDraw` toplar.
  - `giris.py`'de ayrı bir `DESKTOP_RUNTIME_MODULES` listesi tutulur. Test bu listeyi
    platform işaretine göre `requirements-paketleme.txt` ile eşitler (UY-6).
  - LGPLv3 gereği okulzili'deki `THIRD_PARTY_LICENSES` yolu izlenir: lisans metni
    **ve pystray kaynağı** pakete girer.
  - `run_detached` daemon olmayan bir iş parçacığı açar. Bu yüzden Çık'ta `icon.stop()`
    şarttır.
- **Linux:** `QSystemTrayIcon`, `webview.start`'tan önce **ana iş parçacığında**, var
  olan `QApplication` örneğiyle kurulur. `isSystemTrayAvailable()` yanlışsa pencere
  küçültülür (okulzili yedeği) (UY-7).
  - Bağlayıcı **PySide6**'dır (LGPLv3), PyQt5 değil — 23.09.2026 yayın denetimi:
    PyQt5/PyQtWebEngine GPLv3'tür, GPLv3 dağıtılan bütüne ek kısıtlama konmasını
    yasaklar, ürünün lisansı (PolyForm Noncommercial) ise ticari kullanımı
    kısıtlar; ikisi aynı pakette dağıtılamaz. LGPLv3 yükümlülüğü (dinamik
    bağlama + kütüphanenin değiştirilebilmesi) onedir yapısıyla karşılanır;
    lisans metinlerinin pakete girmesi F12'dedir (`packaging/README.md`).
  - pywebview bağlayıcıya `qtpy` üzerinden ulaşır; seçim `QT_API` ile ilk
    `import qtpy`'den önce, `desktop/tray.py::load_qt` içinde sabitlenir. `qtpy`
    pywebview'ın Linux bağımlılığı değildir, ayrıca pinlenir.
  - **Sürüm tavanı 6.8.x:** PySide6 6.9.1+ `libQt6WebEngineCore`'da
    `gbm_bo_get_fd_for_plane` ister; sembol Mesa 21.1 ile geldi ve Pardus 21'in
    tabanındaki (bullseye, Mesa 20.3.5) libgbm1'de YOKTUR. Yükseltmeden önce
    sembol denetlenir.
  - Qt5'ten Qt6'ya geçişte `.deb` bağımlılıklarına `libxkbfile1`
    (libQt6WebEngineCore) ve `libxcb-cursor0` (xcb platform eklentisi) eklendi;
    ikisi de Debian 11/12 ana deposundadır.
- **F0 spike'ı** bu iki yolu gerçek pencerede sınar.

**Otomatik başlatma.**
- Inno görevi, okulzili'deki gibi Görev Zamanlayıcı'ya `runasoriginaluser` ile yazar.
- Kurucu **kütüphane masası hesabında** başlatılır, UAC penceresine BTR kimliği girilir.
  Kurucuyu BTR kendi oturumunda başlatırsa görev BTR'ye yazılır (GA-15).

**Uyku.**
- Ağ kataloğu açıkken `SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED)`
  çağrılır. Çağrı **yalnız `kd-gunluk` iş parçacığından** yapılır, kapanışta
  temizlenir.
- Yalnız boşta kalma uykusunu engeller; kullanıcının başlattığı uyku ve kapak
  kapatma engellenmez (UY-17).
- Linux'ta `systemd-inhibit` kullanılır; sahada doğrulanır.

**Hesap ve bilgisayar.**
- Veri, programı çalıştıran hesabın `%LOCALAPPDATA%` dizinindedir.
- Önerilen hesap U9'daki ayrı **kütüphane masası hesabıdır**. Program ve kütüphane
  yöneticisinin günlük işi bu hesapta yürür. Kişisel oturumlar bu hesapta açılmaz.
- e-Okul listesi bu hesaba şifreli taşıyıcıyla getirilir ve içe aktarımdan sonra
  silinir.
- Veri `ProgramData`'ya **taşınmaz**, çünkü bütün hesaplara okuma hakkı verirdi.
- Bilgisayar okul demirbaşıdır (§3).
- Yeni bilgisayara taşıma kontrol listesi `docs/kurulum.md`'dedir: kurulum → `.kdbak`
  geri yükleme → güvenlik duvarı → DHCP rezervasyonunun yeni MAC adresine taşınması →
  afiş ve yer imleri.

---

## 5. Ağ kataloğu tasarımı

### 5.1 Kapsam

| Görünür | Asla görünmez |
|---|---|
| Künye: başlık, yazar, çevirmen, yayınevi, baskı, yıl, ISBN, konu, dil, tür | Üye listesi, üye adı, sınıfı, kart no |
| Sınıflama kodu + **ana sınıf adı** (DOS), yer numarası, **bölüm adı ve tarifi** (kontrollü liste, §6.2) | Kimin ödünç aldığı, okuma geçmişi, gecikenler, iade tarihi (A1) |
| Nüsha özeti: "3 nüsha · 2 rafta · 1 ödünçte" | Kayıp/hasar kayıtları, bedeller |
| Durumlar: Rafta / Ödünçte / **Ödünç verilmez — kütüphanede okunur** / Geçici olarak kullanım dışı / **Sınıf kitaplığında** (U11) | Bağışçı, fiyat, TKYS kodu, eski kayıt no |
| Vitrin: **yeni gelenler** (`Copy.created_at`) · **çok okunanlar** (eşikli, sayı gösterilmez, yalnız sıra — §5.3) | Komisyon ve sayım kurulu adları |
| Alfabetik dizinler: yazar, eser adı, konu (Yön. Md. 11/1) | Yedek, dışa aktarım, yönetim ekranları, PDF üretimi |
| Okul adı, kütüphane saatleri (`kd_katalog_okul` görünümü) | — |

**"Ödünç verilmez"** tek bir türetimdir: `is_reference OR is_out_of_print OR
resource_type = 'PERIODICAL'`. Python'daki `is_loanable` ile SQL karşılığının eşleştiği
parite testiyle sabitlenir (UY-12).

**Listelenmeyenler:**
- yumuşak silinmiş eser ve nüsha (`deleted_at IS NOT NULL`);
- `LOST`, `WITHDRAWN_*`, `TRANSFERRED` durumundaki nüshalar.

Sayaçlar da yalnız bu süzgeçten geçen nüshalardan türer (EK-7).

**Dijital kaynaklar** künye olarak listelenir, dosya dağıtılmaz.

### 5.2 Sunucu

- `desktop/katalog_server.py` kendi `BackgroundServer` örneğini kurar. Terimler şöyle
  ayrılır (GA-18):
  - **dinlemek (bind):** seçili adreste portu açmak;
  - **bağlanmak (connect):** istemci olarak bir adrese bağlantı kurmak. Windows'ta
    0.0.0.0'a bağlantı kurulamaz, bu yüzden hazırlık beklemesi ve öz sınama
    127.0.0.1 ya da seçili LAN IP'si üzerinden yapılır.
- **Soket kendimiz açılır.** Windows'ta `SO_EXCLUSIVEADDRUSE` ile dinlenir ve waitress'e
  `sockets=[...]` olarak verilir. waitress'in ardından denediği `SO_REUSEADDR` yutulur;
  bu F0 spike'ında sınanır. Port doluysa Türkçe "port kullanımda" iletisi çıkar
  (R9 §2).
- **Dinleme adresi.** Varsayılan 0.0.0.0'dır. İsteğe bağlı "yalnız seçili IP'de dinle"
  seçeneğinde IP değişirse dinleyici yeni IP'de yeniden açılır ve kullanıcı uyarılır. Ağ
  Doktoru, varsayılan rota dışındaki etkin arayüzleri "katalog bu ağlarda da
  erişilebilir" uyarısıyla listeler (EK-30).
- **Ayarlar:** `threads=4`, `connection_limit=300`, `channel_timeout=30`,
  `max_request_body_size=1024`, `max_request_header_size=8192`, `ident=None`.
  Kabul anında IP başına eşzamanlı bağlantı sınırı, ör. 20.
- **Port** varsayılanı 8765'tir. Değişikliği yalnız yönetici kipinde yapılır. UAC
  yardımcısı hem güvenlik duvarı kuralını hem **HKLM kayıt defteri değerini**
  günceller. Kurucu portu bu değerden okur (§5.7).
- **Ağ kataloğu varsayılan olarak kapalıdır.** İlk kez açılırken Ağ Doktoru adım adım
  yönlendirir.
- **Taşınabilir pakette** ağ kataloğu sunulmaz: kural program yoluna bağlıdır
  (GA-5). **KULLANICI KARARI (28.09.2026, §14.1 F12 ekleri karar turu KT-2 — KB-2):**
  kural İKİ platformda aynıdır — Windows'un taşınabilir sürümünde (`…-portable.zip`)
  de Pardus'un taşınabilir arşivinde (`…-linux-x64.tar.gz`) de Ağ Kataloğu sunulmaz;
  katalog kurulu pakette (Windows kurulum dosyası, Pardus `.deb`) açılır. Pardus'un
  taşınabilir arşivinde katalog hiç AÇILAMAZ (ufw profili ve firewalld servis tanımı da
  yalnız `.deb` ile gelir). Windows'ta ayrımı güvenlik duvarı denetiminin 2. maddesi
  yapar (kural kurulu programın yoluna bağlıdır); programda ayrıca bir taşınabilirlik
  tespiti yoktur — bilinen fark KT-2'de. F5 ekleri 27'deki açık karar böylece kapandı.
  **Kapı** (KT-2 ve düzeltme turu, 29.09.2026): tespit `desktop/dagitim.py` (çalışan
  program dosyası dpkg'nin `kutuphane-defteri` listesindeki bir dosyayla AYNI DOSYA değilse
  taşınabilir), uygulama `desktop/katalog_kontrol.py` (T16: `ac()` ayarı yazmaz, açık kalmış
  ayarda katalog kalkmaz), ayar ucu (PUT kapalı ayarı açığa çevirmez, 400), Ağ Doktoru'nun
  dört belge ucu (409 `katalog_sunulmaz`); derlemede `--dagitim-duman`. Windows'ta
  **varsayılan davranış** aynıdır, ama "Kuralı ekle/güncelle" kuralı taşınabilir sürüme
  yazarsa katalog açılır ve kurulu programın kuralının yerini alır — Windows için kesin kapı
  KULLANICI KARARI (29.09.2026) ile kararlı sürümden önce gelir (§14.1 F12 ekleri, düzeltme
  turu DT-3, KT-5 madde 5; `docs/teknik-borc.md` TB41).

### 5.3 Veri erişimi

**Bağlantı sırası.** Her istek kendi bağlantısını açar ve kapatır:

1. `sqlite3.connect(Path.as_uri() + "?mode=ro", uri=True)`
2. `PRAGMA query_only=ON`
3. `set_authorizer(...)`
4. `set_progress_handler(...)`: uzun sorguyu keser.

**Authorizer** eylem koduna göre çalışır. Görünüm üzerinden okumada SQLite alttaki
tablonun sütunu için `SQLITE_READ` çağırır ve görünüm adını **5. argümanda** verir
(GA-3, UY-11, EK-3):

| Eylem | Karar |
|---|---|
| `SQLITE_SELECT` | izin |
| `SQLITE_FUNCTION` | izin listesi: `like`, `lower`, `count`, `coalesce`, `substr`, `length` |
| `SQLITE_READ`, 5. argüman `kd_katalog_` ile başlıyor ve (tablo, sütun) sabit izin listesinde | izin |
| `SQLITE_READ`, 5. argüman `None` ve tablo `kd_katalog_*` (görünümün kendi sütunları; `count(*)` için boş sütun dahil) | izin |
| Geri kalan her şey | `SQLITE_DENY` |

**Görünümler.**
- `kd_katalog_eser`, `kd_katalog_nusha`, `kd_katalog_okul`.
- Yumuşak silme ve durum süzgeçleri görünüm tanımına yazılır.
- `Loan`, `Membership`, `Acquisition` ve kişi tabloları görünümlere **hiç girmez**.
  Bunu kaydedici bir authorizer ile "okunan (tablo, sütun) kümesi" anlık görüntü testi
  sabitler.

**Görünümlerin yaşam döngüsü.** Django'nun SQLite şema düzenleyicisi tabloyu yeniden
kurduğu için görünüm migration'da kalıcı durmaz (UY-10):
- `pre_migrate`: `DROP VIEW IF EXISTS`;
- `post_migrate`: idempotent `CREATE VIEW`;
- migrate sonrası her görünüm için `SELECT … LIMIT 0` testi.

**Çok okunanlar** Django tarafında hesaplanır:
- **gün değişimi kapısında** günde bir kez, `kd_katalog_populer` tablosuna yazılır:
  (eser, pencere, sıra);
- eşik: pencere içinde **en az k farklı üye** (`COUNT(DISTINCT membership_id)`,
  k = 5, ayarlanabilir 3-10);
- kapanmış pencerelerin satırları dondurulur; anonimleştirmeden sonra yeniden
  hesaplanmaz;
- ağ vitrininin penceresi dönem, E12 afişinin penceresi aydır;
- sayı gösterilmez (GA-10, KM-11, EK-23).

**Arama.**
- Sorgu `search_key` ile aynı katlamadan geçer. Kelimeler AND ile birleşir, sorgu
  `LIKE ? ESCAPE '\'` ile yazılır ve en fazla 100 karakterdir.
- Sayfa boyutu 20'dir. `sayfa` değeri `1..min(ceil(toplam/20), 500)` aralığına
  kırpılır.
- `id`, `tur` ve `konu` tam sayı ya da sabit küme olarak doğrulanır; geçersiz değer
  404 döner.
- FTS5 ancak ölçüm gerektirirse eklenir.

**Geri yükleme** (GA-4, UY-8):
1. Katalog **bakım kapısına** alınır: DB'ye dokunmadan 503 döner.
2. Uçuştaki istek sayacı sıfıra inene kadar beklenir.
3. Kanallar kapatılır: `wasyncore.close_all(map)` + `task_dispatcher.shutdown()`.
4. Çok okunanlar yazıcısı ve açılış görevleri ortak **bakım kilidiyle** durdurulur;
   bağlantılarını `finally` bloğunda kapatırlar.
5. Katalog, program yeniden açılana kadar kapalı kalır.

`restart_gate` iletisi şöyledir: "Tepsideki simgeden Çık'ı seçip programı yeniden
açın."

**Test ortamı.** Katalog testleri dosya tabanlı bir `TEST NAME` ve
`django_db(transaction=True)` ile koşar. Bellek içi test veritabanını ayrı bir `mode=ro`
bağlantısı göremez (UY-10).

### 5.4 Arayüz

**Sayfalar.**
- `/`: arama ve vitrin.
- `/ara?q=&tur=&konu=&sayfa=`
- `/eser/<id>`
- `/yazarlar/<harf>` ve `/eserler/<harf>`: A-Z dizin, sayfalı. **Klavyesiz
  gezinme** ve Yön. Md. 11/1'deki alfabetik düzen bu sayfalarla sağlanır (SU-15).
- `/konular`: DOS ana sınıfları.
- `/hakkinda`: saatler; ağ kataloğunun ne gösterip ne göstermediği.

**Şablonlar.** `django.template.Engine(dirs=[…], autoescape=True)` kullanılır. Kitap
adları Excel'den ve AI köprüsünden geldiği için otomatik kaçırma zorunludur.

**CSS.** Bellekte gömülüdür ve KS paletinden türer. Dış font ya da CDN yoktur,
JavaScript yoktur.

**Tahta kipi.**
- Dağıtılan yer imi `?tahta=1` parametresini taşır. Sunucu büyük düzeni seçer ve
  parametreyi bağlantılarda korur.
- Medya sorgusu olarak `any-pointer: coarse` de kullanılır.
- Dokunma hedefi 48 px'tir.
- F5 kod kapısı: "ekran klavyesi olmadan bir esere ulaşılır".

**Eski tarayıcı uyumu.** Düzen flex tabanlıdır. Eski Chromium ve Firefox ESR'de
sınanır.

**Hata sayfaları.** Türkçe ve sabit metinlidir. İç yol, sürüm ya da yığın bilgisi
göstermez.

### 5.5 Başlıklar, sınırlar, günlük

- **CSP:** `default-src 'none'; style-src 'self'; img-src 'self' data:; form-action 'self'; frame-ancestors 'none'; base-uri 'none'`
- **Diğer başlıklar:** `nosniff`, `Referrer-Policy: no-referrer`, arama sayfalarında
  `Cache-Control: no-store`.
- **Yöntemler:** yalnız GET/HEAD kabul edilir, diğerleri 405 alır. Yol tablosu sabit
  bir kümedir.
- **Hız sınırı:** `REMOTE_ADDR` başına bellekte token-bucket. `X-Forwarded-For` okunmaz.
- **Günlük:** erişim günlüğü yoktur; IP ve arama terimi yazılmaz. Yalnız kişisiz günlük
  sayaçlar ve Ağ Doktoru'nun son hatası tutulur.

### 5.6 Erişim yolu

**Afiş.** Adres büyük puntoyla birincildir, QR küçük ve ikincildir. Kapsamdaki
bilgisayar ve tahtalar QR okumaz (SU-14).

**Yer imi dağıtımı.** Kullanıcı başına yazılan yer imi yetmez: ETAP her öğretmene ayrı
hesap açar (OYS ADR-0047 dersi). Ağ Doktoru şu dosyaları üretir:
- **ETAP/Pardus:** `/etc/chromium/policies/managed/` altında `ManagedBookmarks`
  politika dosyası ya da `/usr/share/applications/` altında `.desktop` başlatıcısı;
- **Windows:** `.url` kısayolu.

Liderahenk ile dağıtım yetkisi BTR'ye sorulur (S1).

**IP seçimi.** Varsayılan rotanın arayüzü seçilir. Aday listesi sunulur ve seçim
hatırlanır. 127/8 ve 169.254/16 atılır.

**IP değişimi.** Gün değişimi kapısı IP'yi denetler. IP değiştiyse "afişi yeniden
basın, **yer imlerini güncelleyin**" uyarısı çıkar. DHCP rezervasyonu MAC adresine
bağlıdır (S3).

**Kullanılmayanlar:** mDNS, NetBIOS adı, dış DNS.

### 5.7 Güvenlik duvarı

**Kurucu (Windows, yönetici).** "Yerel ağdan katalog taramasına izin ver" görevi
sunulur:
- **İlk kurulum:** önce `delete rule name=all dir=in program="{app}\kutuphane-defteri.exe"`
  çalışır, çünkü eski iletişim kutusunun bıraktığı engelleme kuralları izin
  kurallarından önce gelir. Sonra şu kural eklenir:

  ```
  netsh advfirewall firewall add rule name="Kutuphane Defteri Katalog" dir=in action=allow
    program="{app}\kutuphane-defteri.exe" protocol=TCP localport=<HKLM port, yoksa 8765>
    remoteip=LocalSubnet profile=domain,private,public enable=yes
  ```

- **Güncelleme kipi:** kural varsa silme ve ekleme adımları **atlanır**. Böylece
  değiştirilmiş port ve BTR'nin eklediği bloklar korunur (EK-29).
- **Kaldırma:** kural silinir.

**Kuralın kapsamı.**
- `remoteip` varsayılanı **LocalSubnet**'tir. Tahta VLAN'ının bloğu S1'de öğrenilir ve
  Ağ Doktoru'nun "Kuralı güncelle (UAC)" adımıyla eklenir; BTR'nin doğruladığı CIDR'ler
  girilir.
- RFC1918'in tamamı açılmaz. MEB WAN'ındaki başka kurum adresleri de özel aralıktadır
  (GA-6).
- Profiller Genel dahil açıktır, çünkü okul ağları çoğu zaman "Genel" görünür.

**Program içi denetim** yapılandırılmış veriyle yapılır:
`Get-NetFirewallRule -PolicyStore ActiveStore` | `Get-NetFirewallApplicationFilter` /
`PortFilter` / `AddressFilter`. Denetlenen beş şey:
1. kural etkin mi;
2. program yolu `sys.executable` ile aynı mı;
3. port ayarla aynı mı;
4. profil ve `remoteip` ne;
5. exe için bir gelen engelleme kuralı var mı.

Biri tutmazsa program **0.0.0.0'da dinlemez**, Ağ Doktoru düzeltme adımını gösterir.
netsh çıktısı yerelleştirilmiş gelir ve ayrıştırılamaz, bu yüzden kullanılmaz (GA-5).
Denetimin yönetici olmayan hesapta çalıştığı sahada doğrulanır (F5 eki).

Üçüncü parti antivirüs güvenlik duvarları bu kuralı yok sayabilir. Kurulum belgesi
bunu anlatır.

**Pardus.** Paket ufw uygulama profili ve firewalld servis tanımı bırakır, ama kuralı
açmaz. Ağ Doktoru çalıştırılacak komutu gösterir.

### 5.8 Okul ağı gerçekleri (R8 §1)

**Ağ yapısı.**
- İdari ağ ile tahta ağı ayrı VLAN'lardadır.
- Aktif cihazlar merkezden yönetilir; VLAN, ACL ve AP yalıtımı okulda değiştirilemez.
- Aynı VLAN içindeki trafik merkezi filtreye uğramaz.

**Tahtalardan erişim** iki bilinmeyene bağlıdır:
- VLAN'lar arasında yönlendirme var mı;
- tahta tarayıcısının proxy ayarı yerel IP isteğini proxy'ye gönderiyor mu.

Proxy istisnası BTR'nin yetkisindedir.

**Uygulama sırası.**
1. **S1 ağ keşfi** F0 ile aynı anda yapılır.
2. Erişim kapalıysa **S2 PYS talebi** OYS'nin dilekçe şablonundan elle, F0'da yazılır:
   "yerel ağ VLAN düzenlemesi — tek yön, TCP/8765". Portun gerekçesi yazılır.
3. **Yedek yollar yalnız sistem yöneticisinin uygun görüşüyle** kullanılır (KM-19):
   - **Tahta VLAN portuna bağlama.** Ağ Doktoru "bu bilgisayar öğrenci erişimli ağda"
     uyarısını gösterir.
   - **İkinci ağ kartı.** Ağ Doktoru IP yönlendirmenin kapalı olduğunu denetler
     (`Get-NetIPInterface` Forwarding / `IPEnableRouter`). Katalog yalnız seçilen
     arayüzlerde dinler.

**Öğrenci telefonları** v1 dışındadır (U2).

### 5.9 Ağ Doktoru ve BTR bilgi notu

Ağ Doktoru yalnız yönetici kipinde açılır.

**Gösterdikleri:**
- ağ kataloğu açık mı kapalı mı;
- port;
- aday IP'ler ve etkin arayüzler;
- güvenlik duvarı denetiminin beş maddesi;
- ağ profili;
- katalog URL'si ve QR kodu;
- son hata.

**"Dinleyici bu arayüzde ayakta" öz sınaması** yanında şu uyarıyla gösterilir:
"Güvenlik duvarını ya da VLAN'ı kanıtlamaz. Makinenin kendi IP'sine yapılan bağlantı
loopback'ten geçer. Başka bir bilgisayardan deneyin." Başka bilgisayar için hazır bir
`Test-NetConnection <IP> -Port 8765` komutu verilir (GA-5).

**Düğmeler:**
- Kuralı ekle/güncelle (UAC);
- Afişi bas;
- Yer imi dosyalarını üret;
- PYS talep metnini kopyala;
- **BTR bilgi notu** (E3).

**BTR bilgi notunun içeriği:**
- bilgisayarın demirbaş no'su;
- port ve portun gerekçesi;
- kuraldaki **gerçek** `remoteip` ve profil değerleri;
- neyin sunulduğu (salt okur katalog) ve neyin sunulmadığı;
- kişisel veri bulunmadığı;
- **programın giden bağlantıları** (U13 eki, 23.09.2026): dış istek yalnız
  kullanıcının başlattığı iki kapıdan çıkar — güncelleme denetimi ve, ayarla
  açıksa, ISBN künye sorgusu (§8.5). Açılışta ağ yok, telemetri yok, dışarı
  kişisel veri çıkmaz. Not, künye sorgusu **açıksa** hedef adresleri ve dışarı
  yalnız ISBN'in çıktığını yazar; kapalıysa "giden bağlantı yalnız güncelleme
  denetimidir" satırı basılır. BTR'nin okul ağından sınaması için hazır komutlar
  verilir (S15);
- Yönerge atıfları: 5/11, 11/16, 11/22; 11/7'nin "aktif ağ cihazı" dediği notu;
  künye sorgusu açıksa 11/12 (kategorisiz adrese erişim izni Yardım Masası'ndan
  istenir) ve 11/19 (MEB kök sertifikası ve SSL denetimli proxy);
- BTR ve müdür imza alanları.

Not okulda saklanır (U10). Yerel üretilen basılı bir belge olduğu için gerçek IP
bloklarını içerebilir.

### 5.10 Koruma testleri

| # | Test | Faz |
|---|---|---|
| 1 | Yönetim sunucusunu kuran çağrı `DEFAULT_HOST` dışında host kabul etmez. 0.0.0.0 yalnız `katalog_server.py`'de geçer | F0 |
| 2 | (a) `api/` altındaki her desen, converter'lar örnek değerle doldurularak katalog portunda 404 döner. (b) Katalog yol tablosu anlık görüntüyle karşılaştırılır. (c) `/` katalog şablonu imzasını döndürür, SPA catch-all bilinçli olarak test dışıdır | F0 |
| 3 | Katalog modülünün kaynak import taramasında `django.db`, ORM ve `apps.*.models` bulunmaz. Şablonlarda `{% url` ve `{% load` geçmez | F0 |
| 4 | Authorizer: görünüm üzerinden LIKE ve `count` geçer. `kutuphane_work`, `kutuphane_loan` ve `kutuphane_membership` doğrudan okunamaz. PRAGMA reddedilir. Görünümlerin okuduğu (tablo, sütun) kümesi anlık görüntüyle karşılaştırılır | F5 · **F6 ve F7'de yeniden koşar** |
| 5 | Katalog yanıtlarının alan listesi anlık görüntüyle karşılaştırılır. Sentetik bir üyenin adı, okul no'su ve kart no'su hiçbir katalog sayfasında geçmez | F5 · F6/F7'de yeniden |
| 6 | POST, PUT ve DELETE 405 döner. 1 KB'ı aşan gövde reddedilir. `sayfa` ve `id` doğrulanır | F5 |
| 7 | Eser adına `<script>` eklenir, çıktıda kaçırılmış olarak basılır | F5 |
| 8 | Görevli kipinde izin listesi dışındaki **bütün** `/api/` uçları 403 `kip_yetkisiz` döner (URL desenlerini dolaşan test). `override_reason` taşıyan ödünç 403 döner. Görevli yanıtlarının alan listesi anlık görüntüyle karşılaştırılır. `HEALTH_PATH` hiçbir durumda kesilmez | F1 iskelet, F6 dolu |
| 9 | Program kilitliyken (423) katalog 200 döner | F5 |
| 10 | Güvenlik duvarı kuralı yoksa ya da tutmuyorsa katalog 0.0.0.0'da dinlemez (denetim çıktısı taklit edilir) | F5 |
| 11 | Yumuşak silinmiş eser ya da nüsha aramada, dizinde ve sayaçlarda görünmez. `is_loanable` ile SQL türetimi eşleşir | F5 |
| 12 | Tek üyenin tekrarlanan ödünçleri bir eseri çok okunanlara sokmaz | F10 |
| 13 | Tepsi komutları `KipDurumu`'nu okur. Görevli kipinde ayar değiştiren komut reddedilir | F5 |
| 14 | Boşta dönüş: `X-KD-Etkinlik` başlığı olmayan periyodik istekler yönetici kipini canlı tutmaz. Mutlak süre dolunca parola istenir | F1 |
| 15 | Saha: yönetici olmayan hesapta kural denetimi çalışır · Chrome ve ETAP Chromium `http://<IP>:8765` adresini HTTPS'e zorlamadan açar · tahtadan erişim | F5 eki / F12 |
| 16 | Klavyesiz gezinme: yalnız bağlantılarla (A-Z dizin, konular) aramadan bir eserin sayfasına ulaşılır | F5 |
| 17 | Gün değişimi kapısı: program 3 gün kapanmadan açık kalır; her gün bir yedek alınır, IP denetlenir (saat taklidiyle) | F5 |
| 18 | Görevli kipinde parolasız `app/quit/` 403 döner, parolalı istek düzenli kapanışı başlatır | F5 |
| 19 | **ISBN künye sorgusu** (§8.5): (a) açılışta ve toplu içe aktarımda hiç dış istek çıkmaz; (b) kaynak ayarı kapalıyken hiç istek çıkmaz; (c) giden isteğin sorgu dizesi, gövdesi ve **bütün başlıkları** dolaşılır — normalize ISBN dışında hiçbir değer (kimlik, anahtar, çerez, okul adı, demirbaş no, kart no, barkod) geçmez; (d) yanıt NFC'ye normalleştirilir ve denetim karakterleri elenir, boyut tavanı aşılırsa yanıt düşürülür; (e) kullanıcı onaylamadan hiçbir alan yazılmaz | F3 |
| 20 | Ağ Kataloğu kaynak import taramasında giden bağlantı çağrısı ve künye modülü bulunmaz (§4.1 değişmezi) | F3 · F5'te yeniden |

---

## 6. Veri modeli

### 6.1 Okul çekirdeği (KS `apps/okul` — UYARLA)

| Model | Kütüphane için |
|---|---|
| `SchoolConfig` (pk=1) | + `kademe` · + `kisa_ad` · + `kutuphane_saatleri` · + `demirbas_no` + `demirbas_onayi` (§3) · + `bakanlik_sistemi_kullanimda` (§3) · zil, vardiya ve çizelge alanları alınmaz |
| `SchoolYear`, `SchoolTerm` | Aynen (KS'deki ad `SchoolTerm`) |
| `ClassSection` | Aynen |
| `Student` | Ad (şifreli) · **okul no (şifreli + kör indeks, U9)** · şube · durum ACTIVE/LEFT + **`left_at`**. `gender` alınmaz; `excel_ogrenci.py` ve `imports.py` buna göre uyarlanır (UY-2) |
| `Personnel` | Ad (şifreli), `is_active` (KS'de var) + **`left_at`** + **`member_kind`** (öğretmen / diğer personel). **Unvan ve branş alınmaz**: bir branşta çoğu zaman 1-3 öğretmen olduğundan düz branş, öğretmenin okuma geçmişini kişiye bağlar. `gender` ile aynı veri en aza indirme gerekçesi (V2-01). e-Okul personel aktarımı bu sütunları okumaz |
| `ImportRun` + e-Okul parser'ları | + öğrenci **ve personel** mutabakatı (§8.3) |
| `Holiday` (DD — UYARLA) | + tür **`SCHOOL_BREAK`**: ara tatil ve yarıyıl. DD bu günleri disiplin sürelerinde iş günü sayar; kütüphanede bunlar "öğrenciye kapalı gün"dür (UY-13, SU-6) · + `next_open_day()` · takvim ekranı · 2027 ve sonrası bayramlar için TAHMİNİ uyarısı |

*F1 eki (22.09.2026):* e-Okul personel aktarımı "Görevi" sütununu yalnız üye türü için
geçici okur, saklamaz; `Holiday.OTHER` ("İdari izin / diğer") dayanaksız program
kuralıyla her zaman kapalıdır; `Student` ve `Personnel` **ayrılış havuzu** alanlarını
(`leave_candidate_since`, `leave_candidate_run`) taşır ve ayrılış hiçbir kaydı silmez
(§14.1 F1 ekleri, 2, 3 ve 7).

**Unutma kancası** (KS'de öğrenci LEFT olunca hemen katı siler; burada uyarlanır):
- Açık ödünç, açık dosya ya da teslim varken kişi silinmez.
- Ayrılış yalnız üyeliği sonlandırır.
- ~~**Hiç üye olmamış** kişi ayrılınca ve açık yükümlülüğü yoksa hemen katı silinir.~~
  **F1 eki 7 (22.09.2026) ile kalktı: ayrılış hiçbir kaydı silmez** (ayrılanın iade
  etmediği kitap olabilir). Ayrılan kayıt saklama taramasına kalır; kullanıcının
  "Sil" eylemi eski kuralıyla sürer.
- Üyeler için §6.4'teki süreler geçerlidir (KM-4).
- **Ayrılış havuzu** (F1 eki 7): e-Okul aktarımı kimseyi ayırmaz; listede bulunmayan
  aktif kişi `leave_candidate_since` + `leave_candidate_run` ile havuzda bekler,
  durumu aktif kalır. Karar (ayrıldı / aktif kalsın / birleştir) yöneticinindir.

### 6.2 Kütüphane modelleri (OYS'den — UYARLA)

**Ortak değişiklikler:**
- `created_by` ve `by_user` düşer;
- `core.*` bağları `okul.*` olur;
- migration ağacı `0001`'den başlar.

| Model | Değişiklik |
|---|---|
| `LibraryPolicy` | **Ödünç süresi 15 gün ve sabittir**, ayar alanı yoktur (Yön. Md. 18: "on beş gündür", KM-17). OYS'nin 1-15 aralığı ve dönem sonu tavanı **alınmaz** · sayı sınırları: öğrenci 1-3, öğretmen 1-5, `max_loans_staff` 1-5 (varsayılan 3) · `staff_loans_enabled` açılırken **müdürlük kararının tarihi ve sayısı** zorunludur. Diğer personele ödünç Yönetmelikte ayrıca düzenlenmemiştir. 13/1 diğer personeli yalnız kullanıcı hizmetlerinden yararlananlar arasında sayar. Karar şartı ve sayı sınırı **programın ihtiyat kuralıdır** (AT-4) · `son_odunc_tarihi` (yıl sonu, §8.3) · `idle_minutes` (3) · `admin_max_minutes` (30) · `popular_min_members` (5) · saklama süreleri (§6.4) |
| `CommissionDecision` | Başkan ve katılımcılar **şifreli** · `DONATION_REVIEW` / `WEEDING` tür denetimi |
| `Acquisition` | `source_note` (bağışçı) **şifreli** · + **bağış ön kaydı** `DonationIntake`: nüsha açılmadan liste tutulur; karar girilince seçili kalemler tek işlemle kataloglanır, reddedilenler işaretlenir (SU-23) |
| `Work` | + `search_key`, `sort_key`, `author_sort_key`, `subject_sort_key` (T7) · + `isbn13` (normalize, ISBN-10 → 13, sağlama uyarısı) · + `section` → kontrollü **`Section`** listesi (ad, DOS aralığı, kısa tarif; Yön. Md. 4/1-a, 6/1) |
| `Copy` | **Tanımlayıcı tablosu** (SU-11, UY-22): `barcode` = 10 haneli kayıt no; `accession_no` aynı sayının tamsayı hâli, tek sayaçtan · `external_asset_ref` = TKYS sicil/kodu — **hiçbir akışta zorunlu değildir**, arayüzde geri plandadır ve Excel şablonunda da zorunlu değildir; yardım metni "Okulunuz Taşınır Kayıt ve Yönetim Sistemi'nde (TKYS) nüsha bazında kayıt tutmuyorsa bu alanı boş bırakın" der (S8 cevabı, 23.09.2026: sahada nüsha bazında TKYS kaydı fiilen tutulmuyor) · **`old_register_no`** = kitaptaki eski damga/defter no (isteğe bağlı) · `status` + `IN_REPAIR` giriş/çıkış yolu + **`DELIVERED`** (U11) · + `label_verified_at` · `shelf_location` → `Section` |
| **Yeni** `Delivery` (U11) | Nüsha · alan (Personnel ya da ClassSection; teslim açıkken PROTECT, kapandıktan sonra saklama sonunda SET_NULL — §6.4) · teslim tarihi · beklenen dönüş · belge no · geri alma tarihi. Ödünç değildir, Yön. Md. 18 sayı sınırı uygulanmaz |
| `CopyCounter` | Yıl `localdate()` ile alınır (D6) |
| **Yeni** `IssuedCard` (V2-05) | Verilmiş **bütün** kart numaralarının kör indeksi. Kişisizdir ve kalıcıdır; üyelik katı silinse de kalır. Yeni kart numarası buna karşı çakışma denetiminden geçer. "Asla yeniden kullanılmaz" değişmezini bu tablo sağlar. `CardCounter` kalkar |
| `CatalogImportRun` | + `source` (excel / ai_json / disa_aktarim) · + `payload_sha256` |
| `LabelSheetTemplate` | + `kind` (sırt / barkod / kart) · kalibrasyon **şablon + yazıcı** çiftiyle saklanır |
| `Membership` | XOR `Student`/`Personnel` · **kart no şifreli + kör indeks** · + `requested_at` · + **`CardRevocation`** (iptal edilmiş kart kör indeksi) |
| `Loan` | + `override_reason`: **şifreli**, kapalı liste + açıklama, "sağlık/aile bilgisi yazılmaz" uyarısı · + `cardless` + gerekçe (U12) · `membership` SET_NULL |
| `LossDamageCase` | + DAMAGED akışı · bedel yalnız ortaöğretimde · `responsible_note` şifreli |
| `WeedingBatch`/`WeedingItem` | + kalem silme · + teklifi geri çekme · + **TMY yol eşlemesi** (§10-E7) · + 28/1 komisyon adları (şifreli) · + harcama yetkilisi onayı · `approved_by_name` şifreli |
| `AnnualLibraryReview` | E9 bölümleri (§10) |
| `RareWorksSubmission` | nadir nüsha denetimi + komisyon kararı bağı |
| `StockTake`/`StockTakeItem` | Başlangıçta **anlık görüntü** alınır · iki ayrı seçenek (§9-10): (1) **TMY 32/3 durdurması** (kurul talebi + harcama yetkilisi adı ve tarihi) yalnız edinim, kayıttan düşme, devir ve kayıp dosyası çözümünü kapsar; (2) **"sayım için hizmet arası"** yeni ödüncü ve yeni teslimi durdurur ve okul kararıdır (F9 ekleri 27) · seçilen kilitler APPROVED ya da iptale kadar sürer · onayda her MISSING kalem yeniden doğrulanır · iptal yolu · LOST nüsha uzlaştırma · ödünçteki nüsha için kurul seçimi (sayımdan önce toplansın mı, kayda göre mi alınsın) · `surplus_barcode` · kurul adları ve onaylayan şifreli |
| **Yeni** `KatalogAyari` (pk=1) | açık/kapalı, port, dinleme kipi, seçili IP, son afiş IP'si, uyku engelleme, vitrin, `/konular` açık mı. **Port ve IP'nin tek kaynağıdır** |
| **Yeni** `kd_katalog_populer` | (eser, pencere, sıra), eşikli, kapanmış pencereler dondurulmuş |
| **Yeni** `BelgeIzi` | Resmî belgenin kişisiz izi: tür, tarih/sayı, sha256. Anonimleştirmeden sonra yeniden basımda "Anonimleştirilmiş kopya — ıslak imzalı asıl nüsha okul arşivindedir" ibaresi (KM-12) |

### 6.3 Şifreleme kapsamı ve kuralları

**Şifreli alanlar (Fernet):**
- `Student` adı ve okul no'su (+ kör indeks);
- `Personnel` adı;
- `Membership.card_no` (+ kör indeks);
- `Loan.override_reason` ve kartsız ödünç gerekçesi;
- `LossDamageCase.responsible_note`;
- `CommissionDecision` başkan ve katılımcıları;
- `StockTake` kurul metni;
- ayıklama ve sayım onaylayan adları;
- 28/1 komisyon adları;
- `Acquisition.source_note`;
- `DonationIntake` bağışçı alanı.

**Açık kalanlar:**
- katalog alanları (T6);
- şube;
- üye türü (`member_kind`);
- barkod;
- tarihler.

Personelin unvanı ve branşı modelde yoktur (§6.1).

**Kör indeks** (T14):
- `HMAC-SHA256(HKDF(DEK, info="kd-kor-indeks"), normalize(değer))`.
- Kart okutma, e-Okul eşleştirmesi ve iptal kart denetimi tam eşleşmeyle bu indeksten
  yapılır.
- Okul no'ya göre sıralama Python'dadır.
- Anahtar DEK'ten türediği için parola değişimi indeksi bozmaz.

**Kurallar** (UY-1, UY-2, EK-2):
1. Sihirbazın **ilk adımı parola + kurtarma anahtarıdır**. Anahtar yazdırılır, USB'ye
   PDF olarak kaydedilir ya da elle yazılır; bir parçası geri yazdırılarak doğrulanır.
   Kural "basım zorunlu" değil, **"saklama zorunlu"**dur.
   *F1 eki (22.09.2026):* doğrulama sunucuya da işlenir (`guvenlik.json`'da damga) ve
   **kurulum damgasız tamamlanmaz**; anahtar ekranda değilken kâğıttaki anahtarı
   doğrulama ve anahtarı yenileme yolları vardır (§14.1 F1 ekleri, 8).
2. Parola kurulmadan kişi yazan bütün uçlar **409** döner: e-Okul aktarımı, kişi CRUD
   ve üyelik.
3. `EncryptedField.get_prep_value`, anahtar yokken boş olmayan değerde **hata
   yükseltir** (fail-closed). İstisna yalnız migrate ve test için açık bir bağlamdır.
4. `enable()` yalnız parmak izi boşken, kişi tabloları boşken çalışır.
5. `PRAGMA secure_delete=ON`.
6. **Parolasız dal sökülür** (F1 iş kalemi):
   - `disable`, `_run_decrypt_pass` ve `resume_pending`'in DECRYPTING dalı;
   - `plaintext_writes`;
   - `backup._write_plain`;
   - `backup_restore`'daki düz `SQLITE_MAGIC` dalı;
   - `restore.py` ve `live_restore`'daki düz dallar;
   - `security/disable/` ucu;
   - FE "Parolayı kaldır".

   İlk açılışta `yedekleme.json` yokken (kişi verisi de yokken) günlük yedek **atlanır**.
   Bu davranış testle sabitlenir.

### 6.4 Saklama ve anonimleştirme

| Veri | Kural | Varsayılan |
|---|---|---|
| Hiç üye olmamış ve ayrılmış kişi | **Ayrılışta SİLİNMEZ** (F1 eki 7): kayıt kalır; saklama taraması aday gösterir, yönetici onayıyla silinir. *F11:* üye olmuş ayrılan kişi de aynı kuralla (açık işi yoksa) | **ayrılış + 2 yıl** (KULLANICI KARARI 27.09.2026; TB16 kapandı — §14.1 F11 ekleri S-1) |
| Sonlanmış üyeliğin ödünç ve dosya bağları | `terminated_at + N` sonunda `membership=NULL` + `anonymized_at`. `override_reason` ve gerekçe metinleri temizlenir | N = 2 yıl |
| Sonlanmış üyelik satırı + kişi kaydı | Açık yükümlülük yoksa aynı süre sonunda katı silinir | N = 2 yıl |
| **Aktif** üyenin iade edilmiş ödünçleri | Ders yılı sonu + M sonunda kişi bağı koparılır, `override_reason` temizlenir | M = 1 yıl (A3) |
| **Aktif** üyenin kapanmış kayıp/hasar dosyası | Kapanış + N sonunda kişi bağı ve `responsible_note` temizlenir | N = 2 yıl |
| "Bedel belirlendi" ya da "Bedel teslim alındı"da (`PRICE_DETERMINED` / `PRICE_RECEIVED`) bekleyen dosya | Yıllık hatırlatma listesine düşer, sessizce silinmez (F7 ekleri 26: bedel iki adımdır) | — |
| Kapanmış teslim (U11) | Geri alma + N sonunda alan bağı koparılır (`Delivery.recipient` SET_NULL). E15 belgesi için `BelgeIzi` tutulur. Teslim açıkken alan kişi silinemez (PROTECT; açık yükümlülük sayılır) | N = 2 yıl |

**Çalışma biçimi.**
1. Gün değişimi kapısında aday tespiti yapılır ve pano kartı düşer.
2. Yönetici onayıyla geri dönüşsüz tetik çalışır.
3. Tetik öncesi `pre-anonim-<tarih>.kdbak` yedeği alınır. Bu yedek **rotasyona girer**
   (14 gün). Tetik öncesi yedek KS K14'te yok, bu projede eklendi (EK-18).
4. Onay beklemenin azami süresi **6 aydır**. Süre dolunca kapatılamayan bir uyarı çıkar.
   Süre, Silme Yönetmeliği'nin periyodik imha hükmü depoya alınınca ona göre ayarlanır.

**Yedeklerdeki kalıntı** (V2-02). Anonimleştirilen bağlar yedeklerde bir süre daha
bulunur:
- günlük ve `pre-anonim` yedeklerde en çok **14 gün**;
- `pre-migrate` yedeklerde **son 5 güncellemeye kadar**. KS bu yedekleri yaşa göre
  değil adede göre tutar. Onaylı anonimleştirme tetiği, tetik anından eski
  `pre-migrate` yedeklerini de siler;
- geri yüklemenin veri klasöründe kenara aldığı önceki veritabanında
  (`db-onceki-<tarih>-<saat>.sqlite3` ve `-wal`/`-shm` eşleri) — **tetik, adındaki tarihi
  tetik anından 14 günden eski olanları siler**; daha yenileri yakın tarihli geri yüklemenin dönüş yolu
  olarak kalır, gerekmiyorlarsa kütüphane yöneticisi siler (KULLANICI KARARI 27.09.2026 —
  §14.1 F11 ekleri, karar turu KT-3);
- kullanıcının indirdiği şifreli yedekler ve dış kopyalar (USB) okulun elindedir. İmha
  kuralı kılavuzda yazılıdır.

Aydınlatma metni bu kapsamı aynen yazar.

*F11 eki (27.09.2026):* kuralların ayrıntısı (ders yılı sonunun tanımı, kişi bağının F7
kuralıyla tutarlılığı, şube tesliminin kapsam dışı kalması, tetiğin tek işlemi ve önizleme
parmak izi, belge ibaresi) §14.1 **"F11 ekleri — S kolu"**ndadır. *F11 düzeltme turu:*
yeniden eşleşmeye karşı üç bekletme kuralı (öğretmen teslimi belge no düzeyinde; kişisini
tesliminden bulan dosya teslimiyle; açık ya da süresi dolmamış dosyaya bağlı ödünç dosyayla)
ve bağı koparılan kaydın arşivdeki ıslak imzalı asılla eşleşebildiği sınırı — §14.1 **"F11
ekleri — düzeltme turu"** D-1, D-3, D-12.

---

## 7. Barkod, etiket, dolaşım masası

### 7.1 Barkod ve kart şeması

| | Biçim | Örnek |
|---|---|---|
| Nüsha | 10 hane: `YYYY` + 6 hane sıra | `2026000123` → basılı `2026-000123` |
| Üye kartı | 8 hane: `9` + 6 **rastgele** + 1 mod-10 sağlama | `94718263` |

- Uzunluk ve ön ek iki türü ayırır.
- Numaralar asla yeniden kullanılmaz.
- Okuyucu girdisi normalize edilir. Aynı yardımcı FE'de ve backend'de bulunur.
- **13 haneli 978/979 girdi**, yani kitabın ISBN barkodu, özel ileti verir: "Bu ISBN
  barkodu. Kitabın kütüphane etiketini okutun." Masadaki okuyucuda EAN/UPC sembolojisi
  kapatılabilir. ISBN okutarak hızlı kayıt yönetici ekranında yapılır (SU-3) ve künye
  önerisi §8.5'ten gelir.
- **Elle yazılan ISBN-10 tam ayrılamaz (TB22).** Okutulan ISBN barkodu 13 hanedir ve
  978/979 ile kesin ayrılır; ama kullanıcı künye sayfasındaki 10 haneli eski ISBN'i
  ELLE yazarsa ayrım yalnız yıl ön ekiyle yapılabilir (`SCAN_YEAR_MIN`…`SCAN_YEAR_MAX`
  = 2000-2999). İlk dört hanesi bu aralığa düşen ISBN-10'lar nüsha barkodu sanılır;
  `SCAN_YEAR_MAX` üst duvarı da bir varsayımdır. Kabul edilmiş kalan risktir: kapatmanın
  tek yolu U7 ve T8'deki salt rakam barkod şemasını değiştirmektir.

### 7.2 Etiketler

**Code128 hesabı** (düzeltildi; GA, UY-4, EK-27):
- 10 hane = başlangıç 11 + 5 × 11 + sağlama 11 + bitiş 13 = **90 modül**, sessiz
  bölgelerle 110.
- Modül genişliği yazıcı noktasına hizalanır: **X = 0,254 mm** (300 dpi'de 3 nokta,
  600 dpi'de 6). Bu da 22,9 mm, sessiz bölgelerle **27,9 mm** eder.
- Kart: 79 modül (sessiz bölgelerle 99).

**Etiket türleri.**

1. **Sırt etiketi.** Yer numarası alt alta 2-3 satır basılır: sınıflama / yazar kodu /
   cilt-nüsha. Kısa okul adı eklenir.
   - Tabaka S4'te sırt ölçümüne göre seçilir.
   - Sırtı dar kitaplarda etiket ön kapağa yapıştırılır. Koruyucu bant önerilir
     (SU-13).
2. **Barkod etiketi.** Code128-C, okunur metin, **yer numarası**, kısaltılmış eser adı,
   okul kısa adı.
   - **QR varsayılan olarak kapalıdır.** Varsayılan tabaka 38,1 × 21,2 mm (A4'te 65
     etiket, ör. Tanex TW-2065).
   - QR istenirse 48,5 × 25,4 ya da 52,5 × 29,7 mm şablonu kullanılır. S4'teki satın
     alma bu karardan **sonra** yapılır (SU-12).
   - QR içeriği URL değil, rakamdır.
3. **Üye kartı.** 85 × 54 mm, A4'e 10 kart.
   - Kartta: Code128 kart no, ad, üye türu, okul adı. **Sınıf yazmaz**: sınıf her yıl
     değişir ve gereksiz veridir (KM-24).
   - Şube bazında toplu basımda sınıf yalnız sıralama için kullanılır.

**Basım ve yapıştırma** (SU-9):
- **Basım sırası seçilebilir.** Varsayılan yer numarası sırasıdır; Excel satırı ya da
  barkod sırası da seçilebilir. Sırt ve barkod etiketleri **aynı sıra ve hücre
  düzeninde** basılır.
- Basım onayından sonra "basıldı" işaretlenir ve geri alınabilir (D10).
- **Etiket doğrulama okutması** yapıştırmadan sonra `label_verified_at` alanını yazar.
  Doğrulanmamış nüshalar raporlanır. Okutma görevli kipinde de açıktır; rapor yönetici
  kipindedir (§14.1 F4 ekleri 11).

### 7.3 Dolaşım masası (durum tablosu)

| Durum | Girdi | Sonuç |
|---|---|---|
| Boş | kart | ÜYE bağlamı: ad + kalan hak (sınıf yok) |
| Boş | kitap | Açık ödünçteyse **iade**. Değilse durumuna göre ileti: "rafta — ödünç değil", "kayıp kaydında", "onarımda", "sınıf kitaplığında" |
| ÜYE | kitap | Ödünç verilebilirse ödünç. Değilse sebep (kişisel olmayan) |
| ÜYE | kitap başka üyede | "Bu kitap başka bir üyede. Önce iade alınsın mı?" (görevli: iade + uyarı) |
| ÜYE | 60 sn işlem yok · "Bitti" · başka kart | Bağlam kapanır |
| Her durum | iptal kart | "İptal edilmiş kart — kütüphane yöneticisine yönlendirin" |
| Her durum | tanınmayan / ISBN | Özel ileti (§7.1) |

**BarcodeInput** ortak bileşeni:
- kendiliğinden odaklanır;
- Enter ile gönderir;
- gönderim anında alanı temizler ve okumaları kuyruğa alır;
- sesli ve görsel geri bildirim verir;
- odak kaybında görünür uyarı verir (Windows bildirimi ya da güncelleme penceresi
  odağı çalabilir);
- bir pencere açıkken kuyruk bekler; odak yazı alanında değilse okuyucunun kodu
  tampona alınır ve pencere kapanınca işlenir (§14.1 F6 ekleri 22). Kart okutma
  kilidi (GA-7) pencere değil, kutunun üstünde bir şerittir: iade kilitlenmez
  (§14.1 F6 ekleri 21).

**Kamerayla okuma v1'de yoktur.**

---

## 8. İçe ve dışa aktarma

### 8.1 Excel ile katalog girişi (U6)

**Şablon ve sütun sözlüğü F1'de sabitlenir.** Sahadaki veri girişi programı beklemeden
Excel'le başlayabilir (SU-10).

**Sütunlar:**
- eser adı\*, yazar, çevirmen, yayınevi, baskı, yıl, ISBN, konu, sınıflama kodu, dil,
  tür;
- nüsha sayısı **ya da** "satır başına tek nüsha" kipi;
- bölüm/raf;
- **eski kayıt no** (isteğe bağlı);
- ciltli süreli yayın, danışma.

**Kurallar:**
- KS'nin TR sütun eşlemesiyle `.xlsx` ve `.xls` okunur.
- Önizleme, uygulamayla aynı kodu savepoint içinde koşturur (ADR-0034).
- Eşleşme kovaları: yeni / mevcut / şüpheli. Şüpheli satır tek tek karar ister.
- Aynı dosyanın ikinci kez uygulanması `payload_sha256` uyarısıyla engellenir. Satır
  başına en çok 50 nüsha açılır. `shelf_location` aktarılır (D5).
- Tür ya da konu **"ders kitabı"** ise danışma bayrağı varsayılan olarak açık gelir
  (Yön. Md. 14/1-a, 16/1-a). Önizlemede gösterilir (SU-24).
- Bölüm/raf değerleri kontrollü `Section` listesiyle eşleştirilir. Eşleşmeyen değer
  önizlemede sorulur.
- Uygulamadan sonra "bu partinin etiketlerini bas" kısayolu çıkar.

**Geriye dönük giriş yöntemleri** (kılavuzda iş sırasıyla anlatılır):

| Yöntem | Akış |
|---|---|
| **A. Önce liste** | Excel → içe aktar → yer numarası sırasında etiket bas → raf raf yapıştır → doğrulama okutması |
| **B. Önce etiket** — **okulun ASIL yolu** (S8 cevabı, 23.09.2026) | Boş barkod aralığı ayrılır ve basılır → kitap elde, ISBN + etiket okutularak hızlı kayıt → sonradan künye tamamlanır (§8.5 künye getirme bu adımı hızlandırır) |

**Yöntem B neden asıl yol** (S8 cevabı, 23.09.2026). Okulda hazır bir Excel listesi
**yoktur**; bu yüzden "önce liste" varsayımıyla planlanan sıra sahada karşılığı olmayan
bir varsayımdır. Sonuçları: F3'te **hızlı kayıt akışı** (ISBN okut → künye doldur →
barkod bas) Excel içe aktarımıyla **eşit önceliktedir**; F4 etiket basımı **kritik
yoldadır**, çünkü yöntem B etiketsiz başlayamaz. Excel yolu bırakılmaz: dışa aktarım,
bağış listeleri ve başka okulların hazır listeleri için gereklidir.

**Geçiş dönemi kuralı.** Etiketsiz kitap masaya gelirse hızlı kayıt yapılır ve tek
etiket basılır ya da kitap kâğıt deftere geçer. Dönüşüm bitince kâğıt defter kapatılır.

**Bağış ön kaydı.** §6.2'deki `DonationIntake`: liste tutulur, komisyona sunulur,
karar gelince toplu kataloglanır.

### 8.2 AI köprüsü (isteğe bağlı)

- OYS JSON şeması (v1) ve komut korunur. Komuttaki "Dewey" ifadesi "sınıflama kodu
  (tahmini)" diye genelleştirilir.
- Arayüz notu şunu söyler:
  - liste kişisel veri içermemelidir;
  - listeyi dış hizmete kullanıcı taşır;
  - program hiçbir servise bağlanmaz;
  - bu adım BSG Yönergesi 11/23 ve 11/3-h/ı ile çatışabilir, asıl yol Excel'dir.
- Komuta **yalnız künye sütunları** girer. Demirbaş no, edinim ve bağışçı bilgisi
  girmez.
- ESTIMATED kodlar katalogda "tahmini" rozetiyle görünür.
- *U13 eki (23.09.2026):* künye eksiğini kapatmak için **§8.5'teki ISBN yolu daha
  güvenlidir** ve kılavuzda önce o anlatılır: AI köprüsünde okulun **kitap listesi**
  dış hizmete çıkar (BSG Yönergesi 11/23 ve 11/3-h/ı tartışması buradan doğar), ISBN
  yolunda dışarı yalnız kitabın arka kapağındaki numara çıkar.

### 8.3 Öğrenci ve personel; yıl akışları

**Kaynak.** e-Okul sınıf listesi (OOG01001R020) ve personel listesi (OOK01001R1). KS
hattı kullanılır, `gender` alınmaz.

**AKTARIM KİMSEYİ AYIRMAZ** (F1 eki 7, 22.09.2026): mutabakatta listede bulunmayan
aktif kişi **ayrılış havuzuna** girer, durumu aktif kalır; karar Kişiler → Ayrılış
Havuzu'nda verilir. Aşağıdaki kapsam kuralları "kimin havuza gireceğini" belirler.

**Öğrenci mutabakatı** (EK-21):
- Varsayılan olarak **yalnız dosyada bulunan şubelerle** karşılaştırılır.
- Bütün okulla karşılaştırma, ancak açık bir "bu dosya okulun tam listesidir"
  onayıyla yapılır; panel bütün şubeleri içeren tek dosyayı belirgin biçimde önerir.
- Önizleme şube bazında etkiyi ve "N öğrenci havuza eklenecek, M öğrenci havuzdan
  çıkacak" sayılarını gösterir.
- Tek şubelik dosya diğer şubeleri LEFT yapmaz — hiçbir dosya kimseyi LEFT yapmaz;
  bu testle sabitlenir.
- *F1 eki (22.09.2026):* havuza ekleme yalnız kanıtla; yeniden aktifleşme numara + ad
  eşleşmesiyle; şube şube yüklemenin bilinen sınırı, havuz sayesinde geri
  alınabilirdir (§14.1 F1 ekleri, 4 ve 7).

**Personel mutabakatı** (EK-20):
- Listede olmayan aktif personel havuza girer (eski "ayrıldı sayılsın mı?" seçimi
  ve `mark_left_ids` kalktı — F1 eki 7).
- Ada göre eşleşmeyen yeni satırda "olası aynı kişi" uyarısı çıkar. Birleştirme
  aracıyla üyelik ve ödünçler eski kayıttan taşınır (ör. soyadı değişimi);
  birleştirme ayrılış havuzundan da yapılır.

**Havuzda "ayrıldı" kararı verilenler:** durum LEFT olur, `left_at` yazılır, üyelik
sonlanır, açık ödünç ve teslimler ilişik listesine düşer; **kayıt silinmez**.

**Yıl sonu akışı (Mayıs-Haziran; SU-8, EK-22).** Mezunlar Haziran'da ayrılır; Eylül'de
kitap toplamak fiilen imkânsızdır.
1. `son_odunc_tarihi` politikası. Son sınıflar için daha erken bir tarih isteğe
   bağlıdır.
2. Son sınıflar önce gelecek biçimde "toplama" görünümü ve E4 pusulaları.
3. Son sınıflar ile nakil gidenler için açık ödünç ve teslim listesi.
4. Mezuniyetten önce ilişik listesi ve "İlişiği yoktur" belgeleri.

"İlişiği yoktur" belgesi karne ya da diplomanın ön koşulu diye sunulmaz; Yönetmelikte
buna dayanak yok, yalnız "iadesi sağlanır" hükmü var.

**Yıl başı akışı.** Yeni e-Okul listesi → mutabakat (nakil ve kaçırılanlar) → kapalı
günlerin (ara tatil, yarıyıl) girilmesi.

`year_rollover` **alınmaz**: sınıf atlama ve mezun pasifleştirme e-Okul aktarımı ve
mutabakatla karşılanır.

### 8.4 Dışa aktarım (U1)

- **Tek sürümlü şema** `docs/disa-aktarim.md`'de tanımlanır ve içe aktarımın üst
  kümesidir. Ek sütunlar: barkod, kayıt no, eski kayıt no, TKYS kodu, durum, edinim
  yöntemi ve tarihi, bütün bayraklar, çevirmen, baskı, bölüm.
- İçe aktarıcının **"dışa aktarım dosyası" kipi** barkodu ve kayıt no'yu korur,
  sayaçları ilerletir. **Gidiş-dönüş testi** bu kipte tanımlanır (EK-10).
- **Üye özeti = kişisiz sayılar:** türe ve şubeye göre üye sayısı.
- **Alfabetik katalog dökümü (E17):** yazar, eser adı ve konu eksenlerinde. Yön. Md. 11/1'in
  gereğidir ve denetimde kanıt olur.
- **Taşınır Kütüphane Defteri dökümü** (TMY 9/1-ç; ciltsiz süreli yayın girmez,
  10/1-a-4 ve 15/4) ve **Yönetim Hesabı Cetveli
  hazırlığı** (TMY 34/2-c, **34/3-a**).
- **Kişi dökümü** (KVKK md. 11): okul no ile üyelik, ödünç, dosya ve teslim kayıtları.
  Yalnız yönetici kipinde çalışır.

### 8.5 ISBN ile künye getirme (U13, F3)

Kitabın arka kapağındaki ISBN barkodu okutulur ya da numara elle yazılır; program eser
ekleme formuna künye **önerisi** doldurur. Okutulan kodun ISBN olduğunu ayırt eden yol
F2'de hazırdır (`apps/kutuphane/isbn.py`, `barcode.py::classify_scan`); F3'ün işi yalnız
"numaradan künye getirme" halkasıdır. Yöntem B'nin (§8.1) hızlı kayıt adımını hızlandırır.

**Kaynaklar ve sıra.** Önce Bakanlık kataloğu, bulunamazsa Open Library (U13). Ölçümler
23.09.2026 tarihlidir.

| Kaynak | Uç | Dönen alanlar | Ölçülen durum |
|---|---|---|---|
| **1. Kültür ve Turizm Bakanlığı halk kütüphaneleri kataloğu** (KYGM, Koha/Zebra) | SRU 1.1, düz HTTP, port 210: `koha.ekutuphane.gov.tr:210/biblios?version=1.1&operation=searchRetrieve&query=bath.isbn=<isbn13>&maximumRecords=5&recordSchema=marcxml` · kimlik ve anahtar **gerekmez** | MARCXML: 020 ISBN · 100 yazar · 245 eser adı, alt başlık ve sorumluluk (çevirmen/editör dâhil) · 260/264 yayın yeri, yayınevi, yıl · 300 sayfa ve boyut · 650 konu başlığı · 041 dil · 040 kataloglayan kurum · **082 Dewey** ve **090 yer numarası** | Türkçe karakterler **tam doğru** (UTF-8). 5 örnek ISBN'in 4'ü bulundu. Yanıt ~0,3 sn. **TLS yok.** **Mükerrer kayıt:** tek ISBN için 123 kayıt döndü. Yayımlanmış kullanım şartı, lisans ve atıf kuralı **yok** (TB20, S14) |
| **2. Open Library** (yedek) | HTTPS + JSON: `openlibrary.org/isbn/<isbn>.json` (302 ile `/books/OL…M.json`'a gider) · `openlibrary.org/search.json?q=isbn:<isbn>` · `openlibrary.org/api/volumes/brief/isbn/<isbn>.json` · **eski `/api/books` ucu ölü** (404) | title, publishers, number_of_pages, publish_date, isbn_10/13, language, author_name (search ucunda) · **Dewey/sınıflama yok** | Türkçe verisi **kusurlu ve ölçülmüştür:** harf düşmesi ("Yap Kredi Yaynlar", "Destek Yaynlar") · ham HTML varlığı (`Do&#x11F;an Kitap`) · **ayrışık (NFD) kod noktaları** ("İletişim") · **çevirmen yazar sayılmış** (Orhan Pamuk kitaplarına Kazak ve İspanyol çevirmenler yazar olarak eklenmiş) · Amazon kaynaklı **uydurma tarihler** ("13 Nisan", "28 Ekim") — kalemin kütükteki yeri **TB21**. Belgeli hız sınırı: tanıtılmamış istemci 1 istek/sn |

**Sert kurallar** (hepsi §5.10-19 ve §5.10-20 ile kilitlenir):

1. **Varsayılan KAPALI.** Ayarla açılır, yalnız yönetici kipinde. Kapalıyken hiç istek
   çıkmaz.
2. **Yalnız kullanıcının başlattığı tek istek.** Açılışta, arka planda ve **toplu içe
   aktarımda ASLA** istek atılmaz (Open Library'nin açıkça yasakladığı "yüzlerce tekil
   kitap isteği" tam olarak budur). Saniyede en çok bir istek.
3. **Dışarı yalnız normalize ISBN gider.** İstekte kimlik, anahtar, çerez, okul adı,
   demirbaş no, kart no, barkod, kitap listesi ve kullanıcı adı **bulunmaz**; sorgu
   dizesi, gövde ve başlıklar testle dolaşılır. Open Library'nin şartı gereği
   `User-Agent` yalnız program adını ve sürümü taşır.
4. **Yanıt güvenilmeyen girdidir** (§4.3): boyut ve alan uzunluğu tavanı, denetim
   karakteri temizliği, **NFC normalleştirmesi zorunludur** (ayrışık girdide
   `apps/okul/normalize.py` katlaması eşleşmiyor — ölçüldü; NFC olmadan kullanıcı kendi
   kataloğundaki kitabı bulamaz ve bu **sessizce** olur), HTML varlıklarının çözülmesi,
   kısa zaman aşımı. **Yönlendirme kendiliğinden izlenmez;** Open Library'nin `/isbn/`
   ucundaki 302 aynı host içinde ve en çok bir kez izlenir, başka hosta giden
   yönlendirme düşürülür.
5. **Kullanıcı onaylamadan hiçbir alana yazılmaz.** Alanlar ön izleme olarak dolar, her
   alanın yanında **kaynak ve tarih etiketi** durur ("Bakanlık kataloğu, 23.09.2026"),
   dolu alan sessizce üzerine yazılmaz. **Çevirmen alanı dışarıdan doldurulmaz**
   (kaynaklar çevirmeni yazardan ayırmıyor), kullanıcıya sorulur.
6. **Yerel önbellek:** aynı ISBN ikinci kez sorulmaz.
7. **TLS sistem sertifika deposundan doğrulanır ve sistem proxy'si kullanılır.** MEBNET'te
   SSL denetimli proxy vardır ve istemcilere MEB kök sertifikası kurulur (BSG Yönergesi 11/19,
   R8 §4); `certifi` ile çalışan bir istemci tam da hedeflenen ağda sessizce patlar.
8. **Ağ Kataloğu süreci hiçbir dış bağlantı açmaz** (§4.1 değişmezi).
9. **Fail-open.** Uç ölürse, yavaşsa, engelliyse ya da ağ kapalıysa program aksamaz:
   sessiz başarısızlık ve "İnternetten getirilemedi, elle girebilirsiniz" iletisi. Elle
   giriş ve Excel içe aktarımı her koşulda tam işlevlidir.
10. **Konum dili** (§3): arayüz "resmî künye" ya da "Bakanlık sisteminden geliyor"
    izlenimi vermez; künye "dış kaynaktan alındı, doğrulayın" rozetiyle gösterilir.

**Mükerrer kayıt kuralı.** Tek ISBN için yüzlerce kayıt dönebilir (ülkedeki her halk
kütüphanesi aynı kitabı ayrı kataloglamıştır; ölçülen en yüksek değer 123). Program
sessizce ilk kaydı almaz: **en zengin kayıt** seçilir (082 ve 090 taşıyan, 300 ve 650
dolu olan tercih edilir), kullanıcıya **kaç kayıt bulunduğu** söylenir ve gerekirse ilk
birkaç aday listelenip seçtirilir.

**Çevrimdışı yol** (kütüphane masasında internet yoksa; U13'ün ikinci yarısı). Künyesi
eksik eserlerin **ISBN listesi dışa aktarılır** → internetli **başka bir cihazda**
doldurulur → dosya geri aktarılır. Geri aktarım **ayrı bir künye tamamlama hattı**
kullanır (eşleşme ISBN üzerindendir; ön izleme + alan alan onay akışı ve dili katalog
içe aktarımıyla aynıdır). Dosya kişisel veri taşımaz.

*F3 eki (23.09.2026):* bu paragraf önce "F3'ün içe aktarma hattını kullanır" diyordu;
uygulama bilinçli olarak ayrıldı ve metin koda göre düzeltildi. Gerekçe: içe aktarma
hattı her satır için **nüsha açar**, oysa çevrimdışı dosya var olan eserlerin
künyesini tamamlar — aynı hattan geçseydi 500 satırlık bir künye dosyası 500 yeni
nüsha açardı. Dosyanın sayfa adı da bu yüzden "Katalog" değil "Künye"dir
(`import_schema.CATALOG_SHEET` yalnız "Katalog" sayfasını okur; ayrı ad kazayı baştan
keser). Kod: `apps/kutuphane/kunye/offline.py`, uçlar
`library/metadata/offline-export|offline-preview/`, ekran `CevrimdisiKunyePaneli`.
Kullanıcıya görünen iki ekranın dili ve onay akışı aynı kalır (sözlük). **Kurum bilgisayarına telefon, mobil modem ya da kişisel erişim noktası
bağlanarak internet alınamaz** (BSG Yönergesi 11/18): bu yol *ayrı cihaz* demektir, aynı
cihaza ikinci hat değil. Taşımada BSG Yönergesi 10/4-10/5'teki taşınabilir bellek kuralları
geçerlidir.

**Mevzuat durumu** (depodaki metinlerden doğrulandı).
- Yönerge **11/23** ("Bakanlığa ait … veri" dışarı aktarılmaz) ile **çatışmaz**: ISBN
  sorgusu dışarı veri çıkarmaz, veri getirir. §8.2 AI köprüsünden temel farkı budur.
- Yönerge **11/3-h** ("resmî işlemler dışındaki interaktif uygulamalara erişmek") ile
  **çatışmaz**: kataloglama, Yön. md. 8/1-a ile kurulmuş resmî bir iştir.
- Yönerge **5/8** ve **6/7** kişisel veri paylaşımını yasaklar; "dışarı yalnız ISBN
  gider" kuralı testle kilitlendiği sürece devreye girmez. *(Bu yasak **11/8'de
  değildir**; 11/8 kişisel bilişim kaynaklarıyla ilgilidir ve bu belgede demirbaş
  bilgisayar bağlamında kullanılır.)*
- **KVKK:** dışarı çıkan ISBN esere aittir, gerçek kişiye değil (KVKK md. 3/1-d), bu yüzden
  kişisel veri işlenmez; KVKK md. 9 (yurt dışına aktarım) tetiklenmez ve KVKK md. 10 aydınlatma
  yükümlülüğü **doğmaz** — yükümlülük kişisel verinin elde edilmesine bağlıdır.
  **Bu yüzden aydınlatma metnine (E13) satır EKLENMEZ.** Gereken satırlar E3 BTR bilgi
  notuna (§5.9), Hakkında sayfasına ve `docs/kurulum.md`'ye girer.
- **Operasyonel engel hukuki değildir:** Yönerge **11/12** kategorisi olmayan adrese
  erişim izni verilmediğini söyler ve talebi `yardimmasasi.meb.gov.tr`'ye bağlar; karar
  okulun elinde değildir. Bakanlık ucu ayrıca standart dışı **210 portunda ve düz
  HTTP'de** çalışır; BSG Yönergesi 11/22 önceliği 21/80/443'e verir. İki adresin okul ağından
  erişilebilirliği **doğrulanmamıştır** ve BTR ile sınanır (S15).

**Lisans ve izin durumu — açık kalan risk.** Bakanlık ucunun yayımlanmış bir kullanım
şartı, API belgesi, lisansı ya da atıf kuralı **yoktur** (arandı, bulunamadı); aynı
sunucunun web yüzeyi WAF ile korunmakta, OAI-PMH ve OPAC kazımasına kapalıdır. Yani
açık port bilinçli bir hizmet olmayabilir ve her an kapanabilir. Buradan çıkan kural:
**tek tek sorgu ile okulun kendi kataloğunu doldurmak** ile **kayıtları toplu indirip
programla birlikte dağıtmak** hukuken aynı şey değildir; **ikincisi yapılmaz.** Yazılı
izin ve atıf koşulu kuruma sorulur (S14). Ayrıca kullanılmayacak kaynaklar: TO-KAT
(`robots.txt` = `Disallow: /`, tam yasak), Milli Kütüphane KAŞİF (yalnız POST +
`__VIEWSTATE`, kazımadan başka yol yok), Bakanlığın ISBN başvuru sistemi (e-Devlet T.C.
kimlik no + şifre ister; program kimlik bilgisi ne isteyebilir ne saklayabilir),
kitap perakendecileri (API yok, kullanım koşulları doğrulanamadı).

---

## 9. Dolaşım kuralları (testlerle sabitlenecek)

1. **Kim ödünç alabilir.**
   - Üye öğrenci ve öğretmen alabilir (Yön. Md. 16/1, 17/1).
   - Diğer personele ödünç Yönetmelikte ayrıca düzenlenmemiştir; 13/1 diğer personeli
     yalnız kullanıcı hizmetlerinden yararlananlar arasında sayar. Programda bu seçenek
     okul müdürlüğü kararıyla açılır; bu, programın kuralıdır. Sayı sınırı okulun
     takdiridir (`staff_loans_enabled`, `max_loans_staff`).
   - Veli alamaz.
2. **Üyelik isteğe bağlıdır** (Yön. Md. 17/1 "üye olmak isteyen"). Şube bazlı üyelik istek
   listesinden yapılır.
3. **Ödünç verilmeyenler** (Yön. Md. 16/1 a-c):
   - danışma kaynağı: ders kitabı, ansiklopedi, sözlük, atlas (Yön. Md. 14/1-a);
   - piyasada mevcudu olmayan eser;
   - süreli yayın.

   Tek türetim `is_loanable`'dır (§5.1).
4. **Süre ve sayı** (Yön. Md. 18):
   - "Bir kitabı ödünç alma süresi **on beş gündür**." Süre sabittir.
   - Bir defada öğrenciye en fazla 3, öğretmene en fazla 5 kitap verilir.
   - Sayı sınırları ve 3. maddedeki kaynaklar **hiçbir kipte** istisna almaz.
5. **İade tarihi.**
   - `bugün + 15` hesaplanır.
   - Kaydırma iki ayrı kuraldır, dayanakları farklıdır (AT-3):
     - **Hafta sonu, resmî ve dini tatil:** son gün bu günlere rastlarsa iade tarihi
       izleyen ilk iş gününe geçer. Yönetmelikte hüküm yoktur. TBK md. 93'teki genel
       ilkeye kıyasen, öğrencinin lehine bir uygulamadır; TBK md. 92-93 alıntısı
       docs/mevzuat'a alınır.
     - **Ara tatil ve yarıyıl:** bunlar kanunen tatil günü değildir; mesai sürer. Bu
       kaydırmanın **mevzuat dayanağı yoktur**. Okulun tercihidir: öğrenci okulda
       değilken sahte gecikme doğmasın diye iade tarihi dersin başladığı ilk güne kayar
       (UY-13, SU-6). Ayarla kapatılabilir.
   - Pusulada ve kılavuzda kaydırılmış tarih "Yön. Md. 18 gereği" diye sunulmaz.
   - İade tarihi dönem sonunu aşarsa ödünç anında **uyarı** verilir. Süre kısaltılmaz.
6. **Uzatma, ceza ve harç yoktur.** Gecikme engeli (`block_loan_if_overdue`) bir
   politika kuralıdır; istisnası yalnız yönetici kipinde ve gerekçeyle tanınır.
7. **Tek açık ödünç:** bir nüsha aynı anda yalnız bir açık ödünçte ya da teslimde
   olabilir.
8. **Ayrılış.**
   - Yön. Md. 16/3'ün amacına uygun olarak yerel kayıtta da üyelik sonlandırılır.
   - Açık ödünç ve teslim ilişik listesine düşer. Sonlanmış üye iade yapabilir.
   - "Bakanlık sistemi kullanımda" ayarı açıksa hatırlatma çıkar.
9. **Kayıp ve hasar** (Yön. Md. 19): bedel seçenekleri yalnız ortaöğretimde sunulur.
   Program tahsilat yapmaz. OKY 164/1-g bir disiplin konusudur; program disiplin
   sürecini başlatmaz.
10. **Sayım sırasında iki ayrı seçenek** (KM-5, SU-7, EK-11, AT-2). Sayım
    başlatılırken seçilir, tutanakta **ayrı satırlarda** görünür:
    - **TMY 32/3 durdurması (isteğe bağlı):** kurul talebi ile harcama yetkilisinin adı
      ve tarihi zorunludur. Kapsadığı işlemler: edinim ve yeni nüsha, kayıttan düşme,
      devir, kayıp dosyası çözümü (kitabın bulunması hariç — F9 ekleri K1). Bunlar TMY
      anlamında giriş ve çıkıştır. Programa aktarım da durur ama TMY'ye dayandırılmaz (K4).
    - **"Sayım için hizmet arası" (okul kararı):** yeni ödüncü ve yeni teslimi durdurur
      (teslim — F9 ekleri madde 27, 25.09.2026 kullanıcı kararı). TMY'ye dayandırılmaz,
      çünkü ödünç ve iade TMY'de giriş-çıkış değildir (13/1, 23/4). 32/3 durdurmayı
      ayrıca "hizmetin aksamaması kaydıyla" tanır. Dayanak olarak en fazla 32/3'ün
      ikinci cümlesi (kurulun önlem alma sorumluluğu) anılabilir.
    - **İade ve teslimden geri alma hiçbir zaman kilitlenmez** (Yön. Md. 23/1-c). Sayım
      sırasında iade edilen ya da geri alınan nüsha o turda "bulundu" sayılır.
    - Seçilen kilitler onaya ya da iptale kadar sürer. Onayda MISSING kalemler yeniden
      doğrulanır (D17).
11. **Toplu teslim (U11).**
    - Sınıf kitaplığına (şube) ya da öğretmene teslim **ödünç değildir**. Yön. Md. 18 sayı
      sınırı uygulanmaz.
    - Teslim listesi (E15) basılır. Geri alma toplu okutmayla yapılır.
    - Sayımdaki yeri (AT-1). Sayım kurulu teslimdeki nüshanın yerinde mi sayılacağını,
      kayda göre mi alınacağını seçer:
      - **Şube (sınıf kitaplığı) teslimi:** 32/5'in birinci cümlesine kıyasen ortak
        kullanım alanı gibi yerinde sayılır ya da sayımdan önce toplanır; toplanamayan
        yerinde aranır. Kayda göre ALINMAZ (F9 ekleri K3). Teslim listesi (E15)
        Dayanıklı Taşınırlar Listesi işlevini görür (23/6'ya kıyasen).
      - **Öğretmene teslim:** TKYS'de Taşınır Teslim Belgesi düzenlendiyse 32/5'in
        ikinci cümlesi uygulanır ("Kişilere Verilen Miktar"). Düzenlenmediyse 32/5'e
        kıyasen işlem yapılır (23/4).
    - Ağ kataloğu "Sınıf kitaplığında" gösterir.
12. **Kartsız ödünç (U12):** yalnız yönetici kipinde yapılır. Gerekçe zorunludur,
    kayıt işaretlidir.
13. **Pusula ve listeler.**
    - İade hatırlatma pusulası **tek kişiliktir**. Kesme çizgili sayfada her parça bir
      öğrenciye aittir ve katlanınca içerik görünmez.
    - Pusulayı kütüphane yöneticisi ya da sınıf rehber öğretmeni dağıtır. Sınıfta
      okunmaz, öğrenci görevliye dağıttırılmaz.
    - Toplu gecikme listesi yalnız yönetici kipinde açılır. Basılırsa "Kişisel veri
      içerir — asılmaz, çoğaltılmaz" dipnotu taşır (KM-10).
14. **Ödünç ≠ okuduğu kitap.** Öğrenci bazlı sayı öğretmene ya da e-Okul'a aktarılmaz.

---

## 10. Evrak kataloğu

Bütün PDF'ler KS'nin evrak şablon sistemi ve `shared/pdf.py` tek kapısı üzerinden
üretilir. KS'nin ölçülmüş tuzak listesine uyulur:
- `text-transform: uppercase` kullanılmaz;
- `{# #}` yorumu çok satırlı yazılmaz;
- sayfa bütçesi gerçek uzunlukta verilerle test edilir.

| # | Belge | Dayanak | Faz |
|---|---|---|---|
| E1 | Sırt etiketi · barkod etiketi · kalibrasyon sayfası | Yön. Md. 11 | F4 |
| E2 | Üye kartı (tekli + şube tabakası). Madde atfı basılırsa §3'teki konum kalıbı kullanılır | Yön. Md. 20 | F6 |
| E3 | Katalog afişi (dayanak yazılmaz) · **BTR bilgi notu** · PYS talep metni · yer imi dosyaları | BSG Yönergesi 5/11, 11/16, 11/22 (not ve talep için) | F5 |
| E4 | Tek kişilik iade pusulası · toplu gecikmiş listesi (dipnotlu) | Yön. Md. 18, 8/1-f | F6 |
| E5 | "Kütüphaneden ilişiği yoktur" belgesi (konum kalıbıyla) · ilişik listesi | Yön. Md. 16/3, 18 | F7 |
| E6 | Kayıp/hasar tutanağı | Yön. Md. 19 | F7 |
| E7 | Ayıklama: TMY yol eşlemesiyle belgeler (aşağıda) | Yön. Md. 12/1 · TMY 24/2, 27, 28, 31 | F8 |
| E8 | El yazması ve nadir eserler listesi (komisyon kararına bağlı) | Yön. Md. 12/2 | F8 |
| E9 | Yıl sonu kütüphane raporu, "Okul Müdürlüğüne", tarih/sayı, imza · bölümler: tespitler (+ onarım, hasar, kayıp sayıları), yıl içinde kazandırılanlar (yönteme göre), ayıklanan ve devredilen, koleksiyon özeti, kişisiz ödünç istatistiği · kişisel veri yok (test) | Yön. Md. 12/1, Kılavuz 2.4 | F8 |
| E10 | Sayım tutanağı + XLSX. **Ödünç alanın kimliği basılmaz**, çünkü fazla/noksan sayfaları VİF'e bağlanıp muhasebe birimine gider (TMY 10/1-g, 32/8) · TMY 32/3 durdurma kararı ve "hizmet arası" okul kararı **ayrı satırlarda** · noksan düşüm teklifi (**32/7**) · ödünçteki nüsha "32/5'e kıyasen; 23/4" · Taşınır Sayım ve Döküm Cetveli (32/9) ÜRETİLMEZ (TKYS'nindir); tutanağın ekinde TMY 34/1 büyüklükleri ve "Bu döküm Taşınır Sayım ve Döküm Cetveli değildir" ibaresi (A8 kararı, 25.09.2026 — §14.1 F8 ekleri 13) | TMY 32, 34/1 | F9 |
| E11 | Taşınır Kütüphane Defteri dökümü: **ciltsiz süreli yayın girmez** (TMY 10/1-a-4, 15/4; F10 testi) · Yönetim Hesabı Cetveli hazırlığı. Not: "Sayım kurulunca onaylanan Taşınır Sayım ve Döküm Cetveline dayanır; resmî cetveller TKYS'dedir" | TMY 9/1-ç, 10/1, 15/4, 34/2-c, 34/3-a | F10 |
| E12 | "Ayın Kitapları" afişi: eser bazlı, eşikli, sayısız | Yön. Md. 15/1-ğ; Kılavuz 6.2 | F10 |
| E13 | Kütüphane aydınlatma metni (§3 asgari içerik) | KVKK md. 10 | F6 (duyuru F1'den önce, S7) |
| E14 | Kurtarma anahtarı çıktısı (yazdır / PDF / elle; doğrulamalı) | — | F1 |
| E15 | **Teslim listesi** (şube ya da öğretmen) + geri alma dökümü. Şube tesliminde Dayanıklı Taşınırlar Listesi işlevini görür | U11; TMY 32/5 ve 23/6'ya kıyasen, 23/4 (§9-11) | F7 |
| E16 | Bağış ön kayıt listesi (komisyona sunulur) · karardan sonra **Bağış değerlendirme sonucu** (kabul/ret, gerekçeler, karar tarih/sayısı; VİF'e dayanak ve bağışçıya bilgi — "bağış kabul tutanağı" TMY'de yoktur; F8 ekleri 13) | Yön. Md. 10/3 · TMY 16/1, 13/2-c | F8 |
| E17 | Alfabetik katalog dökümü (yazar / eser / konu) | Yön. Md. 8/1-a, 11/1 | F10 |
| E18 | Görev devri notu: devir ve doğrulama anları, teslim edilenler (boş kutu; masa hesabının parolası değişir), notun düzenlendiği günün açık işlerinin kişisiz sayıları, eski parolanın sınırı, eski yedekler ve eski kâğıdın akıbeti (TB17, TB23), üç imza; adlar yalnız basım anında (§4.4 F11 eki; F11 düzeltme turu D-5, D-6, D-18, D-19) | KVKK 12/4 (öznesi veri sorumlusu) · BSG Yönergesi 6/4 (görev değişikliğinde kıyasen) | F11 |
| E19 | **Masa kartı**: görevli öğrenci için tek sayfa kullanım ve gizlilik uyarısı | KVKK 12/1 | F6 |
| E20 | Okuma ödülü **iç çıktısı**: yalnız yönetici kipinde, "iç kullanım" ibareli, ağa, panoya ve E9'a girmez (profil yasağı testine bağlı) | Kılavuz 7 (öneri) | F10 |

**E7 — ayıklama gerekçesinden TMY yoluna** (KM-15):

| Gerekçe (Yön. Md. 12/1) | TMY yolu | Belgeler |
|---|---|---|
| Yıpranma (WORN, 12/1-a) | 27/1 ya da ekonomik ömrü bittiyse 28 | KDTOT (TMY 10/1-e: komisyon imzası + harcama yetkilisi onayı) + VİF · 27/3: harcama yetkilisinin kusur değerlendirmesi (olağan yıpranmada 5/8) |
| Bilimsel değer kaybı (OBSOLETE, 12/1-b) · 10. madde ölçütlerine aykırılık (CRITERIA_MISMATCH, 12/1-ç; **10/1-b hariç**, 10/1'in diğer bentleri ve 10/4) | 28 | Seçim ve Ayıklama Komisyonu bildirimi → 28/1 komisyonu değerlendirmesi → 28/3 tutanak → 28/4 onay → imha kararıysa **28/5 imha tutanağı** → 28/7 VİF eki. *Çıkarım:* 10/4'e aykırı kitap okul kütüphanelerinde ve sınıf kitaplıklarında bulundurulamaz; program bu gerekçeyi devir yoluna bağlamaz (10/4 başka idareyi bağlamaz — F8 ekleri, düzeltme turu 28) |
| Düzeye uygunsuzluk (LEVEL_MISMATCH: 12/1-c ve **10/1-b** yaş/gelişim uyumsuzluğu) | **Devir zorunlu**: 12/1, 10/1-b'ye uygun olmayan kaynağın devrini ister; 12/1-c'yi de devre bağlamak programın kararıdır. 24/2 (MEB okulları arası) ya da 31 (başka idare) | Devir listesi (PDF + XLSX) |

F8 kapısı bu eşlemeyi test eder: **10/1-b gerekçeli bir kalem 28 yoluna gidemez**.
Madde metinleri tam TMY'den doğrulanır (AT-5).

*Sapma notu (F8 ekleri 4, düzeltme turu 27):* yıpranma satırındaki "komisyon imzası"
27/1 yolunda **isteğe bağlıdır**: 10/1-e, durumu belgeleyen tutanak, rapor ve benzeri
belge varsa tutanağın komisyon kurulmadan harcama yetkilisince onaylanmasını öngörür.
Ayıklama tutanağının bu belge sayılması bir yorumdur; belgeler ve ekran bunu harcama
yetkilisinin takdiri olarak yazar ("onaylanabilir"). Kayıp ve hasar dosyasının kayıttan
düşme önerisi bu tabloya girmez: sayımda 27/1 yolundan, kayıp/hasar tutanağıyla düşülür
(F8 ekleri 34 — kullanıcı kararı 25.09.2026). 28 yolunda komisyon zorunludur (28/1: en az üç kişi, biri işin uzmanı);
imha kararı kalem düzeyindedir (28/5), ekonomik değeri olan hurdada 28/8.

---

## 11. Bağımlılık kesim listesi

| # | Bağ | Karar | Karşılık |
|---|---|---|---|
| B1 | `permissions.py`, roller | KALDIR | Belirteç + iki kip (§4.4) |
| B2 | FE `useAuth`/`hasAnyRole` (11 sayfa), `RequireModule`, `module_flags` | KALDIR | `useKip()` + görevli gezinmesi |
| B3 | `core.*` string-FK + `get_model` | YERELLEŞTİR | `okul.*` doğrudan import |
| B4 | `denetim.log_audit` / `log_access` | KALDIR/UYARLA | `Loan.override_reason` (şifreli). Kip ve şifreleme hassas okumayı sınırlar |
| B5 | `bildirim` sinyalleri, SMS | KALDIR | Pano kartları + pusula |
| B6 | Celery beat | SADELEŞTİR | Gün değişimi kapısı (T9) + onaylı tetik |
| B7 | `student_status_changed` | UYARLA | İçe aktarım mutabakatı |
| B8 | Antet | UYARLA | KS `get_letterhead_identity` |
| B9 | `nobet` + `sosyal_etkinlikler` (kütüphane nöbeti) | ALMA | Görevli kipi |
| B10 | drf-spectacular | ALMA | T13 |
| B11 | Modül bayrağı | ALMA | Müstakil program |
| B12 | `StudentPhoto` | ALMA (A4) | — |
| B13 | `select_for_update` | SADELEŞTİR | Tek yazar + `IMMEDIATE` |
| B14 | OYS satır içi PDF'ler | UYARLA | KS evrak sistemi |

---

## 12. Çıkarım haritası

### AYNEN (yalnız kimlik sabitleri değişir)

- **KS desktop:** `session_guard`, `integrity`, `paths`, `logging_setup` (+ `cokme.log`),
  `backup_crypto`, `version`, `dialogs`, `django_bootstrap`, `errors` ve testleri.
- **KS packaging:** `dll_kapanisi`, linux hattı + `apt_dene`, `depo_sizintisi`,
  `veri_sizintisi` (+ `.kdbak`), fontconfig çift düzeltme, `build.ps1` · `scripts/gates.sh`
  · `.github/workflows/kapilar.yml` · `docker/`.
- **KS shared:** `pdf.py`, `exceptions.py`, `text.py`, `letterhead.py`, `models.py`.
- **KS okul:** `school_year`, `terms` (`SchoolTerm`), `sections`, `normalize.py`,
  `encrypted_backup`.
- **KS FE:** `ui/`, `lib/`, `hooks/`, `modules/guvenlik/SifreliYedekleme` · koruma
  testi `format.test.ts`.

### UYARLA (her satırda değişikliğin gerekçesi)

- **KS desktop:**
  - `main.py`: tepsi, katalog, gün değişimi, bayraklı açılışlar (§4.2)
  - `server.py`: yönetim örneğinde host sabiti
  - `katalog_server.py` + `katalog_kontrol.py`: yeni (§5)
  - `lock.py`: sinyal yardımcısı, Global mutex
  - `window.py`: gizli açılış, `closing` işleyicisi (§4.5)
  - `backup.py`: yalnız şifreli kip, `pre-anonim` rotasyonu, anonimleştirme tetiğinde
    eski `pre-migrate` silme (§6.3-6.4)
  - `restore.py`: tepsi iletisi, 2 kodu, düz dal sökümü (§6.3-6)
- **KS packaging:**
  - `.iss`: yönetici; güvenlik duvarı, otomatik başlatma ve kapatma olayı; güncelleme
    kipi
  - spec: segno, pystray, six
  - `giris.py`: `DESKTOP_RUNTIME_MODULES`
  - `paketleme.yml`: R2 yüklemesi (elle indirme alanı; program manifest okumaz — T11 v4)
- **KS backend:**
  - `settings.py`: `ALLOWED_HOSTS` koşullu, `synchronous=FULL`, `secure_delete`,
    `KipMiddleware`, "ağ servisi sunmaz" docstring'inin ters çevrilmesi
  - `urls.py`
  - `crypto.py`: fail-closed yazma, kör indeks, `plaintext_writes` sökümü
  - `app_password`: `disable` sökümü, güvenlik dosyası kayıp kilidi, enable kapısı,
    görev devri
  - `lock_middleware`
  - `restart_gate`: ileti metni ("tepsiden Çık")
  - `backup_restore` ve `live_restore`: düz dal sökümü, katalog bakım kapısı
  - `okul/models.py`: okul no şifreli + kör indeks alanı; teklik kısıtı kör indekse,
    `ordering` Python'a taşınır; Holiday `SCHOOL_BREAK`; SchoolConfig ve Personnel
    alanları; `gender`, unvan ve branş düşer (V2-04)
  - `okul/selectors.py`: `find_student_by_number` ve okul no araması kör indeksle; okul
    no'ya göre sıralama Python'da
  - `okul/serializers.py`, `okul/views.py`: parola kurulmadan kişi yazan uçlarda 409
  - `persons.py`: unutma kancası
  - `imports.py`, `excel_ogrenci.py`, `eokul.py`: gender, mutabakat, personel
    birleştirme
  - `setup.py`: sihirbaz sırası, demirbaş
  - `updates.py`: GitHub Release (izin listesi `github.com`, `api.github.com`), dürüst ulaşılamama iletisi (T11 v4)
- **KS FE:**
  - `KurulumKapisi`, `GuvenlikKapisi`, `modules/kurulum`: parola ilk adım
  - `modules/guvenlik`: "Parolayı kaldır" ve `OgrenciFotograflari` çıkar, görev devri
    girer
  - `modules/okul`, `kisiler`, `ayarlar`
  - `modules/guncelleme` + `AppShell`: açılışta denetim yok
  - `modules/panel`: pano kartları
  - `modules/hakkinda`: konum notu
  - `modules/kilavuz`: kabuk KS, **içerik yeniden yazılır**
  - `App.test.tsx`: M3 token bütünlüğü kısmı korunur, KS gezinmesini sabitleyen kısım
    kütüphane gezinmesine göre yeniden yazılır
- **DD:** `working_days.py`, `calendar.py`: `SCHOOL_BREAK`, `next_open_day`.
- **OYS backend:**
  - `models.py` (§6.2)
  - `services.py` → alt modüller
  - `circulation.py`: kilit, gerekçe, teslim
  - `selectors.py`: TR katlama, `copy_count` annotate, `pending_clearances`, görevli
    serializer'ları
  - `serializers.py`, `views.py`, `urls.py`
  - `import_schema.py`: TR katlama, 50 nüsha sınırı, ciltli yayın, sınıflama ifadesi
  - `import_service.py` (§8.1)
  - `excel_template.py`: sütun sözlüğü
  - `label_service.py`: Code128, türler, sıra
  - `member_card.py`
  - `reports.py`: KS şablonlarına taşınır
  - `weeding.py`: D7, D15, TMY yolu, `approved_by_name`
  - `stocktake.py`: D1, D4, D16, D17, durdurma kararı, iptal, LOST uzlaştırma
  - `excel_exports.py`: SchoolYear kaynağı, D1
- **OYS FE:**
  - 13 sayfa: rol dalları düşer; sayfalama ve arama gecikmesi eklenir; `DataTable`
  - **dolaşım masası baştan** kurulur (§7.3)
  - `api.ts`

### ALMA

- **OYS:** `permissions.py`, `signals.py`, `tasks.py` (işlevleri gün değişimi kapısına
  taşınır), `admin.py`, `events.md`, migrations, `KutuphaneNobetPage` + nöbet ve kulüp
  bağımlılıkları, `@sentry/react`, JWT altyapısı.
- **KS:** `apps/dersler`, `apps/sinav`, `data/ders-cizelgeleri`, `StudentPhoto` +
  `OgrenciFotograflari`, `modules/bakim` (sınava özgü), zil/vardiya/zümre, `gender`,
  düz yedek dalı, `disable`.
- **DD:** disiplin app'i, imha aracı, veli alanları, `excel_veli.py`, `website/`,
  `pages.yml`, `year_rollover.py` (§8.3).

**F0 iş kalemi.** KS'den gelen "LAN/internet servisi sunmaz" ve "hiçbir port açılmaz"
ifadeleri ters çevrilir: `settings.py:3-7`, `server.py:8`, `docs/kurulum.md:83-84`,
`docker-compose.yml:4-5` (EK-4).

---

## 13. Devralınan kusurlar (taşırken düzeltilecek)

| # | Kusur | Düzeltme | Faz |
|---|---|---|---|
| D1 | TMY atıfları eski: 32/6 → **32/7**, 32/4 → 32/5, 10/1-m → **34/2-c + 34/3-a** | Tam metinden doğrulanır | F9, F10 — F9 kısmı (32/7, 32/5) kapandı (§14.1 F9 ekleri 3); F10 kısmı (TMY 34/2-c + 34/3-a, E11) kapandı (§14.1 F10 ekleri 11) |
| D2 | Türkçe arama ve eşleştirme bozuk | T7 | F2 |
| D3 | `IN_REPAIR` durumuna yol yok. `DAMAGED` açılamıyor | Akışlar yazılır | F7 — kapandı (§14.1 F7 ekleri 3) |
| D4 | Sayım kilidi `report_lost` ve `resolve_case`'i kapsamıyor | Kilit seçildiyse bunlar da kapsanır | F9 — kapandı (§14.1 F9 ekleri 4) |
| D5 | İçe aktarım: `shelf_location` kayboluyor, idempotency yok, önizleme uygulamayla eşleşmiyor | §8.1 | F3 |
| D6 | Yıl UTC'den alınıyor | `localdate()` | F2 |
| D7 | Karar türü denetlenmiyor | Tür denetimi | F2, F8 — kapandı (§14.1 F8 ekleri 10; düzeltme turu 24) |
| D8 | Kartta okul adı boş, kartlar tekli basılıyor | §7.2 | F6 — kapandı (§14.1 F6 ekleri 12) |
| D9 | Sayfalama yok, 26. ödünç iade edilemiyor | Sayfalama + barkodla iade | F2, F6 — kapandı (§14.1 F6 ekleri 12) |
| D10 | "Basıldı" işareti PDF üretilince konuyor | Onaylı işaret | F4 |
| D11 | `.upper()` Türkçe değil, soyad sezgisi yanlış | `tr_upper` + yazar biçimi kuralı | F2 |
| D12 | İstisna gerekçesi boş kalabiliyor, sonlandırma nedeni doğrulanmıyor | Zorunlu alan + serializer | F6 — kapandı (§14.1 F6 ekleri 12) |
| D13 | Anonimleştirme eksik (üyelik satırı, not metinleri) | §6.4 | F11 — kapandı (§14.1 F11 ekleri S-1, S-2: sona ermiş üyelik satırı silinir; istisna gerekçesi ve açıklaması, kartsız ödünç gerekçesi, sorumlu notu temizlenir) |
| D14 | Nadir eser denetimi ve komisyon bağı yok | §6.2 | F8 — kapandı (§14.1 F8 ekleri 5, 7; düzeltme turu 22, 23, 26) |
| D15 | Ayıklamada kalem silme ve teklif geri çekme yok | §6.2 | F8 — kapandı (§14.1 F8 ekleri 2; düzeltme turu 25) |
| D16 | Sayım fazlası eski barkodu raf alanına yazıyor | `surplus_barcode` | F9 — kapandı (§14.1 F9 ekleri 7) |
| D17 | Sayımda COMPLETED ile APPROVED arasında kilit boşluğu var (EK-12) | Kilit onaya kadar + onayda yeniden doğrulama | F9 — kapandı (§14.1 F9 ekleri 5, 9; düzeltme turu 30: onayda sayım fazlası da yeniden doğrulanır) |
| D18 | TMY 32/3 zorunlu bir kilit gibi okunmuş, iade de kilitleniyor | §9-10 | F9 — kapandı (§14.1 F9 ekleri 4) |
| D19 | Ödünç süresi 1-15 arası ayarlanabilir; Yön. Md. 18 süreyi sabit koyuyor | 15 gün sabit | F6 — kapandı (§14.1 F6 ekleri 12) |
| D20 | Etiket kuyruğu barkod sırasında | Seçilebilir sıra | F4 |
| D21 | Kart no sıralı, tahmin edilebilir | Rastgele + sağlama | F6 — kapandı (§14.1 F6 ekleri 12) |

---

## 14. Faz planı

### 14.1 Geliştirme fazları ve kapıları

**Kurallar.**
- Faz, **kod kapısı** geçilmeden kapanmaz. Sapmalar "F<n> eki (tarih)" satırıyla
  işlenir.
- **Okulun denetiminde olmayan saha kanıtları fazı kilitlemez.** Tahta erişimi S2'ye,
  gerçek okuyucu S4'e bağlıdır. Bunlar "F<n> eki" ile F12 saha kabulüne ertelenir
  (UY-14, EK-9).
- Her fazda iki ek iş kalemi vardır: **FE testleri** (kapsam eşiği 82/78/55) ve
  **kılavuz bölümü**.
- `bash scripts/gates.sh` her faz sonunda yeşil olmalıdır.
- **Yayın işleri** (etiket, push, R2 yüklemesi, site commit'i) dışa açıktır, **kullanıcı
  onaylı adımlardır**.

| Faz | İş | Kod kapısı |
|---|---|---|
| **F0 İskelet** | `git init` + CLAUDE.md + AGENTS.md + `docs/mevzuat/` (tam metinler) · KS'den türetme + KD sabitleri + "ağ servisi sunmaz" ifadelerinin ters çevrilmesi · segno dört halka (requirements → eşleme → spec → RUNTIME) + `barcode128.py` · pystray/six masaüstü zinciri · Inno yönetici · `synchronous=FULL` + **temiz kapanış işareti** (pano kartı F6'da) · kapilar.yml · **iki sunucu iskeleti** (katalog yalnız 127.0.0.1'de dinler) · **spike'lar**: Windows pystray iş parçacığı, Linux Qt ana iş parçacığı, `SO_EXCLUSIVEADDRUSE` + waitress `sockets=`, Inno `InitializeSetup`/`InitializeUninstall` kapatma olayı | exe açılır, tepsiye iner, Çık ile kapanır · çıkış kodları · `--pdf-duman`, `--bagimlilik-duman` · §5.10-1/2/3 · temiz kapanış işareti yazılır, zorla sonlandırmada eksik kalır · kimlik kalıntı taraması sıfır · gates yeşil |
| **F1 Çekirdek + güvenlik** | Sihirbaz: 1) parola + kurtarma anahtarı 2) okul, kademe, kısa ad, demirbaş onayı 3) ders yılı, dönem, kapalı günler → panoda "başlangıç yol haritası" kartı · parolasız dal sökümü · fail-closed yazma · kör indeks · güvenlik dosyası kayıp kilidi · Student/Personnel · e-Okul aktarımı + öğrenci/personel mutabakatı · Holiday `SCHOOL_BREAK` · `KipDurumu` + KipMiddleware + boşta/mutlak süre · Excel şablon sözlüğü | Parola yokken kişi yazan uç 409 · kilitliyken `Student.save()` hata verir · guvenlik.json silinince fail-closed · tek şubelik dosya diğerlerini LEFT yapmaz · §5.10-8 iskelet, §5.10-14 · kör indeks eşleşmesi · şifreli kipte ad selector'ları |
| **F2 Katalog** | Work/Copy/Acquisition/Section/Commission/Policy/sayaçlar · TR anahtarları ve üç eksenli alfabetik sıralama · ISBN · barkod · tanımlayıcı tablosu · bağış ön kaydı · D2, D6, D7, D11 · FE Katalog (DataTable, sayfalama, gecikmeli arama), Eser detay, Edinimler | TR arama ("şiir"/"ŞİİR", "ılık"/"ILIK", "İnce"/"ince") · üç eksenli TR sıralama · ISBN-10/13 · nüsha kuralları · barkod yeniden kullanılmaz |
| **F3 İçe aktarma** | Excel (şablon, eşleme, önizleme = uygulama, kovalar, idempotency, ders kitabı → danışma, bölüm eşleştirme) · **hızlı kayıt akışı (ISBN okut → künye doldur → barkod bas) — Excel ile EŞİT öncelikte** (S8) · **ISBN ile künye getirme (U13, §8.5): iki kaynak, varsayılan kapalı ayar, ön izleme + onay, kaynak/tarih etiketi, yerel önbellek, çevrimdışı dosya yolu (ISBN listesi dışa aktar → doldur → geri aktar)** · AI JSON köprüsü · D5 | Önizleme ile uygulama aynı · ikinci uygulama engellenir · **10.000 satırlık** sentetik dosya ölçülür · **katalog listesi, arama ve sayfalama 10.000 nüshada akıcı** · **açılışta ve toplu içe aktarımda dış istek YOK** (koruma testi) · **dışarı yalnız ISBN gider** (istek başlıklarını, sorgu dizesini ve gövdeyi dolaşan test) · **NFC koruma testi** · kaynak ayarı kapalıyken hiç istek çıkmaz · §5.10-19, §5.10-20 |
| **F4 Etiketler** | Sırt, barkod ve kalibrasyon · Code128-C (X = 0,254 mm) · QR isteğe bağlı · basım sırası · doğrulama okutması · **yöntem B (önce etiket + hızlı kayıt) — okulun ASIL yolu olduğu için F4 KRİTİK YOLDADIR** (S8): okulda hazır liste yok, dönüşüm etiketsiz başlayamaz · D10, D20 | Code128 test vektörleri · PDF'te modül genişliği toleransı · basım durumu geri alınabilir · boş barkod aralığı ayırma ve basma uçtan uca · *gerçek okuyucu: F4 eki → F12* |
| **F5 Ağ kataloğu + tepsi** | Katalog WSGI (görünümler + yaşam döngüsü, authorizer, şablonlar, tahta kipi, A-Z dizinler, vitrin) · soket + IP başına bağlantı sınırı · hız sınırı · CSP · IP adayları · Ağ Doktoru (beş madde denetimi, yer imi dosyaları, BTR notu, PYS metni) · güvenlik duvarı (Inno görevi + UAC + HKLM port) · tepsi kip matrisi · otomatik başlatma · **`kd-gunluk` + gün değişimi kapısı iskeleti** (son çalışma damgası, saatlik denetim, günlük yedek, IP denetimi; sonraki fazlar kendi işlerini buraya ekler) · uyku · ikinci açılış · görevli kipinde Çık (`app/quit/`) · geri yükleme bakım kapısı | §5.10-4…11, 13, 16, 17, 18 · **ikinci bilgisayardan** arama · 50 istemcili yük provası · yönetim arayüzü yük altında akıcı · geri yüklemede katalog durur ve yeniden açılışta kalkar · *tahta ve saha testleri (§5.10-15): F5 eki → F12* |
| **F6 Üyelik + dolaşım** | Membership (istek listesi) · kart şeması + kartı yenile · **dolaşım masası** (§7.3) · görevli ekranı · kartsız ödünç (yönetici) · iade tarihi (kapalı gün) · gecikme kartı + pusula · E2, E4, E13, E19 · D8, D9, D12, D19, D21 | §9-1…8, 12, 13 testleri · görevli kipinde yalnız izinliler (§5.10-8 dolu) · hızlı okutmada okuma kaybı yok · §5.10-4/5 yeniden koşar |
| **F7 Teslim, kayıp, ilişik, yıl akışları** | Toplu teslim (U11) + E15 · kayıp/hasar/onarım (D3) · ilişik + E5, E6 · yıl sonu ve yıl başı akışları | Yön. Md. 19 kademe kapısı · teslimde sayı sınırı yok, ödünçte var · yıl sonu akışı sentetik veriyle uçtan uca · §5.10-4/5 yeniden koşar |
| **F8 Komisyon + ayıklama** | Komisyon · ayıklama (D7, D15, TMY yolu) · devir · nadir eser (D14) · bağış kararı → toplu katalog · E7, E8, E9, E16 · A8 kararı | Nadir eser ayıklanamaz · devir yalnız düzeye uygunsuzlukla · TMY yol eşlemesi testi · E9'da kişisel veri yok |
| **F9 Sayım** | Anlık görüntü · iki ayrı seçenek: TMY 32/3 durdurması ve "hizmet arası" · iade her zaman açık · kuyruk · iptal · LOST uzlaştırma · **kayıp ve hasar dosyasının kayıttan düşme önerisinin düşülmesi** (TMY 27/1 + 10/1-e, kayıp/hasar tutanağıyla, komisyonsuz — F8 ekleri 34) · teslimdeki nüsha için kurul seçimi · D1, D4, D16, D17, D18 · E10 + **ekinde TMY 34/1 büyüklükleri** (A8; cetvel TKYS'de — F8 ekleri 13) | 32/3 durdurması açıkken edinim, kayıttan düşme, devir ve dosya çözümü kapalı, ödünç açık · hizmet arası açıkken yeni ödünç ve yeni teslim kapalı (F9 ekleri 27) · iki seçenek tutanakta ayrı satırda · iade hiçbir durumda kapanmaz · onayda durumu değişen kalem düşülmez · tutanakta ödünç alan kimliği yok · 32/7 |
| **F10 Raporlar + dışa aktarım** | İstatistik (kişisiz, eşikli kırılımlar) · 10.000 eşiği (Yön. Md. 7) · çok okunanlar (k farklı üye; gün değişimi kapısına eklenir) + E12 · E11 (ciltsiz süreli yayın hariç), E17, E20 · dışa aktarım şeması + gidiş-dönüş · kişi dökümü · "Bakanlık sistemi kullanımda" hatırlatma ayarı · **sayıma "yıl sonu sayımı" işareti** (F9 ekleri K6 KARAR, 25.09.2026 — F10 sözleşmesine devredildi: işaretsiz sayımda E10 eki basılmaz ya da başlığı "Ara sayım — sayılar cetvele aktarılmaz" olur; bir alan + göç) | Gidiş-dönüş aynı kataloğu verir · §5.10-12 · profil yasağı testleri (§3) · ciltsiz süreli yayın E11'e girmez · işaretsiz sayımın eki cetvele aktarılacak sayı basmaz |
| **F11 Bakım** | Dış yedek hatırlatması · saklama/anonimleştirme (gün değişimi kapısına eklenir; azami gecikme, `pre-anonim` rotasyonu, tetikte eski `pre-migrate` silme, BelgeIzi, kapanmış teslim) · görev devri (E18) · güncelleme (GitHub Release, düğmeyle — T11 v4) | Eski exe yeni DB'yi açmaz · anonimleştirme sonrası yeniden basımda ibare var · açık yükümlülük varken kişi silinmez · temiz makinede geri yükleme provası |
| **F12 Paketleme + saha kabulü** | Inno (yeni GUID, WebView2, iki mutex, kapatma olayı, güncelleme kipinde kural korunur) · `.deb` (ufw/firewalld) · `veri_sizintisi` ×2 · belgeler (kurulum, ağ kurulumu, yeni bilgisayara taşıma, kılavuz, masa kartı) · okulapp.org alanı (§17) · **ertelenen saha kapıları** · *27.09.2026 kullanıcı kararları: okulapp.org ayrı adım (depoda yalnız `docs/site-icerigi.md`), saha kabulünü kullanıcı yürütür (`docs/saha-kabulu.md` + deneme verisi üreticisi), ilk sürüm beta; ek olarak `THIRD_PARTY_LICENSES` (TB28) — F12 ekleri* | Temiz Windows 11'de uçtan uca: kurulum → sihirbaz → e-Okul → Excel katalog → etiket → dolaşım → ağdan arama → yedek/geri yükleme · Pardus'ta aynı zincir · tahtadan arama (S2'ye bağlı) · gerçek okuyucu · *kod tarafının kapısı (F12 ekleri BT-5): lisans dizini eksiksiz ve kapı testli · Inno `LicenseFile` ve `.deb` `copyright` · `veri_sizintisi` iki pakette · protokol her ertelenmiş kanıtı kapsar (eşleme testi) · deneme verisi içe aktarıcılarla uyumlu, depoya veri girmez · beta sürüm yolu sınanmış · bağımlılık zinciri değişmedi* |

**Sıralama gerekçesi.** Ağ kataloğu (F5) dolaşımdan önce gelir. Katalog girildiği anda
ağdan taranabilir ve en büyük belirsizlik erken sahaya çıkar. Dolaşım gelene kadar
nüshalar "Rafta" görünür.

**F1 ekleri (22.09.2026).** F1'de tasarımdan bilinçli sapmalar ve tasarımda yazmayan
kararlar. İlgili bölümlerde bu listeye gönderme vardır.

1. **§4.3, §4.4 — kayıp kilidi ve kip geçişi.** Güvenlik dosyası yalnız silinince değil,
   var olup kullanılamadığında da (boş, bozuk JSON, bölümleri eksik) "güvenlik dosyası
   kayıp" kilidine düşer; bu hâl parmak izinden bağımsızdır. Kilit açık değilken kip
   geçişi isteği 409 `kip_gecisi_gecersiz` alır. Kayıp ekranına üçüncü çıkış yolu
   eklendi: **"Güvenlik dosyasını sıfırla ve kuruluma dön"**. Yalnız dört koşul
   birlikteyken açıktır: dosya var ama kullanılamıyor, DB'de parmak izi boş, şifreli
   alan taşıyan bütün tablolar boş, yedek klasöründe (parola kurulurken alınan geçiş
   yedeği dışında) yedek yok. Bozuk dosya silinmez, `guvenlik-arsiv-*` olarak kenara
   alınır. Koşul dışında uç 409 döner.
2. **§6.1 — personel görev sütunu.** e-Okul personel listesindeki "Görevi/Unvan" sütunu
   yalnız `member_kind`'i (öğretmen / diğer personel) belirlemek için geçici okunur;
   hiçbir yerde saklanmaz (kayıt, `ImportRun.report`, günlük). Tanınmayan görev
   öğretmen sayılır ve önizlemede satır no ile "üye türünü denetleyin" uyarısı çıkar.
   Branş sütunu hiç okunmaz. Saklanan veri §6.1'deki gibidir.
3. **§6.1 Holiday — `OTHER` türü "İdari izin / diğer".** Her zaman kapalıdır ve iade
   tarihini kaydırır. Dayanağı TBK 93 değildir (idari izin kanunen tatil sayılmaz),
   programın kuralıdır: `docs/mevzuat/BENIOKU.md` §4'e işlendi, kılavuzda ayrı madde.
4. **§8.3 — öğrenci mutabakatının ayrıntıları.** Ayrılış yalnız kanıtla yapılır:
   okul numarası dosyada geçen öğrenci satırı atlansa da (ad boş, sınıf çözülemedi)
   ayrılmaz; numarası boş öğrenci satırı o şubede (sınıfı da boşsa hiçbir yerde)
   ayrılışı durdurur; hiç satır işlenemeyen dosya kimseyi ayırmaz. Ayrılmış kayıt aynı
   okul no **ve aynı ad-soyadla** dönerse yeniden aktifleşir; numara adı farklı birine
   verilmişse eski kayıt dokunulmadan kalır, yeni kayıt açılır (okul no yeniden
   kullanılabilir). Bilinen sınır: şube şube yüklemede başka şubeye geçmiş öğrenci
   ayrılacaklar listesine düşer (yeni şubesi o dosyada yoktur). Önizleme, onay metni
   ve kılavuz bunu söyler ve yıl başında bütün şubeleri içeren tek dosyayı önerir.
5. **§14.1 F1 — yol haritası işaretleri.** "Başlangıç Yol Haritası"nın kullanıcı
   işaretleri tarayıcı deposunda değil `SchoolConfig.yol_haritasi` JSON alanında durur
   (kişisel veri yok; pencere profili silinse de kaybolmaz).
6. **§14.1 F1 — okul bilgileri.** Okul adı, kademe, kısa ad ve demirbaş onayı yalnız
   `setup/complete/` anında değil, sonradan her kayıtta da zorunludur: Okul Bilgileri
   ekranından ya da API'den boşaltılamaz (gönderilmeyen alana dokunulmaz).
7. **§6.1, §6.4, §8.3 — AYRILIŞ HAVUZU (kullanıcı kararı 22.09.2026).** Kullanıcının
   sözleri: "ayrılanları doğrudan silme, bir havuza ekle, orada karar verilsin; çünkü
   ayrılanın iade etmediği kitap olabilir; kaydı silmeyelim, yalnız aktif öğrencilik
   durumu değişsin."
   - **e-Okul aktarımı hiç kimseyi ayırmaz ve hiç kimseyi silmez.** Kapsamdaki
     (varsayılan: dosyadaki şubeler; `full_list` onayında bütün okul) aktif
     öğrencilerden ve listede olmayan aktif personelden dosyada bulunmayanlar
     **ayrılış havuzuna** eklenir; durumları AKTİF kalır. "Ayrılış yalnız kanıtla"
     kuralları (atlanan satırın numarası, numarası boş satır, hiç satırı işlenemeyen
     dosya) havuza ekleme için aynen geçerlidir — **personelde de**, kimlik anahtarı
     ad-soyad olduğu için kapsam şube değil "hiç kimse"dir: ad-soyadı boş bir satır
     (kaymış sütun) ya da hiç satırı işlenemeyen bir dosya hiç kimseyi havuza eklemez
     (F1 ekleri 10). Dosyada bulunan kişi havuzdan
     kendiliğinden çıkar (şube değişimi dahil: 9/A dosyası havuza atar, 9/B dosyası
     çıkarır). Personel aktarımındaki `mark_left_ids` seçimi KALKTI.
   - **Ayrılış kaydı silmez** (öğrenci ve personel, üyelik ve yükümlülükten bağımsız):
     durum LEFT / `is_active=False`, `left_at`, havuzdan çıkış, ayrılış kancaları (F6:
     üyelik sonlanır). `persons.py`'deki "hiç üye olmamış ve yükümlülüksüz → katı
     silme" dalı kalktı. Kişinin elle **silinmesi** ("Sil" düğmesi) mevcut kuralıyla
     kalır (açık yükümlülükte ret; üye olmuşsa ayrılış yoluna yönlendirme; aksi hâlde
     katı silme).
   - **Model:** `Student` ve `Personnel` → `leave_candidate_since` (DateField) +
     `leave_candidate_run` (FK ImportRun, SET_NULL); DB kısıtı havuzdaki kişinin aktif
     olmasını zorlar (göç `0005_ayrilis_havuzu`).
   - **Uçlar:** `GET leave-pool/` (havuz listesi; `?summary=true` yalnız sayılar) ve
     `POST leave-pool/resolve/` (`{students:{leave,keep},personnel:{leave,keep}}`, tek
     işlem; biri havuzda değilse hiçbir karar uygulanmaz). Karar ucu kişi yazar
     (`RequiresAdminPassword`, 409); ikisi de görevli kipinde kapalıdır.
   - **Arayüz:** Kişiler → "Ayrılış Havuzu" sekmesi (öğrenci ve personel ayrı listeler,
     TR sıralı, sınıf süzgeci, tek tek/toplu karar; personelde "olası aynı kişi" ve
     havuzdan birleştirme), Genel Bakış'ta "N kişi ayrılış kararı bekliyor" kartı,
     aktarım panelinde tek dosya önerisi ve "N … havuza eklenecek, M … havuzdan
     çıkacak" özeti. Yıl sonu mezunları bu yolla toplu ayrılır.
   - **KVKK sonucu:** ayrılmış kişi kayıtları artık ayrılışta silinmez (§6.4 ilk satır);
     saklama taraması (F11) aday gösterir, yönetici onayıyla silinir — süre F11'de
     kararlaştırılır (teknik borç TB16). Aydınlatma metni (E13, F6) bunu söyler.
8. **§4.4, §6.3 — KURTARMA ANAHTARI: ÜÇ ÖNLEM BİRLİKTE (kullanıcı kararı 22.09.2026).**
   Gerekçe: sihirbazın ilk adımında anahtar ekrandayken boşta süre dolup görevli kipine
   inmek kullanıcıyı anahtar saklanmadan ekrandan atıyordu; anahtarı hiç saklayamamış
   bir okulun da elinde bir yol olmalı.
   - **Kurulum bitene kadar süreler kipi düşürmez.** `SchoolConfig.setup_completed`
     yanlışken `KipDurumu`'nun boşta/mutlak tembel dolumu uygulanmaz. DB'ye iki yerden
     bakılır: süre dolacağı anda (sıcak yol) ve kip özetinde (geri sayım gösterilecek
     mi). Soru tükenir: OLUMLU yanıt önbelleğe alınır (kurulum tek yönlüdür), yani
     kurulumu bitmiş bir programda ne sıcak yol ne 15 saniyede bir gelen kip özeti
     DB'ye gider (F1 ekleri 10). Kurulum sürüyorsa iki sayaç yeniden başlar.
     DB okunamazsa kurulum tamamlanmış sayılır (fail-closed). Elle
     "Görevli kipine geç" ve "Kilitle" çalışmaya devam eder; kip özeti kurulum sürerken
     kalan süreleri boş verir (üst çubukta geri sayım görünmez). `setup/complete/`
     başarılı olunca sayaçlar sıfırdan başlar. §5.10-14 testleri kurulumu tamamlanmış
     ortamda koşar; kurulum sırasındaki davranışın kendi testleri vardır.
   - **Kurulum, kurtarma anahtarı doğrulanmadan tamamlanmaz.** Doğrulama damgası
     `guvenlik.json`'un kurtarma bölümündedir (`kurtarma.dogrulandi`, ISO zaman damgası);
     sarmalla birlikte yaşar, yenilemede damgasız yazılır — DB migration'ı GEREKMEZ.
     `POST security/recovery-key/confirm/ {recovery_key}`: sihirbaz iki grubu istemcide
     denetledikten sonra bellekteki TAM anahtarı gönderir, sunucu `verify_recovery_key`
     kuralıyla (sarmal + bellekteki DEK'in parmak izi) doğrulayıp damgayı atomik yazar;
     yanlışta kademeli gecikme. `security/status/` ve `setup/status/`
     `recovery_key_confirmed` taşır; `setup/complete/` damgasızsa 400 `kurulum_eksik`
     ("kurtarma anahtarı doğrulanmadı"). Bu karardan önce tamamlanmış (damgasız)
     kurulumlar KİLİTLENMEZ: yol haritası ve Güvenlik ekranı uyarır, sihirbazın 1. adımı
     kâğıttaki anahtarı doğrulama yolunu sunar.
   - **"Kurtarma anahtarını yenile"** (F11 görev devrinin bu parçası F1'e çekildi):
     `POST security/recovery-key/renew/ {password}` — yalnız kilit açık + yönetici
     kipinde (görevli izin listesine girmez; kilitliyken 423, `LOCKED_DENIED_PATHS`;
     `confirm` de aynı listededir). Parola bellekteki anahtara karşı doğrulanır, aynı DEK
     yeni anahtar ve yeni tuzla sarmalanır; önceki `guvenlik.json` `guvenlik-arsiv-<damga>.json`
     olarak KOPYALANIR (silinmez; dosya hiçbir an yok olmaz), yeni durum atomik yazılır,
     damga YOKTUR. Anahtar yanıtla bir kez döner (`Cache-Control: no-store`,
     `sensitive_variables`, günlüğe düşmez). DEK değişmediği için kayıtlar, kör indeks,
     yedek anahtarı ve kilit açılışı (kip) etkilenmez.
   - **Eski yedekler (koddan doğrulandı, `backup_restore._candidate_states`).** Her yedek
     alındığı anın `guvenlik.json`'unu başlığında taşır: yenilemeden önceki yedek bu
     bilgisayarda (güncel dosya yerindeyken) yeni anahtarla ya da güncel parolayla,
     güvenlik dosyası yokken (başka bilgisayar, kayıp dosya) yalnız ESKİ anahtarla ya da
     o dönemin parolasıyla açılır; eski anahtarla geri yükleme güvenlik dosyasını da
     yedeğin dönemine döndürür. Arayüz, kılavuz ve `docs/kurulum.md` bunu ve "yenileme
     ele geçmiş anahtara karşı koruma değildir" sınırını söyler (DEK değişmez; arşiv
     dosyası ve eski yedekler eski anahtarla açılır). §4.4'teki görev devri satırı
     ("eski anahtar geçersiz olur") bu ayrıntıyla okunur.
9. **§18 sözlük — başlık düzeni, durum ekranı başlıkları ve belgenin dürüstlüğü
   (dalga 3 denetiminin son rötuşları, 22.09.2026).**
   - **Başlık Düzeni'nin kapsamı sözlük §3'te netleşti:** kullanıcıya yol tarif
     edilirken adı geçebilen her başlık (sayfa h1, sekme, sayfa içi bölüm ve kart
     başlığı) Başlık Düzenindedir; bir bölümün ya da kartın içinde metni parçalayan
     **alt başlıklar** cümle düzeninde kalır. Üç istisna: §2'deki belge adları başlık
     yerinde de kendi yazımıyla kalır ("Kurtarma anahtarı çıktısı"), program durumu
     ekranlarının başlıkları §4.2'deki cümlenin kendisidir, onay diyaloğunun başlığı
     sorudur. Ayarlar, Güvenlik, sihirbaz, Kişiler, Kapalı Günler ve yol haritası
     ekranlarındaki kart/bölüm başlıkları bu kurala getirildi; Güvenlik'in ilk kartı
     **durumla değişen** bir başlık yerine sabit "Yönetici Parolası ve Şifreleme" adını
     aldı (durum cümlesi başlığın altına indi), sihirbazın adım rayı ve kart başlıkları
     Başlık Düzenine geçti (sözlük §4.4, §4.6).
   - **Durum ekranlarının üst çubuk başlığı.** Kilitli, güvenlik dosyası kayıp ve
     "yeniden başlatın" ekranları bir adrese bağlı olmadığı için `AppShell` başlığı yol
     adından türetemiyordu. Ekran kendi h1'ini `ui/DurumBasligi` yığınına yazar, kabuk
     onu gösterir (sözlük §4: "h1 = üst çubuk"). Örtüşen ekranlarda en son açılan
     kazanır.
   - **"Yeniden başlatın" ekranının metni düzeltildi:** pencerenin çarpısı programı
     KAPATMAZ, tepsiye gizler (`desktop/window.py::on_closing`); ekran artık tepsideki
     simgeden "Çık"ı seçmeyi tarif eder.
   - **Kılavuzun çapaları gerçekten kaydırır.** SPA rota değişiminde tarayıcı adresteki
     `#` parçasını uygulamaz; `KilavuzPage` çapayı kendisi uygular ve yol haritasındaki
     BTR maddesi `/kilavuz#ag-katalogu` adresine bağlanır.
   - **`docs/kurulum.md` bugünkü sürümü anlatır.** Gün değişimi kapısı yoktur (günlük
     yedek yalnız AÇILIŞTA alınır — `desktop/main.py`, T9 iskeleti F5'te), görevli
     kipindeki parolalı Çık (`app/quit/`) F5'te, kütüphane aydınlatma metni (E13) F6'da
     gelecek: üçü de "sonraki sürümde" diye işaretlendi. Kılavuzun yedek bölümü de
     "yedek açılışa bağlıdır" uyarısını taşır.
10. **§8.3, §14.1 F1, §4.4 — dalga 3 denetiminin düzeltmeleri (22.09.2026).** Dördü de
    var olan kararların EKSİK UYGULANMASIYDI; karar değişmedi.
    - **Personel aktarımında "havuza ekleme yalnız kanıtla" kapısı yoktu.** Öğrenci
      yolundaki iki kapının (`_reconcile_students`) personel karşılığı yazılmamıştı:
      sütunları kaymış bir dosya BÜTÜN aktif personeli, üstelik tek uyarı bile üretmeden
      ayrılış havuzuna atıyordu. `_reconcile_personnel` eklendi: hiç satırı işlenemeyen
      dosya kimseyi eklemez (başlık satırına `leave_pool` alanlı uyarı) ve ad-soyadı boş
      bir satır görülen dosya eklemeyi tümüyle durdurur (satır no ile uyarı). Personelde
      kimlik anahtarı ad-soyaddır; öğrencideki "yalnız o şube" dalının karşılığı yoktur.
      Zaten havuzda bekleyen kişi kapıdan etkilenmez (kararı silinmez).
    - **Yol haritası kartı gizlenince kurtarma anahtarı uyarısı da kayboluyordu.**
      "Kurtarma anahtarı doğrulanmadı" uyarısı kartın İÇİNDEDİR ve kartı geri getirecek
      arayüz yolu yoktur (işaret kutuları ve gizleme düğmesi de kartın içinde). Var olan
      "eksik madde varken kart gizli kalmaz" kuralı damgaya da uygulandı: damga yokken
      `roadmap_state` `hidden: false` döner ve `set_roadmap_hidden` 400 ile reddeder.
      SAKLANAN tercih silinmez (yazma yolları saklanan durumu okur): damga gelince kart
      yine gizli açılır.
    - **Kip özeti her yoklamada `SchoolConfig` sorguluyordu.** Ön yüz `security/mode/`'u
      15 saniyede bir yokladığı için, cevabı kalıcı olarak "evet" olan bir sorgu günde
      binlerce kez ve modül tekilinin kilidi altında koşuyordu; modül başlığı ile
      `gorevli_mi()` docstring'i de "yalnız süre dolarken / DB'ye bakmaz" diyerek
      gerçeği söylemiyordu. Olumlu yanıt artık `_kurulum_tamam_mi` içinde önbelleğe
      alınır (kurulum tek yönlüdür; geri yükleme zaten yeniden başlatma kapısından
      geçer) ve docstring'ler gerçeğe getirildi.
    - **Ayrılış havuzunda sınıf süzgeci karardan sonra bayat kalıyordu.** 12/A'yı toplu
      ayırınca seçenek listeden düşüyor, süzgeç "12/A"da kalıyor, tablo boş görünüyor ve
      seçici eşleşen seçenek bulamadığı için "Tümü" yazıyordu. Liste yenilendiğinde
      süzgeç de listeyle eşitlenir.
    - Kayda geçen kalan riskler: **TB18** ("olası aynı kişi" adayı ad benzerliğiyle
      bulunur, adaşı eleyemez — kural soyadı değişimi için böyle seçildi) ve **TB19**
      (kurulum bitene kadar yönetici kipinin süreyle kapanmaması).
11. **§8.3, §4.4, §6.3 — TB18 ve TB19'un daraltılması (kullanıcı kararı 22.09.2026).**
    İki kalemin de KURALI aynen kaldı; eklenen, kullanıcının doğru kararı verebilmesi
    için gereken bilgi ve bir adım daha.
    - **TB18 — "olası aynı kişi" dürüst ve iki adımlı.** `name_match.match_reason`
      eşleşmenin gerekçesini de döndürür (`MatchReason`: `ayni_ad_soyad`,
      `ad_ayni_soyad_farkli`, `yazim_farki`); `probably_same_person` bu kuralın boolean
      sarmalıdır (davranış değişmedi). Gerekçe `selectors.SimilarCandidate` ile taşınır,
      `LeavePoolPersonnelSerializer` her adayda `reason`, `member_kind` ve `created_on`
      (adayın sicile eklendiği yerel gün) döndürür; aktarım önizlemesinin `SimilarPair`
      kaydı da `reason` taşır (kalıcı `ImportRun.report`'a girmez — ad listeleriyle
      birlikte düşer). Ekranlar "Neden aday: …" satırını yazar. Birleştirme onayı ikinci
      bir doğrulama ister: diyalog başlığı "Bu iki kayıt aynı kişi mi?", gövdede iki
      kaydın ayırt edici bilgisi ve "geri alınamaz" cümlesi; "Birleştir" düğmesi
      `ConfirmProvider`'ın yeni `acknowledgeLabel` kutusu ("Bu iki kaydın aynı kişi
      olduğunu doğruladım") işaretlenmeden açılmaz, kutu her açılışta boşalır. Kalan
      risk TB18'de daraltılmış olarak durur (program hâlâ iki adaşı ayırt edemez).
    - **TB19 — gözetimsiz ekranda anahtar gizlenir.** Kip askısı (yukarıda, madde 8)
      AYNEN korunur ve anahtar bellekte kalır; `KurtarmaAnahtariPaneli` 5 dakika hiç
      etkileşim olmazsa anahtarı ekranda gizler ("Anahtar güvenlik için gizlendi" +
      "Anahtarı göster"; göster sayacı sıfırlar). Gizliyken anahtar DOM'da değildir, bu
      yüzden yazdırma alanı da onu taşımaz; PDF yolu ve doğrulama akışı değişmez. Sayaç
      YALNIZ GÖRSELDİR ve istemcide durur: kipi düşürmez, sunucuya sorulmaz. Ölçü
      `lib/api.ts`in kip için zaten tuttuğu etkileşim saatinden okunur (yeni küresel
      dinleyici yok, panele ait olan yalnız yoklama zamanlayıcısıdır).

**F2 ekleri (23.09.2026).** F2'de tasarımdan bilinçli sapmalar ve tasarımda yazmayan
kararlar. Kod kapısı (§14.1 F2 satırı) ve `bash scripts/gates.sh` yeşildir.

1. **§4.4, §6.2 — `kip_sureleri()` HÂLÂ SABİT; iki alan bağlanmadı.** `LibraryPolicy`
   `idle_minutes` (3) ve `admin_max_minutes` (30) alanlarını taşır ve `library/policy/`
   ucu ikisini yazar, ama `apps/okul/kip.py::kip_sureleri()` hâlâ A10 varsayılanlarını
   döndürür. Bağlama yapılmadı çünkü sağlayıcı HER kip değerlendirmesinde çağrılır ve
   DB'ye bağlamak F1 ekleri 8/10'da bilinçle azaltılmış sıcak yol sorgularını geri
   getirir. Kullanıcıya "ayar var, etkisi yok" görünmesin diye iki alan **Kütüphane
   Politikası ekranına konmadı**. Karar (önbellekli okuma mı, F6'ya erteleme mi) açıktır;
   o güne dek geçerli olan A10 varsayılanlarıdır ve `kip.py` docstring'i "F6'da
   bağlanacak" der. *(F7'de bağlandı: önbellekli okuma; iki alan Kütüphane Politikası
   → Yönetici Kipi Süreleri'nde — F7 ekleri 10.)*
2. **§6.2 — nüsha süzgeçlerinde "danışma" ayrı bir eksen DEĞİL.** Sunucudaki süzgeç
   `only_loanable`'dır ve `LOANABLE_Q`'nun dört koşulunu birden uygular (danışma,
   piyasada mevcudu yok, süreli yayın, durum ≠ Rafta); arayüzde **"Yalnız ödünç
   verilebilenler"** olarak sunulur. Yalnız danışma kaynaklarını süzen bir eksen
   istenirse `selectors.copies()`'e ayrı parametre eklenmelidir.
3. **§6.2, D2 — arama TEK kutudur.** OYS'nin eksen bazlı parametreleri (`title`,
   `author`, `subject`, `isbn`) ALINMADI: KD'de arama `search_key` üzerindedir (T7) ve
   ham sütunda Türkçe arama zaten çalışmaz. Sorgu sözcüklere bölünür, hepsi birden
   aranır; ISBN yazımı ('978-605-…') rakamlarına indirilir. Sıralama ekseni ayrı
   parametredir (`?order=title|author|subject|newest`).
4. **§6.2 — Bölüm listesi BOŞ başlar.** Varsayılan DOS bölümleri tohumlanmaz; bölümler
   Ayarlar → Bölümler'den elle açılır. İlk açılışta katalogdaki "Bölüm" seçicileri
   boştur. Bir tohum listesi gerekiyorsa kararı F3 içe aktarımıyla birlikte verilir.
5. **§8.1 — `library/copies/bulk/` yanıtı `{count, results}`.** Liste uçlarının
   `{count, next, previous, results}` biçiminden FARKLIDIR: sayfalama değil, işlem
   sonucudur. Her nüsha ayrı numara alır; `count > 1` iken eski kayıt no dolu olamaz.
6. **§6.2 — bağış kararının gövdesi.** `donation-intakes/<pk>/decision/` içinde
   `rejected`, kalem kimliğinden ret gerekçesine bir EŞLEMEDİR (liste değil): liste aynı
   kalemi iki gerekçeyle göndermeye izin verirdi. Reddedilen her kalemde gerekçe
   zorunludur ve karar geri alınamaz.
7. **§18 sözlük — Genel Bakış'a Katalog kartı eklenmedi.** Sözlük §4.5 kart listesini
   sabitler ve `PanelPage` testi kartları sayar; Katalog'a yalnız kenar çubuğundan
   girilir. Kart istenirse sözlük §4.5 ile kılavuzun o cümlesi birlikte güncellenir.
8. **§18 sözlük — "Geçici olarak kullanım dışı"nın model karşılığı yok.** Nüsha durumları
   satırında geçen bu ifade `CopyStatus` değerlerinden hiçbirine denk düşmez ("Onarımda"
   ayrıca listededir); en yakın hâl `Copy.is_out_of_print` bayrağıdır ve gerekçesi
   "Piyasada mevcudu yok — ödünç verilmez." metnidir. İfade ya bir hâle bağlanmalı ya da
   sözlükten düşürülmelidir (F5 Ağ Kataloğu metinlerinden önce).
9. **§14.1 F3 uyarısı — toplu yazım anahtarları atlar.** `Work`'ün TR anahtarları ve
   `isbn13` `save()`'de türer; `bulk_create` kullanan bir içe aktarım yolu onları ELLE
   doldurmak zorundadır. `tests/test_tr_anahtarlari.py::test_anahtar_alanlari_toplu_yazimla_atlanmaz`
   kaynak ağacını AST ile tarar ve böyle bir yol eklenirse kırmızıya döner. Ayrıca
   `import_schema`'daki `shelf_location` anahtarı Excel SÜTUN adıdır; modeldeki karşılığı
   `Copy.section` FK'sidir, eşleme F3'ün işidir.
10. **§7.1 — F2 düzelticisinden devreden iki kalem kütüğe alındı (TB22).** Elle yazılan
    10 haneli ISBN-10'un (ilk dört hanesi 2000-2999'a düşenler) nüsha barkodundan
    ayrılamaması ve `SCAN_YEAR_MAX = 2999` üst duvarının varsayım oluşu **kapatılmadı**;
    ikisi de salt rakam barkod şemasının (U7, T8) doğrudan sonucudur ve kabul edilmiş
    kalan risktir. Kalem `docs/teknik-borc.md` TB22'dedir, `barcode.py::classify_scan`
    docstring'i oraya gönderme yapar.

**F3 ekleri (23.09.2026).** F3'te tasarımdan bilinçli sapmalar ve tasarımda yazmayan
kararlar.

1. **§8.5 — çevrimdışı künye yolu, F3'ün içe aktarma hattını KULLANMAZ.** §8.5'teki
   paragraf düzeltildi (gerekçe orada): içe aktarma hattı her satır için nüsha açar,
   çevrimdışı dosya ise var olan eserlerin künyesini tamamlar. Ayrı hat, ayrı uçlar
   (`library/metadata/offline-export|offline-preview/`), ayrı sayfa adı ("Künye"), ayrı
   ekran (`CevrimdisiKunyePaneli`) — ama kullanıcıya görünen dil ve onay akışı aynıdır.
2. **§8.1 — fikirdeşlik anahtarı BAYT değil İÇERİK özetidir.** `payload_sha256`,
   ayrıştırılmış satırların kanonik dökümünden hesaplanır
   (`import_service.content_hash`). Ham bayt özeti "aynı dosya" sorusuna değil "aynı
   dosya, aynı baytlarla" sorusuna cevap veriyordu: sahadaki olağan akış (önizle →
   Excel'de birkaç satırı düzelt → kaydet → yeniden uygula) ve tek boşluk farkı olan
   bir kopya engeli deliyordu.
3. **§14.1 F3 ölçüm kapısı artık otomatik koşabiliyor.** Ölçüm testi süreye ek olarak
   **tepe belleği** de raporlar ve kaba bir tavan uygular. `scripts/gates.sh`
   `KD_YAVAS=1` verildiğinde ölçüm kapısını da koşar; `.github/workflows/kapilar.yml`
   bu değişkeni gecelik koşuda (ve elle tetiklemede) verir. Varsayılan kapı koşusu
   değişmedi — her PR'da 10.000 kayıt yazmak zinciri gereksiz uzatırdı.
4. **§8.1 — aktarım kütüğüne (`CatalogImportRun.report`) ham hücre metni yazılmaz.**
   Kütük kalıcıdır ve koşu satırının silme ucu yoktur; sütunu kaymış bir okul
   listesinde ham "Eser Adı" hücresi bir kişi adı olabilir. Kütüğe satır numarası,
   kova ve sayılar girer; ham metin API yanıtında (geçici, ekranda) kalır.

**F4 ekleri (24.09.2026).** F4'te tasarımdan bilinçli sapmalar ve tasarımda yazmayan
kararlar. Kod kapısı (§14.1 F4 satırı) ve `bash scripts/gates.sh` yeşildir; gerçek
yazıcı ve gerçek okuyucu kanıtı F12'ye ertelendi (madde 9).

1. **§7.2, D10 — iki basım işareti.** `Copy.label_printed_at` yalnız **barkod
   etiketinin**, yeni `Copy.spine_label_printed_at` **sırt etiketinin** işaretidir.
   Kuyruk iki sayaçla çalışır ("Sırt etiketi bekleyen", "Barkod etiketi bekleyen").
   Tek işaret, "sırt ve barkod etiketi" ayrı ayrı basılabildiği için eksik kalan
   etiketi gizlerdi. Basım kaydı `LabelPrintBatch` + `LabelPrintBatchItem`'dır; kalem
   her nüshanın **basımdan önceki** damgalarını saklar. Kurallar:
   - Barkod etiketi içeren partinin onayı o nüshaların doğrulamasını sıfırlar (yeni
     etiket henüz okutulmamıştır).
   - Geri alma işareti silmez, basımdan önceki hâline döndürür. Barkodu okutularak
     doğrulanmış nüshanın işaretleri korunur (sırt ve barkod partisinde İKİSİ de —
     madde 11) ve sayısı yanıtta bildirilir. Yanıt kuyruğa DÖNEN nüshayı (`requeued`)
     işareti önceki basıma dönen nüshadan (`restored`) ayırır: yeniden basım partisi
     geri alınınca nüshalar kuyruğa girmez.
   - Nüshası sonradan başka partiyle yeniden basılmış bir parti, o parti hâlâ onaylıysa
     önce o parti geri alınmadan geri alınamaz. Sonraki parti geri alınmışsa engel
     kalkar; doğrulandığı için işareti o partide korunan nüshaya dokunulmaz (denetim,
     24.09.2026: önceden iki parti de bir daha geri alınamıyordu).
   - Parti açıldıktan sonra silinen ya da elden çıkan nüsha (`Copy.is_labelable`)
     partiden düşmez: partinin PDF'inde hücresi BOŞ kalır (sonraki etiketler kaymaz),
     onay onun işaretine dokunmaz, yeniden basım onu almaz (kalanların sırası korunur).
   - Yeniden basım aynı nüshaları aynı sırayla yeni bir partide basar
     (`reprint_of`). Şablon değişirse eski kalibrasyon taşınmaz. Gövdede
     `calibration: null` açıkça "kalibrasyonsuz" demektir; alan hiç gönderilmezse
     aynı şablonun kalibrasyonu taşınır.
   - Doğrulanmış nüshada sırt işaretinin korunup korunmayacağı açık karardı;
     kullanıcı 24.09.2026'da karar verdi: ikisi de korunur (madde 11).
2. **§7.2 — uçların yeri ve ekran.** Şablon ve kalibrasyon uçları motor
   paketindedir (`apps/kutuphane/labels/urls.py`): `library/label-templates/`,
   `library/label-calibrations/`, kalibrasyon sayfası `library/labels/calibration/`
   ve **hiçbir kayıt yazmayan** önizleme `library/labels/preview/`. Önizlemenin boş
   barkod içeriği yalnız AÇIK ayrılmış numaraya basar (iptal edilmiş, bağlı ve sayacın
   henüz vermediği numara reddedilir — aralığın PDF'iyle aynı kural). Kuyruk, basım
   partisi, doğrulama ve boş barkod aralığı uçları `views_kuyruk.py`'dedir. Şablon ve
   kalibrasyon ekranı Ayarlar'da değil, **Etiketler → Şablonlar ve Kalibrasyon**
   sekmesindedir (Ayarlar'da DEĞİL: şablon ve kalibrasyon basımla birlikte kullanılır,
   kalibrasyon sayfası da oradan basılır); parti ve aralık ayrıntısı pencere değil
   sayfa içi karttır. Yeni uçlardan görevli kipi izin listesine YALNIZ
   `library-label-verify` POST girdi (madde 11); gerisi kapalıdır.
3. **§7.2 — Code128 yazıcı noktasına hizalıdır.** Modül X = 0,254 mm'dir. Barkodun
   sayfadaki sol kenarı da kalibrasyon kaymasından SONRA X'in katına çekilir. Böylece
   modül kenarları 300 ve 600 dpi yazıcının nokta sınırına düşer. Modül genişliği
   PDF'in çizim komutlarından okunarak sınanır.
4. **§7.2 — sırt etiketinde taşma yok.** Yer numarası boşlukla ayrılmış parçalarından
   alt alta en çok üç satır basılır. Sığmayan satırda **yalnız o satırın** yazısı
   küçülür, diğer satırlar okunur boyda kalır. Ölçüm gömülü DejaVu'nun genişlik
   tablosuyla yapılır. Kısaltılmış kaynak adı tek satırdır ve Türkçe güvenli kırpılır.
   Sayfa bütçesi testleri en uzun kaynak adı, yer numarası ve okul kısa adıyla koşar.
5. **§7.2 — tek belgede en çok 1.300 etiket** (20 tam tabaka 65'li). Daha büyük iş
   Türkçe iletiyle ("listeyi parçalara bölün") reddedilir; bölmeyi kullanıcı yapar.
   Sözleşmede bir üst sınır yoktu.
6. **§7.2 — hazır şablonlar kod içi tohumdur** (`labels/seed.py`,
   `ensure_default_templates()`, göç yok). 38,1 × 21,2 mm 65'li tabaka varsayılan
   barkod **ve** sırt tabakasıdır; iki şablonun ızgarası aynı olduğu için "sırt ve
   barkod etiketi" aynı satır × sütun düzeninde basılır. Farklı ızgaralı bir sırt
   tabakası bu içerikte reddedilir. 44'lü ve 40'lı tabakanın ölçü belirsizliği
   TB29'dadır. Şablon adlarında kâğıt boyunun kısa adı geçmez; sayfa her şablonda
   210 × 297 mm'dir (sözlük §1). **Yazıcının basamadığı kenar payı:** bar, QR modülü
   ve yazı sayfa kenarından en az 5 mm içeride basılır (`PRINT_SAFE_MARGIN_MM`; sessiz
   bölge paya taşabilir); kenarsız 40'lı tabakanın dış hücrelerinde içerik içeri kayar.
   Kalibrasyon sayfası cetveli dış kenarı basılamıyorsa etiketin iç kenarına koyar.
7. **§8.1 yöntem B — boş barkod aralığı.** Modeller `BarcodeReservation` (aralık) ve
   `ReservedBarcode` (numara başına durum). Numaralar tek sayaçtan alınır; iptal
   geri alınmaz ve numara sayaca dönmez. Hızlı Kayıt'ta sıra şöyledir:
   1. `GET library/barcode-reservations/check/?code=` ile ön denetim yapılır;
   2. eser açılır;
   3. `POST library/copies/from-label/` (gövdede `label_code`) ile nüsha bağlanır.
   Ön denetim olmasaydı reddedilen etiket nüshasız bir eser bırakabilirdi. Ekran,
   açık (bağlanmamış) boş etiket aralığı varken **etiket yoluyla** açılır; etiket
   kutusunun Enter'ı kaydı başlatır ("Kaydet"e basmakla aynıdır — okuyucu kodun
   sonuna Enter gönderir, ayrıca düğmeye gitmek gerekmez). Etiketsiz kitabın "tek
   etiket basma kısayolu" PDF'i doğrudan üretmez, tek nüshalı bir basım partisi açar;
   onay ve geri alma kuralları aynıdır (D10: PDF basıldı değildir). `classify_scan` ayrılmış ama
   bağlanmamış numarayı ayrı durum (`RESERVED`) olarak döndürür; İPTAL EDİLMİŞ numara
   ayrı bir durumdur (`CANCELLED`, denetim 24.09.2026): F6 masasının `RESERVED`'a
   diyeceği "bu etiket henüz bir kitaba bağlanmadı" iletisi iptal edilmiş etikete
   yanlış olurdu. Modül saf kalır: veritabanına bakan sorgu işlevini çağıran verir.
   F6 dolaşım masası bunu kullanır. Numara başka bir canlı nüshaya bağlıysa Hızlı
   Kayıt "kitap zaten kayıtlı olabilir" der ve "yeni numara ver" önermez.
8. **§14.1 F4 kapısı — sayaç yarışı.** Yarış testi paylaşımlı bellek içi SQLite
   üzerinde, kilit hatasında yeniden deneyerek koşar. İki numaranın çakışmadığını
   kanıtlar. Masaüstündeki dosya tabanlı WAL ve `busy_timeout` beklemesi ayrıca
   ölçülmedi.
9. **F4 eki → F12 (saha).** Gerçek yazıcıda basım ve kalibrasyon ölçümü, gerçek
   okuyucuyla doğrulama okutması, hızlı okutmada sıraya alma ve PDF önizlemenin
   WebView2 ile Pardus'taki Qt WebEngine'de görünmesi. Önizleme görünmezse
   "PDF'i indir" yolu tam işlevlidir.
10. **Açık kalan.** Tek nüshanın barkod etiketini yeniden basmanın yolu henüz
    yoktur. "Yeniden bas" bütün partiyi basar ve onayı partideki bütün nüshaların
    doğrulamasını sıfırlar. Etiket yoluyla bağlanmış nüshanın hiç basım partisi de
    yoktur. Arka uç `create_batch(copy_ids=[…])` ile tek nüshalı partiyi zaten
    kabul eder. Eksik olan, Doğrulanmamış Etiketler ya da Eser Ayrıntısı satırındaki
    "Etiketini yeniden bas" düğmesidir.
11. **§4.4, §7.2, D10 — İKİ KULLANICI KARARI (24.09.2026).**
    - **Doğrulama okutması görevli kipine açılır.** İzin listesine
      (`apps/okul/kip_izinleri.py`) YALNIZ `library-label-verify` POST girdi; öbür
      etiket uçları (kuyruk, basım partisi, onay, geri alma, doğrulanmamışlar listesi,
      boş barkod aralığı, şablon, kalibrasyon, önizleme) ve aynı ucun GET'i görevli
      kipinde 403 `kip_yetkisiz` döner. Yanıt zaten kişisel veri taşımıyordu; görevli
      kipinde yine de daralır: nüsha özeti yalnız `barcode`, `barcode_display`,
      `work_title` (`label_queue.STAFF_COPY_FIELDS`, anlık görüntüyle sınanır). Yönetici
      işine yönelten üç ileti (basıldı olarak işaretlenmemiş nüsha, bağlanmamış ve iptal
      edilmiş boş etiket) görevliye "Kitabı ayırın ve kütüphane yöneticisine gösterin."
      der: basım onayı ve Hızlı Kayıt ona kapalıdır. Kip, görünümde ara katmanla aynı
      süreç içi `KIP` nesnesinden okunur. Ön yüzde okutma görevli ekranından açılır
      ("Doğrulama okutmasını aç" / "Okutmayı bitir"; h1 "Görevli Kipi" kalır, iş bölüm
      başlığıdır); "Doğrulanmamış Etiketler" listesi görevli kipinde istenmez ve
      gösterilmez. Etiketler sayfasının kendisi görevliye kapalı kalır (kip kapısı
      rotanın yerine görevli ekranını koyar). Testler: `test_kip_koruma.py` anlık
      görüntüsü, `test_etiket_kuyrugu_uclari.py::TestKapilar` (verify POST 200 +
      daraltılmış gövde, diğer her etiket ucu her yöntemde 403),
      `test_uc_kapilari.py` (katalog yüzeyinde tek istisna bu çifttir).
    - **Sırt ve barkod partisi geri alınınca doğrulanmış nüshanın İKİ işareti de
      korunur.** Barkod etiketi içeren partide barkodu okutularak doğrulanmış nüshaya
      geri almada hiç dokunulmaz: barkod ve sırt işareti kalır, nüsha ne barkod ne
      sırt kuyruğuna döner (`label_queue.revert_batch`, `_kept_verified`). Yalnız sırt
      basan partide doğrulama yoktur, bütün sırt işaretleri geri alınır. Sayaçlar
      ayrıktır: korunan nüsha yalnız `kept_verified`'a girer, `restored`'a ve
      `requeued`'a girmez (`requeued ≤ restored`, `restored + kept_verified ≤ nüsha
      sayısı`). Dokunulmadığı için doğrulanmış nüshanın sonraki bir partideki işareti
      "önce o partiyi geri alın" reddini de tetiklemez; doğrulanmamış nüshada kural
      aynıdır. Geri alma onayı ve iletisi partinin içeriğine göre konuşur ("sırt ve
      barkod işareti" / "barkod işareti"; sırt partisinde doğrulamadan söz edilmez).
12. **§18 sözlük §3 — indirme adlarında iç kimlik yok.** Basım partisinin PDF'i belge
    adı + yerel tarih (`Sırt-ve-Barkod-Etiketi_24.09.2026.pdf`), boş barkod
    etiketleri belge adı + numara aralığı + tarih
    (`Boş-Barkod-Etiketi_2026-000101_2026-000165_24.09.2026.pdf`) taşır; parti ve
    aralık numarası dosya adına girmez. Önizleme ucu da aynı biçimi kullanır (boş
    barkod içeriğinde basılan numaraların aralığıyla). Biçim ön yüzün
    `lib/download.ts::dosyaAdi` çıktısıyla aynıdır.

**F5 ekleri (24.09.2026).** F5'te tasarımdan bilinçli sapmalar ve tasarımda yazmayan
kararlar. Üç iş kolunda (katalog uygulaması, masaüstü ve ağ, Ağ Doktoru ve belgeler)
yapıldı. Kod kapısı (§14.1 F5 satırı) ve `KD_YAVAS=1 bash scripts/gates.sh` yeşildir
(bütünleştirme, 24.09.2026; ağ kanıtları madde 18).
Tahta, gerçek okul ağı ve Windows'a özgü davranışların saha kanıtı F12'ye ertelendi
(madde 16).

1. **§4.1, §5.10-3 — şablon motoru TEMBEL yüklenir.** `django.template` paketinin
   kendi başlangıç zinciri (`template.autoreload` → `backends.django` →
   `core.checks` → `checks.database`) `django.db` ve `django.db.utils` modüllerini
   yükler. Motor modül düzeyinde kurulsaydı §5.10-3 düşerdi; ilk sayfa üretiminde
   kurulur ve `katalog.app` importu temiz kalır. Gerçek sayfalar üreten bir alt süreç
   testi yalnız bu iki modüle izin verir: `django.db.models`, `django.db.backends`,
   `django.urls`, `django.http`, `apps`, `config` ve `rest_framework` yüklenmez;
   bağlantı ve ORM kullanılmaz. Değişmezin anlamı "Django'nun veri katmanı
   KULLANILMAZ"dır.
2. **§5.3 — tek örnek ve katlama.** `katalog.app.application` süreç içi tek örnektir;
   `KutuphaneConfig.ready()` onu veriye bağlar (`ag_katalogu.varsayilan_katalogu_kur`),
   DB yolu her istekte ayardan okunur. Katalog `apps.*`'ı içe aktaramadığı için TR
   arama katlaması ve sıralama anahtarı `KatalogKurulumu` ile dışarıdan verilir; tek
   katlama kaynağı (`apps/kutuphane/keys.py`) korunur. Test veritabanı BÜTÜN backend
   testleri için dosya tabanlıdır (`TEST.NAME` küresel bir ayardır).
3. **§5.1 — görünürlük kuralları.** Nüsha durumunda BEYAZ LİSTE vardır (Rafta,
   Ödünçte, Sınıf kitaplığında, Onarımda); ileride eklenecek durum kendiliğinden
   görünmez. "Ödünç verilmez" türetimi `is_reference OR is_out_of_print OR tür ∈
   {PERIODICAL, EBOOK, EDATABASE}`'tir (`is_loanable` ve `LOANABLE_Q` ile parite
   testli). Eser en az bir görünür nüshası varsa görünür; nüshasız eserlerden yalnız
   dijital kaynaklar ve süreli yayınlar listelenir (bütün nüshası elden çıkmış kitap
   "0 nüsha" diye durmaz). `IN_REPAIR` sözlüğe göre **Onarımda** yazılır; §5.1'deki
   "Geçici olarak kullanım dışı" sözlükte "kullanılmaz"dır.
4. **§5.4 — yol tablosu ve doğrulama.** §5.4'e ek yollar: `/katalog.css` (CSP
   `style-src 'self'` gömülü stili ayrı yoldan ister), `/saglik` (F0), `/eserler`
   ve `/yazarlar` (harf seçimi), `/konular/<harf>` (Yön. Md. 11/1'in konu dizini;
   `/konular` DOS ana sınıflarıdır). Arama metni 100 karakteri aşarsa reddedilmez,
   kırpılır ve sayfada not çıkar; `sayfa` rakam değilse 404, rakamsa kırpılır. Bakım
   503'ü `/saglik` ve `/katalog.css` dahil bütün yollara `Retry-After: 60` ile uygulanır.
5. **§5.3 — `kd_katalog_populer`.** (eser, pencere, sıra) dışında `pencere_turu`
   (DONEM/AY), `hesaplanma` ve `dondu` alanları vardır: kapanmış pencere dondurulur,
   E12 afişinin penceresi aydır. Sayı alanı yoktur. Yazıcı gün değişimi kapısına
   `KutuphaneConfig.ready()`'de "cok-okunanlar" adıyla kaydolur (bakımda ya da hatada
   bir saat sonra yeniden denenir); gerçek hesap ve §5.10-12 F10'dadır.
6. **§5.2, §6.2 — `KatalogAyari`.** Alanlar: `acik`, `port`, `dinleme_kipi`
   (`ALL`/`SELECTED`), `secili_ip`, `son_afis_ip`, `uyku_engelleme`, `vitrin_acik`,
   `konular_acik`, `tahta_cidrleri`; kütüphane saatleri `SchoolConfig`'tedir ama aynı
   servisten yazılır. Servis `update_katalog_ayari(*, sistem_yazimi=False, **alanlar)`
   yalnız yönetici kipinde yazar; `ayar_degisince(dinleyici)` kalıcılaşan ayarı
   masaüstü denetçisine iletir. Tahta ağı blokları özel ve en geniş `/16`'dır.
7. **§5.7 — denetim geçmezse hiç dinlemez.** Beş madde tutmazsa ya da denetim
   okunamazsa katalog okul ağında dinlemediği gibi `127.0.0.1`'e de düşmez (durum
   "Güvenlik duvarı izni yok"). Loopback'e düşmek TB12 açığını yeniden açardı ve
   program içi bağlantılar LAN adresiyle kurulduğu için değeri yoktu. 4. madde:
   kural profili etkin ağ profilini kapsamazsa KALDI; uzak adres "her yer" ise UYARI
   (dinlemeyi engellemez). `--autotest` ayardan ve duvardan bağımsız olarak katalogu
   yalnız loopback'te kaldırıp öz sınar.
8. **§5.2 — seçili IP kaybolursa dar yorum.** Bilgisayarın TEK aday adresi varsa
   katalog o adreste açılır ve uyarır; birden çok aday varsa açılmaz, Ağ Doktoru
   seçim ister. Arayüz kimliği tutulmadığı için katalog sessizce yanlış ağa (ör.
   öğrenci erişimli ağa) açılabilirdi. Port doluysa denetçi 5 dakika boyunca 10 sn
   arayla kendiliğinden yeniden dener ("Port bekleniyor").
9. **§4.2-4, §5.10-18 — `app/quit/`.** Parolasız görevli isteği 403
   `cikis_parolasi_gerekli` (403 `kip_yetkisiz` değil: ön yüz o kodu "kip değişti"
   diye okur), yanlış parola 400, masaüstü kancası yoksa 503 `cikis_kullanilamiyor`,
   başarı 202. Kilit ve yeniden başlat kapıları bu tek yolu tam eşleşmeyle geçirir.
   Arayüzde her durumda üst çubukta "Çık" vardır; onay diyaloğunun başlığı "Programdan
   çıkılsın mı?", görevli kipinde "Programdan çık" (parola formu). "Programı kapatıp
   yeniden açın" ekranında "Programdan çık" düğmesi vardır. Tepsideki görevli kipi
   Çık'ı pencereyi öne getirip arayüze `kd:cik-iste` olayını gönderir.
10. **T16 — kayıt noktası `apps/okul/masaustu_kanca.py`.** Katalog denetçisi, çıkış
    kancası ve backend'in gün değişimi işleri buraya kaydolur. `live_restore`
    takastan önce katalogu bakım kapısına alır, takas başarısızsa geri açar. Yeni iş
    parçacığı adları: `kd-tepsi`, `kd-cikis`, `kd-katalog-dene`, `kd-katalog-ayar`,
    `kd-katalog-ac`, `kd-katalog-kapat`. Yeni kimlik adları: zamanlanmış görev
    "Kutuphane Defteri", HKLM değeri `SOFTWARE\KutuphaneDefteri\KatalogPortu` (DWORD).
11. **Teknik borç.** TB10 kararı: Linux'ta katalog soketine `SO_REUSEADDR` konur
    (Linux'ta port paylaşımı değildir). TB11, TB12, TB13, TB14 kapandı; TB2
    uygulandı (kabul anında adres başına 20 eşzamanlı bağlantı), kalan riski
    kütüktedir.
12. **§5.9 — Ağ Doktoru uçları** (`library/network-catalog/…`, hepsi yalnız yönetici
    kipinde, izin listesinde değil): `status/` (durum, adres ve QR modülleri, kişisiz
    günlük sayılar, son hata), `control/` (aç/kapat/yeniden başlat), `firewall/`,
    `firewall-rule/` (UAC), `interfaces/`, `listener-test/`, `port/`, `poster/`,
    `info-note/`, `bookmarks/`, `pys-text/`. Denetçi yokken (geliştirme sunucusu)
    durum okunur, eylemler 503 `masaustu_yok` döner. Ağ Doktoru menüde yoktur;
    **Ayarlar → Ağ Kataloğu** sekmesinden (dokuzuncu sekme) açılır.
13. **§5.2, §5.7 — port değişikliği sırası.** Windows'ta ÖNCE UAC yardımcısı kuralı
    ve HKLM değerini yeni portla yazar, ancak başarırsa port ayarı kaydedilir; UAC
    reddedilirse port değişmez (409 `kural_yazilamadi`). Bu yüzden Windows'ta ayar
    ucu (`settings/` PUT) portu değiştirmez (400). Pardus'ta port doğrudan yazılır,
    Ağ Doktoru yeni komutu gösterir.
14. **§5.6, §5.9 — belgeler.** Afiş POST'tur, basılınca adres `son_afis_ip` olarak
    kaydedilir (IP değişimi uyarısının karşılaştırma değeri). Adresin punto boyu
    DejaVu ölçüleriyle en uzun adresi de tek satıra sığdırır; afiş tek sayfadır.
    Bilgi notu en uzun gerçekçi veride en çok iki sayfadır, adres bulunamazsa da
    basılır (adres satırı elle doldurulur), kuraldaki değerleri denetimin GÜNCEL
    okumasından alır; Yönerge alıntıları depodaki metinle birebir testlidir ve
    §5.9 listesine 11/20, 11/21, 11/25 satırı eklendi (atıf haritası §3.3'teki
    satır). Yer imi dosyaları tek arşivdir (Chromium `ManagedBookmarks` politikası
    ve `.desktop` başlatıcı tahta kipiyle, Windows `.url` iki biçimde, BENIOKU).
    PYS talep metni kanalı **FATİH PYS** diye anar; açılımı yazılmaz. Belgelerde
    ve ekranlarda "okul bilişim sorumlusu" yerine sözlüğün **BTR**'si kullanılır.
15. **Açık karar — güncelleme denetiminin hedefi.** T11 ve CLAUDE.md §3 güncelleme
    denetimini `indir.okulapp.org` manifestine bağlar; kod bugün GitHub'a
    (`api.github.com`, indirme `github.com`) gider (`apps/okul/services/updates.py`).
    Bilgi notu hedefleri kaynak koddaki adresten türetir, yani notta yazan her zaman
    programın gerçekten gittiği adrestir. Denetimin manifeste taşınması ya da T11
    metninin düzeltilmesi kullanıcı kararıdır.
    **Kullanıcı kararıyla kapandı (27.09.2026, F11):** denetim GitHub'da kalır; T11
    (v4), CLAUDE.md §1 tablosu, §3 "Dış istek yalnız…" maddesi ve §6 "Sürüm"
    maddesi GitHub Release'e göre düzeltildi. `indir.okulapp.org` paketlerin elle
    indirme alanı olarak kalır (paketleme.yml R2 yüklemesi değişmedi); program o
    adrese istek atmaz, ulaşılamama iletisinde yalnız anar. Bilgi notu hedefleri
    bugünkü gibi kaynaktaki adresten türer.
16. **F5 eki → F12 (saha).** Tahtadan erişim ve ekran klavyesiz gezinme (§5.10-15),
    eski Chromium ve Firefox ESR görünümü, güvenlik duvarı denetiminin yönetici
    olmayan masa hesabında çalışması, Windows'ta `SO_EXCLUSIVEADDRUSE` ile tüm
    arayüzde dinleme, `SetThreadExecutionState` ve Linux'ta `systemd-inhibit`,
    pystray menü yenilemesi, UAC yardımcısı, kurucunun güvenlik duvarı görevi ve
    zamanlanmış görevin masa hesabına yazılması (`packaging/windows/NOTLAR.md`
    W15-W20).
17. **Kılavuz, sözlük ve kurulum belgesi.** Kılavuzun "Ağ Kataloğu" bölümü
    kullanıcının soru sırasıyla yazıldı: ne olduğu → neyi gösterip neyi asla
    göstermediği (§5.1 tablosu; "Ödünçte" görünür, kimde olduğu görünmez) → BTR'yle
    yapılacak beş iş (ağ keşfi, sabit adres, gerekirse PYS talebi, bilgi notu, okul
    ağından erişim sınaması — S1, S2, S3, S6, S15) → "Ağ Kataloğunu Açmadan Önce"
    kartının adımları → Ağ Doktoru'nun beş kartı ve durum rozetleri → afiş ve yer
    imleri (ETAP'ın öğretmen başına hesabı, politika dosyası) → tahta kipi → adres
    değişirse → port → Pardus. "Tepsi, Çıkış ve Gün Değişimi" bölümü tepsiden
    seçilen Çık'ın yönetici kipinde ve kilitliyken ONAY SORMADAN kapattığını
    (üst çubuktaki sorar), kurucunun programı kendisi kapattığını, kurucu
    görevlerinin gerçek adlarını ve yedeğin kilitliyken de alındığını yazar. Çok
    okunanlar listesinin bu sürümde boş olduğu (ödünç verisi yok, madde 5)
    kılavuzda açıkça söylenir. Yeni mevzuat atfı: **BSG Yönergesi 11/6** (IP ve MAC
    adresini yalnız yetkilendirilmiş kişiler değiştirir — kütüphane yöneticisi
    adresi elle değiştirmez; atıf haritasına satır eklendi), kılavuza 11/12 ve
    11/22 (ilk cümle) alıntıları; hepsi `docs/mevzuat/`'taki metinle birebir
    testlidir. F1 ekleri 9'un `docs/kurulum.md`'deki "sonraki sürümde"
    işaretlerinden gün değişimi kapısı ve parolalı Çık kalktı; kütüphane
    aydınlatma metni (E13) F6'da kalır. Sözlük §4.9'a çıkış, tepsi ve kurucu
    adları ile Ağ Kataloğunun kendi sayfalarının adları işlendi.
18. **Kod kapısının ağ kanıtları (bütünleştirme).** İki Docker kabı aynı compose
    ağında iki ayrı bilgisayar yerine geçer (`scripts/ag_katalogu_provasi.sh`). Kap A
    gerçek masaüstü yolunu koşar: göç, yönetici parolası, 10.000 eser ve 20.000
    nüshalık sentetik katalog, oturum belirteçli yönetim sunucusu `127.0.0.1`'de,
    "Aç" ayarı ve `KatalogKontrol` ile Ağ Kataloğu tüm arayüzlerde (`KD_DEBUG=0`).
    **İkinci bilgisayardan arama:** kap B'nin "ŞİİR" araması 200 döner; yanıt
    imzalı, CSP'li ve çerezsizdir, TR katlamayla "şiir" konulu eseri bulur. Katalog
    portunda yönetim yolu 404'tür, A'nın yönetim portuna ağdan bağlantı reddedilir,
    A isteği B'nin adresinden görür. **50 istemcili yük:** B'de 50 eşzamanlı
    istemci, her biri ayrı kaynak IP'den gelir (okul ağında her tahta ayrı adrestir;
    hız sınırı ve bağlantı sınırı gerçek dağılımla sınanır). İstemciler her istekte
    yeni bağlantıyla karışık katalog sayfaları çeker (arama, sonuç sayfaları, eser,
    harf dizinleri, konular). Aynı anda A'da ayrı bir süreç yönetim API'sini yoklar:
    durum, kip, eser araması ve 10.000 eserde TR sıralı sayfalı liste. Ölçüm
    (24.09.2026, geliştirme makinesi; istemci ve sunucu aynı Docker sanal
    makinesinde; 30 sn):

    | Senaryo | Ağ Kataloğu | Yönetim API'si |
    |---|---|---|
    | Yüksüz taban | — | medyan 11 ms, p95 72 ms, hata 0 |
    | 50 istemci, düşünme süresiz (en kötü durum) | 4.462 istek (147/sn), hepsi 200; medyan 334 ms, p95 416 ms, en uzun 515 ms; hata 0, hız sınırı 0, reddedilen bağlantı 0 | medyan 56 ms, p95 158 ms, hata 0 |
    | 50 istemci, sayfa başına ortalama 2 sn düşünme | 770 istek (23/sn), hepsi 200; medyan 14 ms, p95 125 ms | medyan 18 ms, p95 76 ms, hata 0 |

    Düşünme süresiz yükte katalog gecikmesinin çoğu 4 iş parçacıklı havuzun
    kuyruğudur (50 istemci / 147 istek/sn ≈ 0,34 sn). Yönetim sunucusu ayrı havuzda
    olduğu için (T3) en ağır yönetim isteği yük altında yaklaşık iki kat yavaşlar ama
    200 ms'nin altında kalır. Betikteki eşikler: katalogda hata ve 429 sıfır, katalog
    p95 < 2 sn, yönetim p95 < 500 ms. Prova gecelik kapıda koşar (`KD_YAVAS=1
    bash scripts/gates.sh`); aynı değişken artık `yavas` işaretli BÜTÜN ölçüm
    testlerini seçer. Bu değişiklikten önce F5'in katalog ölçümü
    (`katalog/tests/test_olcum.py`) gecelik kapıya girmiyordu. Gerçek okul ağı,
    tahta ve Windows paketiyle aynı prova F12'dedir. Kalan risk TB2'dedir: tahtalar
    kütüphane bilgisayarına tek bir NAT adresinden ulaşırsa adres başına hız sınırı
    (40 istek sıçraması, saniyede 4) ve 20 bağlantı sınırı bütün sınıfı birlikte
    sınırlar.

*Düzeltme turu (24.09.2026).* Bütünleştirme sonrası denetimin bulguları yeniden
doğrulandı; gerçek olanlar kök nedeninden düzeltildi ve her biri bir testle
kilitlendi (madde 19-30). Kapı yeniden yeşildir.

19. **§5.7 — 4. madde bütün izin kurallarının BİRLEŞİMİDİR.** Denetim yalnız ilk
    eşleşen kurala bakıyordu; PowerShell kuralları hashtable'dan topladığı için sıra
    belirsizdi ve dar kural önce gelirse aynı exe'ye yazılmış geniş (Any) ikinci
    kural görünmüyordu. Kurallar önce sabit sıraya dizilir (programın kendi adlı
    kuralı önde). Kapsam: portu kapsayan kuralların profil birleşimi etkin profili
    kapsamalı; etkin profile uyan kuralların uzak adresleri birleştirilir, biri
    "her yer" ise UYARI ve kuralın adı yazılır. Geniş kural programın kendi kuralı
    değilse açıklama "“Kuralı ekle/güncelle” yalnız programın kendi kuralını yazar;
    bu kuralı BTR … daraltır ya da kaldırır" der. Denetim `kurallar` listesini de
    döndürür; Ağ Doktoru her kuralı ayrı gösterir, bilgi notu ilk kuralı tam
    tabloyla, öbürlerini kısa satırla basar (sayfa bütçesi iki sayfa, iki kuralla
    testli). UAC yardımcısı öbür izin kurallarını SİLMEZ: BTR'nin ya da grup
    ilkesinin kuralı olabilir, karar BTR'nindir.
20. **§5.3 — authorizer önekle değil TAM ad kümesiyle karar verir.** Görünüm içi
    okumada 5. argüman `{kd_katalog_eser, kd_katalog_nusha, kd_katalog_okul}`
    kümesinde, üst düzey okumada ad bu küme + `kd_katalog_populer` içinde
    olmalıdır (`katalog/veri.py::GORUNUMLER`, `UST_DUZEY_OKUNABILIR`; küme görünüm
    tanımlarıyla eşitlik testli). İleride `kd_katalog_` önekiyle eklenecek bir tablo
    kendiliğinden ağa açılmaz; `WITH kd_katalog_x AS (…)` gibi önekli CTE reddedilir.
    **Bilinen sınır:** SQLite 5. argümanda görünümü aynı adlı CTE'den ayırmaz;
    görünümle aynı adı taşıyan bir CTE izin listesindeki çiftleri görünüm
    süzgeçleri olmadan okuyabilir (barkod, kişi ve ödünç yine reddedilir). Katalogda
    keyfi SQL çalışmadığı için sömürülemez: güvencenin dayanağı katalog SQL'inin
    SABİT olmasıdır; kaynak taraması testi katalog paketinde `WITH` olmadığını ve
    okunan adların kümede olduğunu sınar (TB31). §5.3 tablosunun "`kd_katalog_` ile
    başlıyor" satırları bu dar anlamda okunur.
21. **T9, §5.2 — saatlik damgasız işler.** Gün değişimi kapısına damga yazmayan,
    her tikte koşan işler eklendi (`saatlik_kaydet`). `KatalogKontrol.saatlik_denetle`
    (1) seçili IP kipinde dinlenen adres bu bilgisayardan kalktıysa dinleyiciyi
    yeniden kurar (DHCP gün içinde adres değiştirirse katalog ertesi güne dek
    kaybolan adreste "açık" görünmez), (2) geçici hatayla kapalı kalan katalogu
    yeniden dener (madde 23). Arayüz listesi okunamadıysa çalışan dinleyiciye
    dokunulmaz. Afiş/yer imi uyarısı günlük kalır.
22. **§5.2 — F5 ekleri 8'e ek: liste okunamazsa tek aday kuralı yok.** Arayüz
    listesi okunamadığında (yedek yol yalnız varsayılan adresi bilir) seçili IP
    belki hâlâ bu bilgisayardadır ve "tek aday" başka bir ağdır; katalog açılmaz
    (`KatalogArayuzOkunamadiError`, geçici hata), ileti "ağ bağlantıları okunamadı"
    der.
23. **§5.7 — okunamayan denetim kendiliğinden yeniden denenir.** Fail-closed
    değişmedi: güvenlik duvarı denetimi okunamazsa (oturum açılışının yükünde
    PowerShell zaman aşımı) katalog dinlemez. Ama 60 sn arayla 5 kez, sonra saatlik
    tikte birer kez yeniden denenir; kullanıcı eylemi sayacı sıfırlar. Kuralın
    gerçekten tutmadığı (KALDI) durum yeniden denenmez.
24. **Kapatılabilirlik ve ilk açılış kartı.** Ayar açık ama katalog açılamamışsa
    (güvenlik duvarı izni yok, açılamadı, port bekleniyor) Ayarlar → Ağ Kataloğu,
    Ağ Doktoru ve tepsi "Ağ Kataloğunu kapat" (+ "Yeniden başlat") sunar
    (`KatalogKontrol.kapatilabilir_mi`, tepside `katalog_kapatilabilir`); ayar açık
    kaldıkça program her açılışta yeniden dener, kullanıcı vazgeçebilmelidir. "Ağ
    Kataloğunu Açmadan Önce" kartı yalnız afiş hiç basılmamışken görünür, katalog
    açıldıktan sonra da afiş basılana dek kalır: 4. adım açıkken "tamam", açılamadıysa
    nedenin nerede yazdığını söyler; 5. adım (afiş, yer imleri) ekranda kalır.
25. **§5.8 — "bu bilgisayar öğrenci erişimli ağda".** Aday adreslerden biri
    Ayarlar'daki tahta ağı bloklarının içindeyse Ağ Doktoru'nun uyarılarına ve
    durum uyarılarına "Bu bilgisayar öğrenci erişimli ağda…" satırı, arayüz
    tablosuna "Tahta ağı (öğrenci erişimli)" notu girer (KM-19). Tahta blokları
    girilmemişse uyarı çıkamaz; bu bilinçlidir (ağın niteliğini BTR söyler).
26. **§5.2 — varsayılan rota RouteMetric + InterfaceMetric toplamıyla seçilir.**
    Windows'un kendi kuralıdır; DHCP rotalarında RouteMetric çoğu zaman 0'dır ve
    kablolu/kablosuz tercihi arayüz metriğindedir. Eşitlikte küçük arayüz indeksi.
27. **§5.7 Pardus — komut KAYNAK SINIRLIDIR.** `ufw allow <profil>` ve kaynaksız
    `--add-service` katalogu MEB WAN'ındaki başka kurumlara da açardı (GA-6). Komut
    bu bilgisayarın yerel alt ağlarından (`ip -j`) ve tahta ağı bloklarından
    üretilir, her blok ayrı satırdır: ufw'de `allow from <blok> to any app 'Kutuphane
    Defteri'`, firewalld'de zengin kural (rich rule). Blok bilinmiyorsa
    `<okul-agi-blogu>` yer tutucusu yazılır; /16'dan geniş blok komuta girmez.
    Tanım dosyası yoksa (taşınabilir arşiv) ya da port değiştiyse port temelli
    komut verilir. Paketteki ufw profil açıklaması, `docs/kurulum.md` §8.5 ve
    `docs/ag-kurulumu.md` §3 aynı biçime getirildi. **Açık karar (KAPANDI):** Pardus'un
    taşınabilir arşivinde katalog açılıyordu; §5.2'deki "taşınabilir pakette sunulmaz"
    gerekçesi (kural program yoluna bağlı, GA-5) Windows'a özgüdür. Belgeler
    "Windows'un taşınabilir paketinde sunulmaz" diye daraltılmıştı; Linux taşınabilir
    arşivde de kapatılması kullanıcı kararıydı. **KULLANICI KARARI (28.09.2026, F12
    ekleri karar turu KT-2 — KB-2):** Pardus'un taşınabilir arşivinde de Ağ Kataloğu
    AÇILAMAZ — Windows'un taşınabilir paketiyle aynı davranış; yalnız kurulu pakette
    (`.deb`) açılır (§5.2). Belgeler iki platforma genişletildi; port temelli komut
    port değiştiğinde kalır.
28. **Sağlamlık.** `powershell.ps_dizesi` PowerShell'in tek tırnak saydığı beş
    karakterin hepsini ikiler (`'`, U+2018, U+2019, U+201A, U+201B; kural
    `EscapeSingleQuotedStringContent` ile aynı, Windows PowerShell 5.1'de
    denendi): "Okul’un" gibi bir yol yükseltilmiş kural betiğinde komut olarak
    çalışamaz. PyInstaller kancası (`rthook_kd.py`) yükseltilmiş yardımcı kipte
    fontconfig önbelleği yazmaz (BTR'nin profiline dokunulmaz). Linux uyku engeli
    `systemd-inhibit … cat` ile programa ait borudan okur: program düzensiz biterse
    boru kapanır ve engel kalkar (`sleep infinity` yetim kalırdı). Oturum içi yedek
    rotasyonu saat sıçramasına karşı çapalıdır: rotasyon tarihi `min(bugün, çapa +
    uyku dahil açık kalma saatiyle geçen gün + 1)`; saat 14 günden fazla ileri
    sıçrarsa geçmiş yedekler silinmez. Bulgunun önerdiği "en yeni N yedeği her
    durumda tut" alınmadı: TB8 ve §6.4'ün "günlük yedeklerde en çok 14 gün" sözünü
    (aydınlatma metni) bozardı. Uyku dahil açık kalma saati Windows'ta
    `GetTickCount64`, Linux'ta `CLOCK_BOOTTIME`'dır; ikisi de F12'de sahada
    doğrulanır.
29. **Inno — `[Registry]` yerleşimi.** `[Registry]` bölümü WebView2 `Source:`
    satırının önüne girmişti; sürüm derlemesi WebView2 kurucusunu indirdiğinde
    ISCC "Unrecognized parameter name Source" ile kırılıyordu (yerel derleme
    yalnız `#else` dalını görmüştü). WebView2 bloğu `[Files]`'ın sonuna,
    `[Registry]` ondan sonraya alındı; iki dal da yerel ISCC 6 ile `/O-`
    derlendi. Bölüm yerleşimini paket testi sınar.
30. **Belgeler ve sözlük.** Bilgi notu: künye bayrağı açık ama iki kaynak da
    kapalıysa program dışarı künye isteği atmaz, not da "kapalı" gibi yazar
    (hedef satırı ve 11/12-11/19 atıfları basılmaz); güncelleme hedeflerine
    indirmenin yönlendiği `*.githubusercontent.com` ve `Test-NetConnection
    github.com -Port 443` eklendi (F5 ekleri 15'in açık kararı sürüyor); port
    gerekçesinin son cümlesi platforma göredir (Pardus'ta "kuralı da günceller"
    yazılmaz). PYS talep metninde BTR ilk geçişte açılır. Yer imi BENIOKU'su
    Chromium'un yer imi çubuğunu varsayılan olarak yalnız yeni sekmede gösterdiğini
    söyler; `BookmarkBarEnabled` okulun kararına bırakıldı, başka bir
    `ManagedBookmarks` dosyasıyla birleştirme notu eklendi. Sözlük: güvenlik duvarı
    madde açıklamalarında "okul bilişim sorumlusu" yerine BTR, düğme adı birebir
    "Kuralı ekle/güncelle"; katalog "Son hata" iletilerinde "sunucu" yerine
    "dinleyici"; Ağ Doktoru'ndaki kural profili Türkçe ("Etki alanı, Özel,
    Genel"). Masaüstü modüllerinin kullanıcı metinleri bir sözlük taramasıyla
    korunur (`desktop/tests/test_sozluk_metinleri.py`). Kılavuz: geri yüklemeden
    sonra katalogun kalkması yedekteki ayara bağlıdır.

**F6 ekleri (24.09.2026).** F6'da tasarımdan bilinçli sapmalar ve tasarımda yazmayan
kararlar. Üç iş kolunda (üyelik, kart ve ödünç çekirdeği; dolaşım masası ve görevli
kipi; evrak, üyelik yönetimi ve pano) yapıldı; ardından bütünleştirme denetiminin
bulguları düzeltildi (madde 13-26). Kod kapısı (§14.1 F6 satırı) ve `bash
scripts/gates.sh` yeşildir. **D8, D9, D12, D19 ve D21 kapandı** (§13; madde 12).
Gerçek okuyucuyla hızlı okutma ve katlanmış pusulanın saha denemesi F12'dedir.

1. **§6.2 — modeller ve tek göç.** `Membership` (öğrenci XOR personel, kişi başına tek
   aktif üyelik — kısmi teklik; üye türü saklanmaz, kişiden türer; `card_no` şifreli
   + `card_no_index` kör indeks, teklik indekste; `requested_at`, `started_at`,
   `terminated_at`, `termination_reason` — sonlanan üyelikte zorunlu, DB kısıtı;
   `card_printed_at`), `IssuedCard` (yalnız indeks ve tarih, `BaseModel` değil),
   `CardRevocation` (nedeni `RENEWED`/`MERGED`/`DELETED`), `Loan` (bir nüshada tek açık
   ödünç — kısmi teklik; `override_reason` + `override_note` ikisi birlikte ve şifreli;
   `cardless` + `cardless_reason` ikisi birlikte ve gerekçe şifreli). Tek göç
   `0005_uyelik_ve_odunc`. **Dönen kişiye YENİ üyelik ve yeni kart açılır**, eski satır
   yeniden aktifleşmez (OYS kararı); sayılar (açık ödünç, gecikme, kalan hak) kişinin
   BÜTÜN üyelikleri üzerinden sayılır: eski üyelikte iade edilmemiş kitap sınırı ve
   gecikme engelini sıfırlamaz.
2. **§4.4, D12 — kapalı listeler.** Gecikme istisnası gerekçesi: "Ders ya da ödev için
   gerekli" · "Gecikmenin geçerli bir mazereti var" · "Gecikmiş kaynağın iadesi için
   görüşüldü" · "Diğer" + zorunlu açıklama (en çok 500 karakter, "Sağlık ya da aile
   bilgisi yazmayın."). Kartsız ödünç gerekçesi: "Kart yanında değil" · "Kart kayıp —
   yenilenecek" · "Kart henüz basılmadı" · "Kart okunmuyor". Sonlandırma nedeni:
   elle yalnız "Üyenin isteği" ve "Yanlış kayıt"; "Okuldan ayrıldı" ayrılış kancasının,
   "Kişi kayıtları birleştirildi" birleştirmenin işidir. Açık ödüncü olan üyelik elle
   sonlandırılamaz; ödünç kaydı olan üyelik silinmez (sonlandırılır). Gecikme engeli
   yokken gönderilen gerekçe kayda GEÇMEZ (gereksiz gerekçe yanıltıcı olurdu).
3. **§9-5 — dönem sonu uyarısı ve kaydırma işareti.** Uyarı etkin ders yılının ödünç
   gününü kapsayan döneminden hesaplanır; ders yılı ya da dönem tanımlı değilse
   üretilmez. Yönetici yanıtı `due_date_shifted` taşır; kaydırma "Yön. Md. 18 gereği" diye
   sunulmaz (kaynak taramasıyla testli).
4. **§8.3 — yıl sonu tarihi.** Son sınıf, `SchoolConfig.kademe`'nin son sınıfıdır (4 ·
   8 · 12); `last_loan_date_graduating` tanımlıysa ona daha erken tarih uygulanır.
   **Eski yılın tarihi uygulanmaz:** etkin ders yılı tarihten sonra başlamışsa kural
   düşer (geçen Haziran'ın tarihi Eylül'de bütün ödünçleri kilitlemesin).
5. **§4.4 — görevli yüzeyi.** İzin listesine beş masa ucu (`library-desk-member`,
   `library-checkout`, `library-return`, `library-desk-copy-status`,
   `library-desk-card-unlock`) ve katalog okumanın üç GET ucu (sorgu parametresi
   sınırlı) girdi. `library-checkout` gövdesinde `override_*`, `cardless*`,
   `membership_id`; `library-desk-member` gövdesinde `membership_id` bulunursa (değeri
   boş olsa da) 403. Masa uçları yalnız JSON gövde kabul eder, kart no URL'ye yazılmaz
   (POST). Görevli yanıtlarının alan listeleri `serializers_masa` sabitleridir ve
   anlık görüntüyle sınanır (§5.10-8 dolu). Servis katmanı aynı kuralı bir kez daha
   uygular (`yonetici_kipi.require_admin_mode`).
6. **§7.3 — masa iletileri.** Tasarımın tablosuna "Bu kitap zaten bu üyede. İade
   alınsın mı?" (düğme "İade al") eklendi: üyenin kendi kitabını "başka üyede" diye
   okumak yanlış olurdu. Okutma bir olaydır (iade ve durum sorgusu 200 gövde döner),
   ödünç bir eylemdir (ret 400 + kararlı kod). Nüsha durum sorgusu ("Yalnız durum
   sor") yazma yapmaz; görevli kipinde kitabın kimde olduğu gösterilmez.
7. **GA-7 — sayaç süreç içidir** ve anahtar dönemine bağlıdır (kilitleyip parolayla
   açmak sıfırlar); yönetici kipinde sayılmaz, yönetici kipindeki bir okutma sıfırlar.
   Sağlaması tutmayan numara veritabanına hiç sorulmaz. Kilit görevli kipinden
   çıkmadan `card-unlock/` ile (gövdede yönetici parolası) açılır. İkinci kural madde
   19'dadır.
8. **§7.2, E2 — üye kartı.** Kart şablonu kod içi tohumdur (85 × 54 mm, A4'e 2 × 5,
   simetrik kenar; göç yok, etiket şablonları ekranında görünmez), kesim çizgisi
   seçmelidir, kaydırma yazıcı kalibrasyonuyla düzeltilir. Barkod modülü kartta 4/300
   inçtir (≈ 0,339 mm; nokta ızgarasına hizalı, 99 modülle 33,5 mm). Basım işareti
   üyelik satırındadır (`card_printed_at`); kart için basım partisi tutulmaz, geri
   alma işareti boşaltır.
9. **E4 — pusula geometrisi.** A4'te üç pusula (210 × 99 mm), sol 45 mm ad şeridi,
   katlama çizgisi 127,5 mm'de (sağ 82,5 mm'lik bölüm orta bölümü tam örter), kesme
   çizgileri yalnız pusulalar arasında. Pusulada en çok beş kaynak, fazlası "ve N
   kaynak daha — kütüphane yöneticisine sorun." satırıdır. Kişinin eski üyeliğindeki
   gecikmeler de aynı pusulaya girer (kişi bazında).
10. **E13, E19 — aydınlatma metni ve masa kartı.** Başvuru adresi ve iletişim bilgisi
    yalnız basıma yazılır, programda saklanmaz. Metin en uzun veride en çok iki
    sayfadır; Kanun alıntıları `docs/mevzuat/6698-kvkk.md` ile birebir testlidir.
    Masa kartı tek sayfadır ve masadaki iletileri ekranla aynı yazar.
11. **T15 — beklenmedik kapanış kartı.** "Son Oturumu Kontrol Edin" kartı yalnız
    yönetici kipinde görünür ve bu süreçten ÖNCEKİ son 30 ödünç/iadeyi listeler;
    "Kontrol ettim" onayı süreç içidir (dosyaya yazılmaz).
12. **D kalemleri.** D8: kartta okul adı `SchoolConfig`'ten gelir, kartlar tabakaya
    basılır. D9: ödünç ve üyelik listeleri sayfalıdır, 26. ödünç barkodla iade edilir
    (testli). D12: istisna gerekçesi ve sonlandırma nedeni kapalı listeden ve zorunlu
    (servis + DB kısıtı + serializer). D19: süre ayar değildir (`LibraryPolicy`'de süre
    alanı yok, testli). D21: kart no `9` + 6 rastgele hane + Luhn; `CardCounter` yok.

*Düzeltme turu (24.09.2026).* Bütünleştirme sonrası denetimin bulguları yeniden
doğrulandı; gerçek olanlar kök nedeninden düzeltildi ve her biri bir testle
kilitlendi (madde 13-26). Tasarım kararını değiştirecek bir kalem uygulanmadı,
açık karar olarak yazıldı; kullanıcı 25.09.2026'da §7.3'ün aynen kalmasına karar verdi
(madde 26, TB34).

13. **§9-5 — tatilsiz takvim yılı.** İade tarihi kaydırması yalnız Kapalı Günler'e
    bakar; tatilleri yalnız kurulum sihirbazı tohumluyordu. İkinci yılda Ayarlar'dan
    açılan ders yılının ikinci takvim yılı tatilsiz kalıyor, 1 Ocak'a ya da bayrama
    düşen iade tarihi kaymıyordu (ertesi gün sahte gecikme ve gecikme engeli). İki
    önlem: Ayarlar → Ders Yılları'nda aktifleştirme de iki takvim yılını tohumlar
    (sihirbazla ortak `modules/takvim/tatilTohumu.ts`); iade tarihinin düştüğü yılda
    resmî tatil ya da dini bayram kaydı yoksa ödünç uyarı döndürür
    (`circulation.holidays_missing_warning`).
14. **§4.4, §7.3 — görevli kipinde ret sırası.** Görevli, gecikmesi olan ya da sınırı
    dolu bir üyenin kartıyla barkodları deneyip "bu üyede / başka üyede" retlerinden
    üyenin elindeki (gecikmiş) kitapları çıkarabiliyordu (§4.4: gecikmeli üyede eser
    adı gösterilmez). Görevli kipinde üyeye bağlı engeller (üyelik, yıl sonu, gecikme,
    sayı sınırı) nüshanın kimde olduğundan ÖNCE koşar; yönetici kipinde sıra
    korunur. Kalan ayrım madde 26'dadır.
15. **§8.3 — görevliye tarihsiz yıl sonu iletisi.** Son sınıf tarihi görevliye kartın
    sahibinin son sınıfta olduğunu gösteriyordu; görevli iletisi tarihsizdir. Ret
    zamanlamasından çıkarım kalan risktir (TB32).
16. **§9-8, §7.3 — üyeye bağlı retlerde iade önerisi.** Sonlanmış üyenin kartından sonra
    okutulan kendi kitabı "Üyelik sonlanmış" retiyle kalıyordu. Masa, üyeye bağlı
    retlerin (üyelik, ayrılış, yıl sonu, gecikme, sınır) altında "Kitap iade için
    getirildiyse iadesi alınabilir." der ve "İade al" sunar. Sunucu sırası
    değişmedi: iade önerisi kitabın kimde olduğunu söylemez.
17. **§4.4 — birleştirmede iptal edilen kart.** Kaynak üyelik numarasını korur ama kartı
    iptaldir; masa onu "Üyelik sonlanmış" diye okuyordu. Kart çözümünde iptal kaydına
    ÖNCE bakılır.
18. **§7.1, D21 — geri yükleme ve kart numarası.** Geri yükleme `IssuedCard`'ı da geri
    sarıyordu; yedekten sonra basılıp dağıtılmış bir kartın numarası sonraki bir
    üyeliğe yeniden çekilebilirdi. Verilen her numaranın kör indeksi veri dizinindeki
    yalnız-eklenen `verilmis-kartlar.txt` defterine de yazılır (`card_ledger`; geri
    yükleme dokunmaz, kişisiz); yeni numara iki kaynağa karşı denetlenir. Defter
    okunamazsa kart yine verilir (asıl güvence veritabanıdır). Kalan risk TB33.
19. **GA-7 — ikinci kural.** Geçerli bir kart "art arda" diziyi bozduğu için görevli
    dört numaradan sonra kendi kartını okutup sınırsız deneyebiliyordu (§4.3'teki
    "kalan risk —" yanlıştı). Ek kural: son 10 dakikada 5 tanınmayan ya da iptal
    edilmiş kart okutması (sağlaması tutan, veritabanına sorulan) kart okutmayı
    durdurur; geçerli kart bu sayıyı sıfırlamaz, kilit kendiliğinden kalkmaz, yalnız
    yönetici parolası kaldırır. Sağlaması tutmayan okutma bu kurala sayılmaz (kimseyi
    ele vermez); yıpranmış kartın yanlış okunması kilitlemesin diye "art arda" kuralı
    aynen durur. §4.3 satırı güncellendi.
20. **§4.4 — parametre denetçisi yalnız UTF-8.** Denetçi gövdeyi `json.loads` ile,
    DRF ise `charset` ile çözüyordu; `charset=utf-7` ile `override+AF8-reason`
    denetçiden geçip görünümde `override_reason` oluyordu (servis kapısı yine
    kesiyordu, sömürülemezdi). `charset` UTF-8 dışındaysa ara katman 403 verir, masa
    görünümleri 415 verir (`Utf8JSONParser`).
21. **§7.3 — kart okutma kilidi pencere değil şerittir.** Kipsel pencere bütün
    okutmaları yutuyordu ("iade kilitlenmez" sözü masada tutmuyordu). Kilit okutma
    kutusunun üstünde bir şerittir; kutu açık kalır, kilitliyken okutulan kitabın
    iadesi alınır, kart okutması 429 alır.
22. **§7.3 — gerekçeli istisna penceresi ve kuyruk.** Pencere açıldıktan sonra okutulan
    kitaplar kayboluyor, kuyrukta bekleyen retler açık pencereyi eziyordu (yalnız son
    kitap istisnayla verilir, öbürleri raftan kayıtsız çıkabilirdi). Pencere açıkken
    kuyruk bekler; odak yazı alanında değilse okuyucunun kodu kutunun tamponuna alınır
    (okutmanın ortasında açılan pencere kodu ikiye bölmez) ve pencere kapanınca
    sırayla işlenir; her kitap kendi penceresini alır. Pencere kitabı yazar ("Kitap:
    …"). Pencere açıkken 60 sn bağlam süresi işlemez.
23. **§7.3 — istem yarışı, durum sorgusu sesi, ilk odak.** "İade al ve ödünç ver"
    bağlamı düğmeye basıldığı an yakalar; iade sürerken bağlam değiştiyse ödünç
    verilmez ve söylenir. Durum sorgusu ödünçten ayrı bir sesle (iki kısa ton) biter;
    üye kartı okutulunca "Yalnız durum sor" kendiliğinden kapanır. Ortak `ui/Dialog`
    açılışta odağı panele aldığı için çocuktaki `autoFocus` etkisizdi (kartsız ödünç,
    yönetici kipine geçiş ve Çık pencereleri); React `autoFocus`'u Dialog'un açılış
    efektinden ÖNCE uyguladığı için Dialog açan öğe yerine alanın kendisini kaydediyor,
    kapanışta odak geri verilemiyordu. *(25.09.2026)* `ui/Dialog`'a geriye uyumlu
    `initialFocusRef` özelliği eklendi (KS kitinden bilinçli ve yalnız ekleyici sapma;
    F1'de `ConfirmProvider`'a ve F3'te `TextField`'a yapılan eklerin kalıbı): açan öğe
    önce kaydedilir, sonra verilen alan, o yoksa panel odaklanır; özellik verilmezse
    davranış KS'dekiyle aynıdır. Yönetici kipine geçiş, Çık, Parolayı değiştir,
    kurtarma anahtarı yenileme ve kartsız ödünç pencerelerinde açılışta alan odaktadır
    (testli); kartsız ödüncün `setTimeout`'lu yerel kancası kalktı. `ui/Dialog`
    kullanan dosyada `autoFocus` kaynak taramasıyla yasaktır (`ui/Dialog.test.tsx`).
24. **§3, E13 — aydınlatma metni.** Saklama maddesi TB16'nın bugünkü kapsamını söyler:
    okuldan ayrılan kişilerin kayıtları üye olsunlar olmasınlar süresiz kalır;
    geri yüklemede kenara alınan önceki veritabanı da anılır. "Veriler şifreli durur"
    cümlesi TB1'e göre düzeltildi (ad, okul no, kart no ve gerekçeler şifreli; sınıf,
    üye türü ve ödünç tarihleri düz). Görevlinin, okuttuğu kitabın o üyede olup
    olmadığını gördüğü yazıldı (madde 26).
25. **Yön. Md. 20, §9-1 — kart notu ve pusula dış yüzü.** Yön. Md. 20 konum kalıbı yalnız öğrenci
    ve öğretmen kartına basılır (Yön. Md. 20/1 kartı ikisine öngörür); diğer personelin
    kartında atıfsız not vardır. Pusulanın katlanınca dışta kalan teslim notu
    kütüphaneyi anmaz ("Kişinin kendisine elden verilir; sınıfta okunmaz."); şeridin
    tam metni testle sabittir, kılavuz ve sözlük dış yüzü gerçeğe göre yazar.
26. **Görevli kipinde "bu üyede / başka üyede" ayrımı KORUNUR (kullanıcı kararı,
    25.09.2026).** Madde 14'ten sonra ayrım yalnız engeli olmayan üyede kalır:
    görevli, kartını bildiği bir üyenin elindeki kitapları barkod deneyerek yine
    öğrenebilir (kitap adları durum sorgusundan zaten açıktır, kimde olduğu değil;
    gecikme bilgisi bu yoldan açılmaz). Tam kapanış görevli kipinde TEK ret kodu olurdu ("Bu kitap ödünçte.
    Önce iade alınsın mı?" + yalnız "İade al"); bu, §7.3 tablosunun görevliye verdiği
    "başka üyede → iade + uyarı" akışını değiştireceği için uygulanmadı. Kullanıcı
    §7.3'ün aynen kalmasına karar verdi; kalan risk TB34'tür (azaltmalar: engelli
    üyede ayrım görünmez, GA-7 kart denetimi, görevlilerin yazılı görevlendirilmesi,
    masa kartındaki gizlilik uyarısı). Aydınlatma metni bugünkü davranışı söyler.
    Ayrıca `kip_sureleri()` hâlâ A10 sabitlerindedir (F2 ekleri 1'in "F6'da
    bağlanacak" notu F7'ye devredildi). *(F7'de bağlandı — F7 ekleri 10.)*

**F7 ekleri (25.09.2026).** F7'de tasarımdan bilinçli sapmalar ve tasarımda yazmayan
kararlar. Dört iş kolunda (teslim ve kayıp/hasar çekirdeği; ilişik, yıl akışları ve
F7 evrakı; teslim ve kayıp/hasar ekranları; kılavuz) yapıldı, ardından
bütünleştirildi; bütünleştirme sonrası denetimin düzeltme turu madde 14-25'tedir, düzeltme
turunda kullanıcıya bırakılan kararın sonucu madde 26'dadır. Kod kapısı (§14.1 F7 satırı) ve `bash scripts/gates.sh` yeşildir;
yıl sonu akışı sentetik veriyle uçtan uca sınanır
(`apps/kutuphane/tests/test_yil_sonu_uctan_uca.py`). **D3 kapandı** (§13; madde 3).
Okuyucuyla toplu teslim, görevli kipinde geri alma okutması ve F7 belgelerinin gerçek
yazıcıdan çıktısı saha denemesidir (F12).

1. **§6.2 — modeller ve tek göç** (`0006_teslim_kayip_onarim`). `Delivery`: şube XOR
   öğretmen (`recipient_kind` kişisizdir ve bağ koparıldıktan sonra da kalır; sayımda
   iki tür ayrı işlem görür — AT-1); açık teslimde alan boş olamaz ve PROTECT'tir,
   kapanmış teslimde kısıt boş alana izin verir (F11 bağı açık güncellemeyle koparır,
   `on_delete`'e güvenilmez); bir nüshada tek açık teslim (kısmi teklik); kapanış
   zamanları durumla DB kısıtında; belge no zorunlu. `LossDamageCase`: nüsha PROTECT,
   üyelik/ödünç/teslim SET_NULL; `responsible_note` şifreli; `market_price` yalnız
   kayıt; nüsha başına tek açık dosya; `write_off_proposed_at` yalnız öneri taşıyan
   çözümlerde (DB kısıtı). **Yeni** `CopyRepair`: kişisiz, serbest metin alanı yok,
   nüsha başına tek açık onarım; E9 onarım sayısının kaynağı. `Loan`'a
   `LOST_CONVERTED` ("Kayba dönüştü") ve `lost_at`. **Ödünç ile teslim arasındaki tek
   açık kayıt** (§9-7) iki tabloya yayıldığı için tek DB kısıtıyla yazılamaz; güvence
   nüsha durumunun koşullu güncellenmesidir ("Rafta"dan çıkışı yalnız biri kazanır —
   `services.nusha_durumu`; eşzamanlı yarış testi dahil).
2. **§9-9 — çözüm durumları** (OYS `CaseResolution` UYARLA). Başlangıç durumu "Çözüm
   bekliyor" ve sekiz seçilebilir çözüm: Bedel belirlendi · Bedel teslim alındı · Bulundu ·
   Aynısı temin edildi · Onarıldı · Bedelle aynısı alındı · Bedelle başka eser alındı ·
   Kayıttan düşme önerildi; onuncu durum "Kayba dönüştü" düğme değildir (madde 15). OYS'nin
   `WRITTEN_OFF`'u **alınmadı**: kayıttan düşme TMY işlemidir (F8/F9); burada
   "Kayıttan düşme önerildi" ve "Bedelle başka eser alındı" yalnız öneri işareti
   koyar, nüshanın durumu değişmez. "Onarıldı" OYS'de yoktu (D3). Açık sayılanlar
   "Çözüm bekliyor", "Bedel belirlendi" ve "Bedel teslim alındı"dır: **bedel adımları
   dosyayı kapatmaz** (Yön. Md. 19: önce temin; olmazsa bedelle aynısı ya da başka eser).
   Kişinin açık işi yalnız ilk ikisidir: "Bedel teslim alındı"da kişi İlişik
   Listesi'nden çıkar, dosya okulun açık işi olarak kalır (madde 26; madde 18'deki
   açık karar bununla kapandı). Bedel yolları yalnız
   ortaöğretimde; kademe seçilmemişse kapalıdır (fail-closed), kademe sonradan
   değişirse açık dosyada bedel yolu kapanır — bedeli teslim alınmış dosyanın iki
   kapanış yolu hariç (madde 26). Kapı servistedir; yanıttaki
   `allowed_resolutions` ve `price_options_available` yalnız ekrana hangi düğmelerin
   konacağını söyler.
3. **D3 — onarım ve hasar.** "Onarıma gönder" / "Onarımdan dön": Rafta ⇄ Onarımda, her
   gidiş bir `CopyRepair` kaydıdır. Hasar dosyası yalnız kütüphanedeki nüshaya açılır
   (ödünçteki önce iade alınır, teslimdeki önce geri alınır; sorumlu, iadesi alınmış
   ödünç ya da geri alınmış teslimle gösterilir). **Dosya açılışı nüshayı dolaşımdan
   çıkarmaz** (kitap okunabilir olabilir; "Nüshayı onarıma da gönder" isteğe bağlıdır);
   onarımdan dönüş dosyayı kendiliğinden kapatmaz. Kayıp bildirimi ödünçteki nüshanın
   ödüncünü, teslimdeki nüshanın teslimini "Kayba dönüştü" ile kapatır (kapanan ödünç
   sayı sınırına ve gecikmeye sayılmaz; yükümlülük dosyadır); "Bulundu" nüshayı rafa
   döndürür, ödünç ya da teslim yeniden açılmaz. Onarımdaki nüshaya kayıp bildirilmez
   (önce onarımdan dönüş işlenir). Açık hasar dosyalı nüsha kaybolursa madde 15;
   öneriyle kapanan kayıp dosyasında kitap bulunursa madde 14.
4. **§9-10, D4 — TMY 32/3 kapı noktası.** Kayıp bildirimi ve dosya çözümü
   `services.tmy_kapisi.ensure_open`'dan geçer; kapı F7'de boştur, F9 doldurur (iki
   yolun kapıyı sorduğu testlidir). Dosya çözümünde kapsam madde 17'dedir.
5. **§9-11, U11 — toplu teslim.** Alan etkin ders yılının şubesi ya da aktif öğretmendir;
   diğer personele teslim yapılmaz (fail-closed). Toplu teslim TEK işlemdir (bir kitap
   reddedilirse hiçbiri; gerekçeler kitap kitap döner), bir listede en çok 500 nüsha.
   Belge no verilmezse program `<yıl>/<sıra>` biçiminde verir, kullanılmış numara
   tekrar verilmez; beklenen dönüş boşsa ders yılının son günüdür. Beklenen dönüşün
   geçmesi gecikme değildir (yalnız rozet). Teslim alanın ödünç hakkı düşmez, Yön. Md. 18
   sayı sınırı uygulanmaz (testli). Geri alma okutmayladır: tek okutma `{barcode}`,
   okuyucu kuyruğu `{barcodes}` (en çok 200); geri alma hiçbir durumda kilitlenmez.
6. **§4.4 — görevli yüzeyi.** İzin listesine yalnız `library-delivery-take-back` POST
   girdi; görevli yanıtı sonuç, ileti, barkod ve eser adından ibarettir (teslim alanın
   kimliği, belge no ve tarih yok; alan listeleri anlık görüntüyle sınanır). Teslim
   verme, teslim listesi, kayıp/hasar dosyaları, onarım, ilişik ve yıl akışları uçları
   görevliye kapalıdır. Masada teslimdeki kitap okutulunca "Sınıf kitaplığında."
   altında "Teslimden geri al" önerisi çıkar (görevli kipinde de; kime teslim
   edildiği yazmaz).
7. **§8.3 — ilişik listesi.** Açık iş: iade edilmemiş ödünç, geri alınmamış teslim
   (yalnız öğretmende; şube teslimi kişiye bağlı değildir ve listede ayrı "Sınıf
   Kitaplıkları" tablosunda durur) ve çözülmemiş kayıp/hasar dosyası. Sıra: son sınıf
   (kademenin son sınıfı 4 · 8 · 12; kademe seçilmemişse kimse) → okuldan ayrılan →
   diğerleri. **"Nakil gidenler" programda "okuldan ayrılan" grubudur**: ayrılmış ya da
   Ayrılış Havuzunda karar bekleyen kişi; nakil ile başka ayrılış ayrı tutulmaz.
   Toplama görünümü yalnız toplanacak kitabı olanları gösterir (yalnız dosyası olan kişi
   ilişikte vardır, toplamada yoktur). Okul no araması kör indeksle tam eşleşmedir.
   Basılı ilişik listesi kaynak adı ve okul no basmaz.
8. **E5 — "Kütüphaneden ilişiği yoktur" belgesi** yalnız açık işi olmayan kişiye, kişi
   başına bir sayfa, tek seferde en çok 150; açık işi olan seçilirse ad yazmayan, sayılı
   ret (400). Metin konum kalıbını ve Yön. Md. 18 alıntısını taşır; "karne", "diploma",
   "borç" belgede, ekranda ve kılavuzda geçmez (testli). §3'teki "Bakanlık sistemi
   kullanımda" hatırlatması F10 ayarına bağlıdır, bu fazda yoktur.
9. **§8.3 — yıl akışları.** Yıl Sonu ve Yıl Başı ekranları kayıt yazmaz; işin yapıldığı
   uçları ve ekranları kullanır, durumları kişisiz `library/year-flows/` özetinden
   okur. Yıl sonu penceresi 1 Mayıs - 30 Haziran (ders yılı daha geç biterse bitişten
   14 gün sonrasına dek); yıl başı penceresi 15 Ağustos - 31 Ekim ya da ders yılı
   başlangıcından 21 gün önce ile 42 gün sonrası. Yıl başının "e-Okul listesi bu yıl
   aktarıldı" ölçütü: son tamamlanmış aktarım ders yılı başlangıcından en çok 45 gün
   önce yapılmış olmalı. Yıl sonu pusulası kişinin BÜTÜN açık ödünçlerini taşır (E4
   biçimi), tek seferde en çok 150 kişi ("şube şube basın"); "son getirme günü"
   pusulaya yazılır, kaydedilmez. Yıl başına üyelik istek listesi ve kart basımı adımı
   konmadı (üyelik isteğe bağlıdır; istenirse beşinci, isteğe bağlı adım olur).
10. **F2 ekleri 1 — kip süreleri bağlandı.** `kip_sureleri()` kütüphanenin
    `AppConfig.ready` içinde kaydettiği sağlayıcıdan okur (bağımlılık yönü kütüphane →
    okul; `persons` kayıt defterleriyle aynı kalıp). Değer süreç içinde önbelleğe
    alınır, ayar yazılınca boşaltılır: sıcak yolda sorgu yoktur. Sınırlar 1-15 ve
    5-120 dakikadır (tek kaynak model sabitleri), boşta süresi mutlak süreyi aşamaz (DB
    kısıtı); anlamsız değer ya da okunamayan veritabanı varsayılana (3 / 30 dk) düşer.
    Alanlar Kütüphane Politikası → Yönetici Kipi Süreleri'ndedir; değişiklik bir sonraki
    işlemden geçerlidir.
11. **E6, E15 — evrak.** Teslim listesi (şubede Dayanıklı Taşınırlar Listesi işlevi —
    TMY 23/6'ya kıyasen) ve geri alma dökümü; belge no ve teslim tarihi `Delivery`'de
    tutulur, `BelgeIzi` F11'dedir. Kayıp/hasar tutanağında sorumlunun adı şifreli
    alandan çözülür; Yön. Md. 19 alıntısı ve "Bu tutanak bir ödeme ya da tahsilat belgesi
    değildir." satırı yalnız ortaöğretimde basılır.
12. **§5.10-4/5 yeniden koştu.** `kutuphane_delivery`, `kutuphane_lossdamagecase` ve
    `kutuphane_copyrepair` katalog authorizer'ında reddedilir (görünümden bile); teslim
    alan, belge no, sorumlu notu ve bedel hiçbir katalog sayfasında geçmez. Katalog
    teslimdeki nüshayı (öğretmene teslim dahil) "Sınıf kitaplığında" sayar; kayıp nüsha
    görünmez, onarımdaki "onarımda" sayılır.
13. **Açık yükümlülük ve silme.** Açık teslim ve çözülmemiş dosya kişi kayıt
    defterlerine (`apps/okul/services/persons.py`) açık yükümlülük olarak bağlandı:
    kişi silinemez, ilişik listesine girer; çözülmüş dosya yükümlülük değildir.
    **Kendisine (kapanmış da olsa) teslim yapılmış personel silinmez** — teslim satırı
    alanı PROTECT ile tutar; kapanmış teslimin bağını kullanıcının "Sil"i değil F11
    saklama taraması koparır (ileti "Okuldan ayrıldıysa “Ayrıldı olarak işaretle”
    eylemini kullanın."). Personel birleştirmede kaynağın bütün teslimleri hedefe
    taşınır (açık teslim yalnız öğretmene — madde 20). Açık teslimi olan şube silinemez
    (şube tesliminden doğan çözülmemiş dosya da — madde 19).

**Düzeltme turu (25.09.2026).** Bütünleştirme sonrası denetimin bulguları (mevzuat, veri
bütünlüğü, evrak ve arayüz mercekleri) Docker sondalarıyla yeniden doğrulandı; hepsi
gerçekti. Kök nedenden düzeltildi ve testle kilitlendi; biri (madde 18) karar olarak
korunup kullanıcıya bırakıldı, kullanıcı 25.09.2026'da karar verdi (madde 26). Düzeltme
turunun tasarımdan iki sapması — dokuzuncu çözüm durumu "Kayba dönüştü" (madde 15) ve TMY
32/3 kapısının dosya çözümündeki daraltılmış kapsamı (madde 17) — ana oturumca
**onaylandı** (25.09.2026).

14. **Öneri geri alınabilir** (bulgu: öneri fiilen geri alınamaz bir karar gibi
    işliyordu). "Kayıttan düşme önerildi" ile kapanmış KAYIP dosyasında nüsha hâlâ
    "Kayıp"sa `allowed_resolutions` yalnız "Bulundu"yu verir: öneri kalkar
    (`write_off_proposed_at` boşalır, F8/F9 kuyruğundan düşer), nüsha rafa döner, ödünç
    ya da teslim yeniden açılmaz (`loss_damage.oneri_geri_alinabilir`). "Bedelle başka
    eser alındı"da bu yol YOKTUR (Yön. Md. 19: "kaybedilenin kaydı silinerek başka eser satın
    alınır"); onay metni ve kılavuz bunu söyler, bilinen sınır (h). Nüsha asıl kayıttan
    düşülmüşse yol kapanır.
15. **Açık hasar dosyalı nüsha kaybolursa** (bulgu: kayıp bildirilemiyor, ödünç açık
    kalıp sayı sınırına ve gecikmeye sayılıyordu; tek çıkış dosyayı gerçeğe aykırı bir
    çözümle kapatmaktı). Hasar dosyası nüshayı dolaşımdan çıkarmadığı için (madde 3)
    kayıp bildirimi açık HASAR dosyasını aynı işlemde **"Kayba dönüştü"**
    (`CONVERTED_TO_LOSS`) ile kapatır ve kayıp dosyası açar; ödünç ya da teslim her
    zamanki gibi kayba dönüşür. Hasar dosyasının sorumlusu, notu ve kaydedilmiş bedeli
    kendi kaydında kalır; kaybın sorumlusu ödünçten ya da bildirimden gelir. Yeni durum
    kullanıcı seçimi değildir (servis reddeder) ve DB kısıtıyla yalnız hasarda durur;
    yayınlanmamış tek göç `0006_teslim_kayip_onarim`'a işlendi. "Açık hasar dosyalı nüsha
    ödünç ya da teslim edilmez" seçeneği madde 3'le çeliştiği için alınmadı. *(Tasarımdan
    sapma olarak ONAYLANDI — ana oturum, 25.09.2026. Madde 26'yla durum sayısı ona çıktı;
    "Kayba dönüştü" yine düğme değildir. Bedeli teslim alınmış hasar dosyası da kayba
    dönüşebilir: iki adımın kaydı o dosyada kalır.)*
16. **Kişi bağı tek kural** (bulgu: öğretmene teslimde üye seçilen dosya kayıt defterinde
    öğretmende, ilişik listesinde öğrencide görünüyordu; öğretmene E5 basılabiliyordu).
    Kural: önce üyelik, üyelik yoksa teslim alan öğretmen
    (`selectors_teslim.case_person`). `open_cases_for_person` ve
    `persons_with_open_cases` aynı kurala çekildi; kayıt defteri, ilişik listesi, E5 ve
    E6 aynı sonucu verir (tutarlılık testi `TestKisiBagiTutarliligi`). Kayıp penceresi
    teslimdeki kitapta üye seçilirse dosyanın o üyeye bağlanacağını söyler.
17. **TMY 32/3 kapsamı çözüm türüne göre** (bulgu: kapı "Onarıldı"yı ve bedel kaydını da
    kapsıyor, kapının kendi "onarım kapsam dışı" kuralıyla çelişiyordu).
    `tmy_kapisi.dosya_cozumu_kapsamda_mi(tür, çözüm)`: kayıp dosyasında iki bedel adımı
    ("Bedel belirlendi", "Bedel teslim alındı" — madde 26) dışındaki bütün çözümler, hasar
    dosyasında yalnız kayıttan düşme önerisi yazanlar kapsamdadır; `resolve_case` kapıyı
    yalnız bunlarda sorar. `ensure_open` imzası değişmedi. §14.1 F9 satırındaki "dosya
    çözümü" bu kapsamla okunur (F9 sözleşmesi sabitler). *(Daraltılmış kapsam tasarımdan
    sapma olarak ONAYLANDI — ana oturum, 25.09.2026; kapsamın son biçimi F9 sözleşmesine
    devredildi.)* **KARAR (25.09.2026) — ANA OTURUM KARARI, F9 ekleri K1 (a): kapsam bir
    kez daha daraldı.** Kayıp dosyasında kitabın bulunması ("Bulundu", "Bulundu (bedel
    teslim alınmıştı)") de kapsam DIŞINDADIR: kayıptaki kitabın rafa dönüşü taşınır
    giriş-çıkışı değildir; nüsha kayıttan düşülmediyse kayıtta zaten vardır. Kapsamda
    kalan kayıp çözümleri aynısının temini ("Aynısı temin edildi", "Bedelle aynısı alındı")
    ve kayıttan düşme önerisidir ("Kayıttan düşme önerildi", "Bedelle başka eser alındı").
    `dosya_cozumu_kapsamda_mi` ve testleri (`test_kayip_hasar.py`, `test_sayim.py`) buna
    göre güncellendi.
18. **"Bedel kaydedildi" açık iştir; karar korundu** (bulgu: kişinin ilişiği okulun satın
    almasına bağlanıyor). Madde 2'nin kararı değişmedi; sonucu madde 2'ye ve kılavuza
    açıkça yazıldı. Yön. Md. 19/1'in ikinci cümlesini okulun işi sayıp dosyayı açık tutarken
    kişiyi ilişikten ayırmak bir kullanıcı kararıdır. *(Karar verildi — 25.09.2026:
    bedel iki adıma ayrıldı; "Bedel teslim alındı"da kişi ilişikten ayrılır, dosya okul
    için açık kalır. Ayrıntı madde 26.)*
19. **Şube silme engeli dosyayı da sayar** (bulgu: şube tesliminden doğan çözülmemiş
    dosya varken şube silinebiliyor, ilişik listesi silinmiş şubeyi gösteriyordu).
    `section_delete_obstacles` üyeliksiz ve şube tesliminden doğan çözülmemiş dosyaları
    da sayar ("Bu şubenin tesliminden doğan N çözülmemiş kayıp/hasar dosyası var; önce
    dosyayı çözün."); süzgeç tek kaynaktan (`selectors_teslim.section_case_q`).
20. **Birleştirmede açık teslim yalnız öğretmene** (bulgu: açık teslim "diğer personel"e
    taşınıyor, E15 onu "Öğretmen" diye basıyordu). Kaynağın açık teslimi varsa ve hedef
    öğretmen değilse birleştirme gerekçeyle reddedilir; tek işlem olduğu için hiçbir bağ
    taşınmaz. Kapanmış teslimler türüne bakılmadan taşınır.
21. **E6 sayfa bütçesi** (bulgu: gerçek uzunluktaki veride imzalar tek başına ikinci
    sayfaya düşüyordu; test kısa yazar ve tek satırlık notla yanlış yeşil veriyordu).
    Sorumlu notunun satır sonları tutanakta boşluğa iner; ÇÖZÜM bölümü, Yön. Md. 19 alıntısı ve
    imzalar tek bölünmez kutudadır; aralıklar daraltıldı. Sayfa bütçesi testi en uzun okul
    ve kişi adı, çeviri künyeli yazar, 64 karakterlik TKYS kodu, 40 karakterlik belge no ve
    satır satır 500 karakterlik notla, ödünç ve öğretmen teslimi yolunda, ortaöğretim ve
    ilkokulda tek sayfa ister. Alan sınırındaki veride bilinen sınır (i).
22. **Geri alma dökümü belge no ile** (bulgu: döküm yalnız o anki okutma oturumundan
    basılabiliyordu; görevli kipinde ya da masada geri alınanların dökümü alınamıyordu).
    Teslim Kayıtları'nda belge no'ya tıklayınca çıkan kartta "Geri alma dökümü" bölümü
    `{document_no}` ile belgenin bütün satırlarını durumlarıyla basar (sunucu yolu F7'de
    vardı, ekrana bağlandı).
23. **Yeni Teslim okutması** (iki bulgu). Ret iletisi kitabın numarasını ve adını taşır;
    reddedilen kitaplar sonraki başarılı okutmada silinmeyen "Listeye girmeyen kitaplar"
    listesinde durur (aynı kitap listeye girince çıkar). Okutma kutusunun odak uyarısı
    açıldı (odak "Şube" seçicisindeyken okutulan kod kaybolur ve şube seçimini
    değiştirebilir); öğretmen seçilince odak kutuya döner. "Şube" seçicisinde odak
    kendiliğinden geri alınmaz: ok tuşlarıyla seçim yapan kullanıcının seçimini keserdi.
24. **Kayıp ve Hasar sayfası** (iki bulgu). Sayfa açıklaması sözlükteki "açık iş"
    terimini kullanır ("yükümlülük" F7 ekranlarında ve kılavuzda kullanıcı metnine
    girmez; test). "Çözüm" süzgeci bedel yollarını yalnız ortaöğretimde listeler; kademe
    kapısının yansıması liste yanıtının `price_options_available` alanıdır (liste boşken
    de gelir), ekran kademeyi kendisi yorumlamaz.
25. **Kitap Toplama başlığı görünür** (bulgu: kılavuz ve sözlük ekranda görünmeyen tablo
    adını kullanıyordu). "Toplanacak kitaplar" artık adımın görünür alt başlığıdır.

**Kullanıcı kararı (25.09.2026).**

26. **Yön. Md. 19 bedel adımı ikiye ayrıldı** (madde 18'in açık kararı). Ortaöğretimde kayıp ya
    da hasar dosyasının bedel yolu iki kayıttır; program tahsilat YAPMAZ, yalnız kaydeder
    (dil "bedel belirlendi", "bedel teslim alındı" — borç, ceza, tahsilat yok):
    - **"Bedel belirlendi"** (`PRICE_DETERMINED`; eski "Bedel kaydedildi"): o günkü piyasa
      bedeli ve adımın zamanı (`price_determined_at`) kaydedilir. Kişinin açık işi SÜRER:
      İlişik Listesi'nde kalır, E5 basılmaz, kişi silinemez. Bedel bu adımda yeniden
      belirlenerek düzeltilebilir; bulunma, temin ve öneri yolları açık kalır.
    - **"Bedel teslim alındı"** (`PRICE_RECEIVED`): yalnız "Bedel belirlendi"den gelinir;
      adımın zamanı (`price_received_at`) kaydedilir. Kişinin açık işi BİTER: İlişik
      Listesi'nden çıkar, "Kütüphaneden ilişiği yoktur" belgesi basılabilir, kayıt
      defterinde yükümlülük sayılmaz (şube tesliminden doğan dosyada şubenin açık işi de
      biter). Dosya **okul için AÇIK kalır** (nüsha başına tek açık dosya; Kayıp ve Hasar
      ekranının "Çözülmemiş dosyalar"ında satırın altında "Okulun açık işi") ve yalnız
      "Bedelle aynısı alındı" ya da "Bedelle başka eser alındı" ile kapanır; bu ikisi
      artık yalnız bu adımdan sonra seçilir. Adım geri alınmaz, teslim alınan bedel
      değiştirilmez. Kademe sonradan ortaöğretimden çıksa da bu iki kapanış yolu açık kalır
      (alınmış bedelin kullanımı kaydedilmeli; dosya kilitlenmez).
    - Kodda iki küme ayrıldı: `OPEN_CASE_RESOLUTIONS` (dosya açık — okulun işi) ve
      `PERSON_OPEN_RESOLUTIONS` (kişinin açık işi: "Çözüm bekliyor", "Bedel belirlendi").
      Kayıt defteri (`open_case_obligations`), `open_cases_for_person` /
      `persons_with_open_cases`, şube engeli (`open_cases_for_section`), ilişik listesi,
      E5 basılabilirliği ve yıl akışı sayıları ikinciye bakar. Serileştirici
      `is_person_open_work`, `price_determined_at` ve `price_received_at` taşır. DB
      kısıtları: bedel ile belirlendiği zaman birlikte; teslim zamanı yalnız teslim alınmış
      bedel yolunda (ve orada zorunlu; "Kayba dönüştü" hasar dosyası önceki kaydını
      taşıyabilir). Yayınlanmamış tek göç `0006_teslim_kayip_onarim`'a işlendi.
    - **TMY 32/3**: iki bedel adımı da kapıdan geçmez (bedelin belirlenmesi ve teslim
      alınması TMY'de giriş-çıkış değildir; madde 17 ile tutarlı).
    - **E6**: piyasa bedeli satırı iki adımın tarihlerini taşır ("… TL (kayıt);
      gg.aa.yyyy tarihinde belirlendi, gg.aa.yyyy tarihinde teslim alındı"; tek satır —
      sayfa bütçesi testi en uzun yolda iki adımla koşar). **E5** hükmü "çözülmemiş kayıp ya
      da hasar kaydı" yerine "kayıp ya da hasar nedeniyle kendisinden beklenen bir işlem"
      der: bedeli teslim alınmış dosya okul için açıktır ama kişinin işi değildir.
    - Testler: `TestBedelIkiAdim` (ilişik, kayıt defteri, toplu soru ve E5 tutarlılığı;
      öğretmen ve şube teslimi; kademe kapısı — ilkokul ve ortaokulda iki adım da yok; DB
      kısıtları), uç, E5 ucu, E6 ve yıl sonu uçtan uca testleri; kılavuz ve sözlük §4.12.

*Bilinen sınırlar (F7 sonunda açık).* (a) Rafta duran hasarlı nüsha için "Kayıttan
düşme önerildi" seçilse de nüsha ödünç verilebilir kalır (öneri ≠ onay, OYS'de de
böyle); ekran raftan ayırmayı önerir, asıl işlem F8 ayıklamasıdır. (b) Eski veriden
gelen, kaydı olmayan "Onarımda" nüsha "Onarımdan dön" ile rafa döner ama `CopyRepair`
kaydı oluşmaz (E9 onarım sayısına girmez). (c) Onarımcıda kaybolan kitap için ayrı yol
yoktur (önce onarımdan dönüş işlenir). (d) Görevli kipinde masa teslimdeki kitabı
sunucunun "Sınıf kitaplığında." iletisinden tanır; ileti değişirse öneri kaybolur
(daha sağlam yol: görevli yanıt alanlarına kişisiz bir teslim bayrağı). (e) Üye
bağlamı açıkken okutulan teslimdeki kitaba "Teslimden geri al" önerisi çıkmaz. (f)
"Aynısı temin edildi"den sonra gelen kitabın etiketini tek nüsha olarak yeniden basmanın
yolu yoktur (Basım Geçmişi'ndeki "Yeniden bas" bütün partiyi basar). (g) 60'tan uzun
teslim listesinde son sayfaya yalnız not ve imza düşebilir. (h) "Bedelle başka eser
alındı" ile kapanan kayıp dosyasında kitap sonradan bulunursa rafa dönüş yolu yoktur (Yön. Md.
19 bu yolda kaybedilenin kaydının silinmesini ister); nüsha F8 ayıklamasında ele alınır.
*KAPANDI (25.09.2026 kullanıcı kararı, F8 ekleri 14):* nüsha kayıttan düşülmemişse
"Bulundu (bedel teslim alınmıştı)" ile rafa döner; kayıp nüsha ayıklanmaz, kaydı sayımda
kapanır.
(i) Kayıp/hasar tutanağı alan sınırındaki veride (500 karakterlik kaynak adı ve yazar)
iki sayfa olur; ÇÖZÜM, Yön. Md. 19 alıntısı ve imzalar birlikte ikinci sayfaya geçer.

**F8 ekleri (25.09.2026).** F8'de tasarımdan bilinçli sapmalar ve tasarımda yazmayan
kararlar. Üç iş kolunda (model, servis ve uçlar — madde 1-12; evrak ve ekranlar — madde
15-20; kılavuz ve sözlük — madde 21) yapıldı, ardından bütünleştirildi; bütünleştirme
sonrası denetimin (mevzuat, veri bütünlüğü ve KVKK, arayüz mercekleri) bulguları
**düzeltme turunda** (madde 22-35) kapatıldı. Kullanıcıya sunulan dört öneri (madde 13,
14, 34, 35) **25.09.2026'da kullanıcı kararına bağlandı** ve uygulandı (F9'a bırakılan
kısımlar KARAR olarak yazıldı; açık karar kalmadı). Kod kapısı (§14.1 F8 satırı;
karşılıkları madde 3, 5, 7, 8 ve 12, düzeltme turunda 22-26) ve `bash scripts/gates.sh`
yeşildir (25.09.2026). **D7, D14 ve D15 kapandı** (§13; madde 10, 5 ve 7, 2). Her madde
atfı `docs/mevzuat/` metninden doğrulandı. E7, E8, E9 ve E16'nın gerçek yazıcıdan çıktısı
saha denemesidir (F12).

1. **§6.2 — modeller ve tek göç** (`0007_ayiklama_nadir_eser_yil_raporu`):
   `WeedingBatch` + `WeedingItem`, `RareWorksSubmission` + `RareWorksSubmissionItem`,
   `AnnualLibraryReview`. Şifreli: harcama yetkilisinin adı (`approved_by_name`) ve
   TMY komisyonu üyeleri (`tmy_commission_members` — TMY 10/1-e ve 28/1 komisyonu).
   Kalem, nadir eser satırı ve yıl sonu raporu kişisizdir.
2. **D15 — durum makinesi.** Taslak → Komisyona sunuldu → Komisyon kararı bağlandı →
   Harcama yetkilisi onayladı → Uygulandı; uygulanmamış teklif her adımda iptal edilir.
   Kalem silme yalnız taslakta (yumuşak silme). **Teklifi geri çekmek** sunulmuş,
   kararı bağlanmış ya da onaylanmış teklifi taslağa döndürür ve sonraki adımların
   bütün kayıtlarını (karar bağı, onay, şifreli adlar, imha kararı, dışarıda bırakma
   işaretleri) temizler. OYS'nin tek "onay" adımı ikiye ayrıldı: ayıklamaya Seçim ve
   Ayıklama Komisyonu karar verir (Yön. Md. 12/1), kayıttan düşmeyi ve devri harcama
   yetkilisi onaylar (TMY 10/1-e, 28/4; 24, 31). Komisyonun ayıklanmasına karar
   vermediği ve harcama yetkilisinin onaylamadığı kalem (28/2) SİLİNMEZ, gerekçesiyle
   işaretlenir — tutanak teklif edileni ve ayıklananı birlikte gösterir. Nüsha durumu
   yalnız "Uygulandı"da değişir (teklif ≠ onay; teklif sürerken kitap rafta ve ödünç
   verilebilir kalır, uygulama her kalemi yeniden denetler).
3. **E7 tablosu üç katmanda.** `models.WEEDING_PATHS` tek kaynaktır; DB kısıtı
   (`ck_weedingitem_e7_path`), servis iletisi ve `library/weeding/rules/` ucu
   ondan kurulur (ekran gerekçeyi seçince yolu buradan koyar). Yıpranma 27/1'e
   (varsayılan) ya da 28'e; bilimsel değer kaybı ve 12/1-ç 28'e; düzeye uygunsuzluk
   24/2'ye (varsayılan) ya da 31'e. **10/1-b gerekçeli kalem 28'e gidemez** iki yoldan
   kilitlidir: `LEVEL_MISMATCH` devir dışında yol almaz; 12/1-ç kaleminde uyulmayan
   ölçüt zorunludur ve 10/1-b seçilemez (`ck_weedingitem_criterion`; ileti kullanıcıyı
   "Kurumun düzeyine uygun değil" gerekçesine yönlendirir).
4. **Onay kuralları (TMY).** Harcama yetkilisinin adı ve onay tarihi zorunludur;
   tarih bugünden sonra ve komisyon kararından önce olamaz (TMY 10/1-a: VİF "dayanağını
   oluşturan belgenin tarihinden önceki bir tarihi taşıyamaz"). 28 yolunda kalem varsa
   TMY komisyonu zorunludur ve en az üç kişidir (28/1); 27/1 yolunda isteğe bağlıdır
   (TMY 10/1-e: durumu belgeleyen tutanak varsa komisyon kurulmadan harcama yetkilisi
   onaylar; Yön. Md. 12/1'in ayıklama tutanağının bu belge sayılması yorumdur ve harcama
   yetkilisinin takdiridir — düzeltme turu 27). İmha kararı yalnız 28 yolunda ve kalem
   düzeyindedir (28/5 imha tutanağı E7'de — düzeltme turu 29). Devir kaleminde devralacak kurum onaydan önce
   yazılır; komisyon "devredilsin" dedikten sonra okul bulunabileceği için kurum
   sunulmuş ve kararı bağlanmış teklifte de düzeltilir.
5. **Engeller.** Ayıklamaya yalnız RAFTAKİ nüsha konur: ödünçte, teslimde, onarımda,
   kayıp, kayıttan düşülmüş ya da devredilmiş nüsha, çözülmemiş kayıp/hasar dosyası
   olan nüsha, nadir/el yazması eser ve süren başka bir teklifteki nüsha konamaz.
   *Sapma:* OYS onarımdaki nüshayı kabul ediyordu; burada önce "Onarımdan dön"
   işlenir (açık onarım kaydı sessizce kapanmasın, E9 onarım sayısı bozulmasın).
6. **Kayıp nüsha ayıklanmaz** (hasar önerisi de — madde 34, kullanıcı kararı 25.09.2026).
   *İlk kurulum (değişti):* hasar dosyasının önerisi aday listesinin başındaydı ve kalem
   o dosyaya bağlanıyordu. *Bugün:* F7'nin kayıttan düşme önerilerinin hiçbiri aday
   değildir; KAYIP nüshanın önerisi yanıtın `lost_proposals`, HASAR dosyasının önerisi
   `damage_proposals` bölümünde gerekçesiyle gösterilir ve teklife eklenemez. Gerekçe:
   Yön. Md. 12/1'in a-ç bentleri kaybı saymaz; kaybolan taşınır TMY 27/1'le, kayıp tutanağı
   (E6) varsa komisyon kurulmadan harcama yetkilisi onayıyla düşülür (TMY 10/1-e) — bu bir
   Seçim ve Ayıklama Komisyonu kararı değildir. Kayıp nüshanın kayıttan düşülmesi
   (`WITHDRAWN_LOST`) F9 sayımının kayıp nüsha uzlaştırmasına bırakıldı (§14.1 F9
   "LOST uzlaştırma"). F9'dan önce ayrı bir "kayıp nüshanın kayıttan düşülmesi"
   teklifi istenirse F9 sözleşmesine yazılır.
7. **D14 — nadir eser.** Liste bir komisyon kararına bağlıdır (gönderimden önce; DB
   kısıtı); karar türü "Ayıklama"dır (Yön. Md. 12 "Bakım, onarım ve ayıklama" başlığı;
   ayrı bir karar türü AÇILMADI — istenirse `CommissionDecisionType`'a eklenir).
   Gönderim tarihi bugünden sonra ve karardan önce olamaz; gönderilmiş liste
   değişmez ve içindeki nüshanın nadir eser işareti kaldırılamaz
   (`catalog.ensure_rare_flag_change`). Karar bağlanmış (henüz gönderilmemiş) listedeki
   işaret de kaldırılamaz — Yön. Md. 12/2 listeyi "komisyon tarafından tespit edilen" diye
   tanımlar (düzeltme turu 23); hiçbir listede ya da kararı bağlanmamış listede olan
   işaret veri hatası olarak düzeltilebilir.
8. **E9 verisi — yıl sonu raporu.** Ders yılı başına tek rapor (DB kısıtı). Dönem:
   ders yılının başlangıcından sonraki ders yılının başlangıcına dek (yoksa bugüne ya
   da yıl sonuna) — kılavuzun takvimi ayıklamayı Ağustos'a koyar, yaz aylarındaki iş
   iki yılın arasında kaybolmasın (rapor sonraki ders yılı tanımlanmadan sonlandırılırsa
   yaz ayıklaması hiçbir rapora girmez — kural kalır, ekran uyarır: madde 35, kullanıcı
   kararı 25.09.2026). Bölümler: koleksiyon özeti, yıl
   içinde kazandırılanlar (yalnız Yön. Md. 10/5 yolları; kayıt içi girişler ayrı — düzeltme
   turu 31), ayıklanan ve devredilen (gerekçe ve TMY yoluna göre), tespitler (onarım,
   hasar, kayıp, çözümler, kayıttan düşme önerileri), kişisiz ödünç istatistiği.
   **Profil yasağı:** üye türü ve sınıf düzeyi kırılımında grupta k farklı üyeden azı
   varsa sayı gösterilmez (k = çok okunanlar eşiği, `popular_min_members`) ve toplamdan
   geri hesaplanamasın diye tamamlayıcı gizleme yapılır (düzeltme turu 30); üye bazında
   alan, şube × konu kırılımı ve adlı sıralama yoktur (kod kapısı testi sentetik adlarla
   bütün çıktıyı tarar ve türetmeyi sınar). "Raporu sonlandır" sayıları dondurur
   (yeniden basım aynı sayıları taşır); sonlandırma geri alınabilir.
9. **Bağış kararı → toplu katalog (F2 davranışı değişti).** (a) Edinim tarihi kabul
   tarihidir: verilmezse komisyon kararı ile geliş tarihinin geç olanı; verilen tarih
   karardan (TMY 10/1-a, Yön. Md. 10/3), gelişten önce ve bugünden sonra olamaz. F2'de varsayılan
   geliş tarihiydi. (b) Kabul edilen kalem katalogda zaten varsa (F3 içe aktarımının
   ölçütü: ISBN-13 + aynı ad ya da aynı ad + aynı yazar, TR katlamalı) yeni eser
   açılmaz, nüshalar o esere eklenir; şüpheli aday kendiliğinden bağlanmaz. Karar
   gövdesine `work_links` (kalem → eser; `null` = yeni eser aç), yanıta
   `linked_work_count` eklendi; kararı uygulamadan önce `library/donation-intakes/<pk>/matches/`
   eşleşmeleri gösterir (kayıt yazmaz).
10. **D7 — karar kullanımı.** Ayıklama teklifi ve nadir eserler listesi de kararı
    "kullanımda" yapar (tür değişmez, kayıt silinmez); karar serileştiricisine
    kişisiz sayılar (`usage`) eklendi.
11. **TMY 32/3 kapısı.** Uygulama `tmy_kapisi.ensure_open`'ı kayıttan düşme
    (`KAYITTAN_DUSME`) ve devir (`DEVIR`) için ayrı ayrı sorar; kapı kapalıysa
    hiçbir nüshaya dokunulmaz. Edinimin (bağış kataloglaması dahil) kapıya bağlanması
    F9'un işidir.
12. **§5.10-4/5 yeniden koştu.** Ayıklama, nadir eser ve yıl sonu raporu tabloları
    katalog authorizer'ında reddedilir; uygulanmış ayıklama (servis yoluyla) doluyken
    görünümlerin okuduğu küme değişmez; kayıttan düşülmüş ve devredilmiş nüsha
    görünümde, sayaçta ve sayfada yoktur, bütün nüshası elden çıkmış kitabın sayfası
    404'tür; onaylayan, TMY komisyonu ve devralacak kurum hiçbir sayfada geçmez. Yeni
    uçların hiçbiri görevli kipi izin listesinde değildir.

**Kullanıcıya sunulan öneriler — KULLANICI KARARI (25.09.2026): madde 13 ve 14'te öneri
kabul edildi, uygulandı.**

13. **A8: Taşınır Sayım ve Döküm Cetveli (32/9) ve "bağış kabul tutanağı". KULLANICI
    KARARI (25.09.2026): ÖNERİ KABUL.** *Karar.* (1) Program Taşınır Sayım ve Döküm
    Cetveli'ni **üretmez** (TKYS'nindir). **F9 sözleşmesi:** sayım tutanağının (E10)
    ekinde, aşağıdaki *Öneri* paragrafındaki TMY 34/1 büyüklükleri kütüphane materyali
    için nüsha sayısıyla verilir (önceki yıldan devir · yıl içinde giren — Yön. Md. 10/5 yolları
    ve sayım fazlası, programa aktarım ayrı satırda · yıl içinde çıkan · gelecek yıla
    devir = sayımda bulunan · sayım fazlası ve noksanı · ödünçteki ve teslimdeki nüshanın
    sayılışı ayrı satırda) ve ek "Bu döküm Taşınır Sayım ve Döküm Cetveli değildir; resmî
    cetvel TKYS'de düzenlenir." ibaresini taşır. *Seçenek* ("Sayım tutanağı özeti")
    seçilmedi. (2) Bağış tarafı F8'de uygulandı: komisyon kararı uygulanmış ön kayıttan
    **"Bağış değerlendirme sonucu"** basılır (`komisyon_belgeleri.donation_result_pdf`,
    uç `library/donation-intakes/<pk>/result-pdf/` — yalnız yönetici kipi, karar
    uygulanmadan 400 "Komisyon kararı uygulandıktan sonra basılır."; `shared.pdf`
    kapısından). İçerik: geliş tarihi, bağışçı (şifreli alandan, yalnız belgeye), Seçim
    ve Ayıklama Komisyonu kararının tarih ve sayısı, edinim tarihi, sonuç sayıları,
    "KABUL EDİLEN KAYNAKLAR" ve "REDDEDİLEN KAYNAKLAR" (ret gerekçesiyle) tabloları, Yön. Md.
    10/3 alıntısı, TMY 16/1 ve 13/2-c notu, "Hazırlayan — Kütüphane yöneticisi" imzası,
    TKYS dipnotu; bir kabul ve bir retle gerçek uzunlukta tek sayfa (test). Ad bilinçle
    "tutanak" değildir. Bağış ön kaydı penceresinde E16'nın altında ayrı satırdır;
    bağışın "Birim fiyat" yardımı 13/2-c'yi söyler; kılavuz TMY'de "bağış kabul
    tutanağı" olmadığını TEK olumsuz cümleyle yazar (kılavuzun yasak sözcük testi yalnız
    bu cümleye izin verir). Program VİF, Taşınır Geçici Alındısı ve değer tespit
    komisyonu tutanağı üretmez. Aşağıdaki metin kararın dayanağıdır.
    (Düzeltme turunda denetime göre düzeltildi: önceki metin Sayım Tutanağının
    sütunlarını cetvelin sayıları diye sunuyordu.)
    *Metin.* TMY 32/9: "Kayıtların sayım sonuçlarıyla uygunluğu sağlandıktan sonra
    sayım kurulu tarafından Taşınır Sayım ve Döküm Cetveli düzenlenir. Cetvel, sayım
    kurulu ile taşınır kayıt yetkilisi tarafından imzalanır." Cetvel sayım tutanağı
    ve giriş-çıkış belgeleriyle taşınır kayıt yetkilisinin yıl sonu hesabını oluşturur
    (TMY 32/9), taşınır mal yönetim hesabının parçasıdır (TMY 34/2-b) ve Kütüphane Yönetim
    Hesabı Cetveli ona dayanır (TMY 34/3-a). 10/1-ğ: cetvel "Taşınır I. Düzey Detay
    Kodunda gösterilen her bir taşınır grubu için" düzenlenir, taşınırlar II. düzey
    detay kodu düzeyinde kaydedilir; "Gelecek Yıla Devir" sütunu sayım tutanaklarının
    "Sayımda Bulunan Miktar"ına eşit olmalıdır. Yönetim hesabında "önceki yıldan
    devredilen, yılı içinde giren, çıkan ve ertesi yıla devredilen taşınırlar ile yıl
    sonu sayımında bulunan fazla ve noksanlar gösterilir" (34/1). Cetvelin biçimi Hazine
    ve Maliye Bakanlığınındır (TMY 4/1-b: "Bakanlık" Hazine ve Maliye Bakanlığıdır;
    10/2); onay taşınır bilişim sisteminde yapılabilir (10/3). Cetvelin sütun adları
    Bakanlığın örneğindedir, depodaki metinde yoktur. Sayım Tutanağının sütunları
    ("Kayıtlara Göre Ambardaki Miktar", "Ambarda Bulunan Miktar", "Fazla", "Noksan" —
    32/4, 32/6) ayrı bir belgedir ve E10'dur.
    *Öneri.* Program cetveli **üretmez**: cetvel taşınır kodu (grup) düzeyinde, biçimi
    belirlenmiş, muhasebe kaydına bağlanan bir hesap belgesidir ve TKYS'de düzenlenir;
    programın nüsha kaydı taşınır koduna eşlenmiş değildir (TKYS kodu isteğe bağlıdır;
    S8: okullar TKYS'de nüsha bazında kayıt tutmuyor). Program E10'un ekinde, taşınır
    kayıt yetkilisinin cetvele aktaracağı **34/1 büyüklüklerini** kütüphane materyali
    için nüsha sayısıyla verir: **önceki yıldan devir** (dönem başında kayıtta olan) ·
    **yıl içinde giren** (Yön. Md. 10/5 yolları ve sayım fazlası; programa aktarım ayrı
    satırda) · **yıl içinde çıkan** (kayıttan düşme, devir, sayım noksanı) · **gelecek
    yıla devir** (= sayımda bulunan, TMY 10/1-ğ) · sayım fazlası ve noksanı; ödünçteki ve
    teslimdeki nüshanın nasıl sayıldığı ayrı satırda (§9-10/11). Çıktı "Bu döküm Taşınır
    Sayım ve Döküm Cetveli değildir; resmî cetvel TKYS'de düzenlenir." ibaresini taşır
    (E11 notuyla aynı dil). *Seçenek:* cetvel iddiası hiç kurulmaz, ek yalnız "Sayım
    tutanağı özeti" adıyla E10'un sütunlarını toplar.
    *Bağış.* TMY'nin 10/1 belge listesinde **"bağış kabul tutanağı" diye bir belge
    yoktur.** TMY'nin bağış yolu: bağış teslim alındığında taşınır kayıt yetkilisi VİF
    düzenler ve bir nüshası bağışçıya verilir (16/1); değer, bağışçının belgeyle
    belirttiği değer, yoksa değer tespit komisyonunun belirlediği değerdir (TMY 13/2-c,
    13/3); muayene ve kabul hemen yapılamıyorsa Taşınır Geçici Alındısı düzenlenir,
    kabul edilmeyenlerde geri alınır (TMY 10/1-d). Yön. Md. 10/3 ve Kılavuz 2.3.3
    bağışı Seçim ve Ayıklama Komisyonunun değerlendirmesine bağlar. *Öneri:* program
    TMY belgesi (VİF, Taşınır Geçici Alındısı) üretmez; iki hazırlık çıktısı verir —
    (1) E16 bağış ön kayıt listesi (komisyona sunulur) ve (2) kararın ardından
    **"Bağış değerlendirme sonucu"** (kabul ve ret edilen kalemler, ret gerekçeleri,
    karar tarih/sayısı, edinim tarihi): taşınır kayıt yetkilisinin VİF'ine dayanak ve
    bağışçıya bilgi. "Bağış kabul tutanağı" adı kullanılmaz (TMY'de yoktur; resmî
    belge sanısı doğurur). Bağış ediniminin birim fiyatı ekranda "bağışçının
    belgesindeki değer ya da değer tespit komisyonunun belirlediği değer (TMY 13/2-c)"
    diye açıklanır; program değer tespit komisyonu tutanağı üretmez. F9 bu kararla
    başlar.
14. **F7'den devreden iki kenar durum (bulunan kitap). KULLANICI KARARI (25.09.2026):
    ÖNERİ KABUL, UYGULANDI.** *Uygulama.* Yeni çözüm `CaseResolution.FOUND_AFTER_PRICE`
    **"Bulundu (bedel teslim alınmıştı)"** (yalnız kayıp dosyasında — DB kısıtı
    `ck_lossdamagecase_found_lost`; bedel yoludur ve bedel teslim kaydını taşır —
    `PRICE_RESOLUTIONS`, `PRICE_RECEIVED_RESOLUTIONS`; göç 0007'ye eklendi, 0006'nın dört
    kısıtı yeni çözümle yeniden kuruldu). (a) "Bedel teslim alındı" adımındaki açık kayıp
    dosyasında üçüncü kapanış yoludur: nüsha "Kayıp"tan rafa döner, dosya kapanır, bedel
    ve iki adımın tarihleri kalır. (b) "Bedelle başka eser alındı" ile kapanmış kayıp
    dosyasında nüsha hâlâ "Kayıp"sa (`loss_damage.ONERIDEN_BULUNMA`) bulunma yine bu
    çözümle işlenir: öneri kalkar, nüsha rafa döner; dosyanın çözümü "Bedelle başka eser
    alındı"dan "Bulundu (bedel teslim alınmıştı)"ya geçer ("Kayıttan düşme önerildi" →
    "Bulundu" ile aynı kalıp; alınan eser kendi edinim kaydıyla katalogda kalır). Düz
    "Bulundu" bedel teslim kaydıyla bir arada duramadığı (DB kısıtı) için (b)'de de bedelli
    biçim kullanılır. İki yol da kademeden bağımsızdır (bedel alınmıştır) ve TMY 32/3
    kapısından geçer (`dosya_cozumu_kapsamda_mi`: kayıpta bedel adımları dışındaki bütün
    çözümler). Nüsha kayıttan düşülmüşse (F9, `WITHDRAWN_LOST`) dosya yolu kapalıdır; dosya
    penceresinin "Bulunan kitap" bölümü kitabın "Sayım fazlası (kayda giriş)" edinimiyle
    yeni nüsha olarak alınacağını söyler (TMY 17'ye kıyasen). Ekran (onay gövdesi, dosya
    penceresinin bilgi satırı) ve kılavuz "Teslim alınan bedelin kişiye iadesi ya da başka
    kaynak alımında kullanılması okul yönetiminin kararıdır; program para tutmaz." der.
    F7 durum makinesi, kademe kapısı, ilişik (kişinin açık işi değişmedi: yalnız "Çözüm
    bekliyor" ve "Bedel belirlendi"), E6 (durum yeni adla, bedel iki tarihiyle) ve E9
    (çözüm kırılımına kendiliğinden girer) tutarlıdır; testler
    `test_kayip_hasar.py::TestBedeldenSonraBulunma`. Aşağıdaki metin kararın dayanağıdır.
    (Düzeltme turunda denetime göre düzeltildi.) Yön. Md. 19/1: "…temin
    edilememesi hâlinde o günkü piyasa bedeli, hasara uğratan veya kaybeden kişiden
    alınır. Kaynak bedeli ile mevcudu varsa aynısı yoksa kaybedilenin kaydı silinerek
    başka eser satın alınır." Madde, bedelden sonra kitabın bulunmasını düzenlemez; iki
    durumda da teslim alınmış bir bedel vardır ve **bedelin kişiye iadesinin Yön. Md. 19'da
    dayanağı yoktur** — (a) ile (b) arasında bedel bakımından bir ayrım yapılamaz.
    (a) *"Bedel teslim alındı"da (dosya okul için açık) kitap bulunursa.* Bedelin
    alınma sebebi (kaynağın temin edilememesi) ortadan kalkmıştır. Öneri: yalnız KAYIP
    dosyasında ve bu adımdan seçilen yeni kapanış çözümü **"Bulundu (bedel teslim
    alınmıştı)"** — nüsha "Kayıp"tan rafa döner, dosya kapanır, bedel kaydı dosyada
    kalır. Kayıp nüsha TMY kaydından hiç çıkmamıştır (asıl kayıttan düşme `WITHDRAWN_LOST`
    F9'dadır — madde 6); geri dönüş yalnız dolaşım durumudur. Geri dönüşün TMY 32/3
    durdurmasına bağlanması TMY'nin değil, projenin §9-10 kararıdır.
    (b) *"Bedelle başka eser alındı" ile kapanmış dosyada kitap bulunursa (F7 bilinen
    sınır h).* Yön. Md. 19'un "kaydı silinerek" hükmü kaybı varsayar; asıl kayıttan düşme
    yapılmadan (nüsha hâlâ "Kayıp") kitap bulunursa kayıt henüz silinmemiştir. Öneri:
    "Kayıttan düşme önerildi"deki gibi **"Bulundu"** seçilebilsin — öneri kalkar, nüsha
    "Kayıp"tan rafa döner; bedelle alınan eser ayrıca kayıtta kalır. Kayıttan düşme
    yapılmışsa (F9, "Kayıp (kayıttan düşüldü)") bulunan kitap TMY 17'deki sayım fazlası
    gibi "Sayım fazlası (kayda giriş)" edinim yoluyla yeni nüsha olarak alınır; eski
    kayıt terminal kalır. Bu öneri F7 ekleri 14'teki "bu yol yoktur" kuralını değiştirir.
    İki durumda da ekran ve kılavuz aynı notu taşır: "Teslim alınan bedelin kişiye
    iadesi ya da başka kaynak alımında kullanılması okul yönetiminin kararıdır; program
    para tutmaz." Bulunan kitabı bağış gibi YENİ nüsha açarak almak (kayıttan düşülmemiş
    nüshada) önerilmez: aynı kitaba ikinci barkod ve ikinci defter kaydı açılır, eski
    kayıt "Kayıp"ta asılı kalır.

**Belge ve ekran kolu (25.09.2026).** E7, E8, E9, E16, ekranlar, kılavuz ve sözlük. Her
madde atfı `docs/mevzuat/` metninden doğrulandı; alıntılar testle depodaki metinle
karşılaştırılır (`test_komisyon_belgeleri.py`, `test_yil_raporu_belgesi.py`).

15. **E7 — ayıklama belgeleri TMY yoluna göre** (`komisyon_belgeleri.py`, ortak şablon
    `documents/komisyon_listesi.html`). Beş belge: **ayıklama teklif listesi** (kalem
    varsa her durumda); **ayıklama tutanağı** (Yön. Md. 12/1'in "bir tutanakla tespit"i; karar
    bağlandıktan sonra; komisyonun ayıklamadığı kalemler gerekçesiyle ayrı tabloda; imza
    karardaki başkan ve üyeler — şifreli alandan); **kayıttan düşme teklif listesi**
    (Kayıttan Düşme Teklif ve Onay Tutanağına ESAS HAZIRLIK: 27/1 ve 28 yolu ayrı tabloda,
    onaylanmayanlar ayrı; 28 yolunda TMY komisyonu yoksa üç boş imza satırı (28/1), yalnız
    27/1 varsa komisyonsuz onay notu (TMY 10/1-e); harcama yetkilisinin "OLUR"u onaydan önce
    boştur); **imha tutanağı** (28/5 şablonu — yalnız onaylı teklifte imha kararı ve etkin
    28 kalemi varsa; imha tarihi, yeri ve yöntemi elle yazılır); **devir listesi** (PDF +
    XLSX; 24/2 ve 31 notları; birden çok devralanda "Devralacak" sütunu). Basılabilirlik
    sunucudadır (`weeding_document_blocker`; uç `library/weeding-batches/<pk>/documents/`
    listeyi, `…/documents/<belge>/?kind=pdf|xlsx` belgeyi verir; basılamayan belge 400 +
    gerekçe). Programın çıktısına "Kayıttan Düşme Teklif ve Onay Tutanağı" adı bilinçle
    VERİLMEDİ: resmî tutanak ve VİF TKYS'dedir, dipnot bunu söyler (madde 13'teki ilke).
    "İmha" yalnız imha tutanağında geçer (testli; ekranda yalnız 28/5 kutusunda).
16. **E8, E16.** El yazması ve nadir eserler listesi: Yön. Md. 12/2 alıntısı, karar bağlanmamışsa
    boş imza satırları, gönderim tarihi ve yazı sayısı. Bağış ön kayıt listesi: Yön. Md. 10/3
    alıntısı, "Kabul / Ret" sütunu BOŞ basılır (komisyonda doldurulur); kararın sonucu bu
    listeye yazılmaz; onu karardan sonra "Bağış değerlendirme sonucu" verir (madde 13,
    kullanıcı kararı 25.09.2026). Bağışçı adı (şifreli) yalnız belgenin kendisine çözülür.
17. **E9 — resmî yazı düzeni** (`yil_raporu_belgesi.py`). Sayı ve tarih (boşsa elle
    doldurulacak yer tutucu), konu, "OKUL MÜDÜRLÜĞÜNE", beş bölüm, "Bilgilerinize arz
    ederim.", imza "Kütüphane yöneticisi" — AD BASILMAZ. Sonlandırılmamış rapor "TASLAK"
    ibaresi taşır; sonlandırılmış rapor dondurulmuş sayıları basar. Eşik altındaki grup "—".
    Kişisel veri kapısı basılı PDF metni üzerinde de koşar (sentinel adlar
    `test_yil_sonu_raporu._dolu_yil`'den; müdürün adı da rapora girmez).
18. **Sayfa bütçesi** gerçek uzunlukta veriyle (255 karakterlik okul adı, sekiz kişilik
    komisyon, çeviri künyeli yazar, 64 karakterlik TKYS kodu): tek kalemli ayıklama
    tutanağı, kayıttan düşme teklif listesi (beş kişilik komisyon + OLUR) ve imha tutanağı
    tek sayfa; nadir eser ve bağış listesi tek kalemde tek sayfa; kapanış (notlar, imzalar,
    OLUR) bölünmez; uzun listede başlık satırı her sayfada yinelenir. Yıl sonu raporu
    5.000 karakterlik tespit ve yirmi uzun adlı bölümle kapanışı son sayfada birlikte tutar.
19. **Ekranlar.** Ayıklama (`/katalog/ayiklama`, teklif `?teklif=` ile), Nadir Eserler
    (`/katalog/nadir-eserler`), Yıl Sonu Raporu (`/yil-sonu-raporu`); Katalog'un sağ üstüne
    iki bağlantı. Kural ekranda kopyalanmaz: TMY yolu `weeding/rules/`, belge düğmeleri
    `…/documents/` yanıtından. "Uygula" onayı ikinci doğrulama kutusu ister (TB18 kalıbı);
    geri çekme, iptal, gönderim ve sonlandırma onaylıdır. Yıl Sonu ekranına beşinci adım
    "Yıl Sonu Raporu" eklendi (tamam işareti `year_end.annual_review.is_finalized`'dan;
    sunucunun `steps`'i değişmedi) ve Genel Bakış'a yıl sonu penceresinde, rapor
    sonlandırılana dek "Yıl Sonu Raporu" kartı. Komisyon Kararları'nda kararı kullanan
    kayıtların sayısı (`usage`); bağış kararında "Katalogdaki karşılığı" seçimi
    (`work_links`), yeni edinim tarihi kuralının yardım metni ve E16 basımı.
20. **Belge adları cümle düzenindedir** (sözlük §2-3): "Ayıklama teklif listesi",
    "Ayıklama tutanağı", "Kayıttan düşme teklif listesi", "İmha tutanağı", "Devir listesi",
    "El yazması ve nadir eserler listesi", "Yıl sonu kütüphane raporu", "Bağış ön kayıt
    listesi", "Bağış değerlendirme sonucu" (madde 13, 25.09.2026); ekran satırları ve indirme adları bu adlardan kurulur. Kılavuzun iki yeni
    bölümü ("Ayıklama ve Nadir Eserler", "Yıl Sonu Raporu") ve sözlük §4.14 eklendi;
    kılavuzun katalog ve kayıp/hasar bölümlerindeki "sonraki sürüm" sözleri kalktı.
21. **Kılavuz ve sözlük kolu (25.09.2026).** "Ayıklama ve Nadir Eserler" bölümüne iki alt
    başlık: **"Ayıklama kayıttan düşme değildir"** (komisyon kararı ile harcama yetkilisinin
    onayı iki ayrı adım; TMY 10/1-e, 28/4) ve **"Seçim ve Ayıklama Komisyonu ve kararları"**
    (Yön. Md. 10/1'in ilk iki cümlesi; bileşim yalnız Yön. Md. 4/1-ı'ya gönderilir, çünkü bentteki bir
    sözcük kılavuzun kalıntı taramasına takılır; üç karar türü ve neye bağlandıkları; bağış
    kararı ve toplu kataloglama özetle — adımlar Katalog bölümünde; "kataloglama taşınır kaydı
    değildir", TMY 16/1; hurdaya ayırmayı değerlendiren 28/1 komisyonu Seçim ve Ayıklama
    Komisyonu değildir). TMY yolları sade dille ve fıkra atfıyla anlatılır (27/1 · 5/8 · 27/3,
    28/1 · 28/4, 24 · 24/2 · 31); "Ayıklanan kitap kendiliğinden imha edilmez" cümlesi 28/5
    bağlamındadır. Nadir eserler dört adımda, ekrandaki adlarla. Yıl Sonu Raporu'na Uygulama
    Kılavuzu 2.4 alıntısı ve kişisel veri cümlesi. Kayıp nüshanın kaydını sayım kapatır (madde
    6); sayım ekranı henüz olmadığı için kılavuzun iki cümlesi "sonraki bir sürümde gelecek"
    der. Sözlük §1'e üç satır (harcama yetkilisi ve TMY komisyonu · el yazması ve nadir eser ·
    yıl sonu kütüphane raporu), komisyon satırına başkanlık ve alan adları, §5'e iki madde.
    Kılavuzun alıntıları ve alıntısız atıflarının dayandığı ifadeler **atıf yapılan fıkranın
    metninde** sınanır (`test_ayiklama_kilavuz_metinleri.py`); kılavuzun başka hiçbir bölümü
    "imha" demez (testli). Atıf haritası `docs/mevzuat/BENIOKU.md` §3 güncellendi.

**Düzeltme turu (25.09.2026).** Bütünleştirme sonrası denetimin bulguları ana oturumca
(kullanıcı adına) iletildi; her biri yeniden doğrulandı (denetimin sondaları düzeltmeden
sonra yeniden koşturuldu: bozukluğu doğrulayan sondaların hepsi artık düşer). Kök
nedenden düzeltildi ve kilitleyen test eklendi; tasarım kararı gerektirenler öneri olarak
yazıldı (madde 34-35).

22. **Silme yolu F8 ilişkilerini sayıyor** (`catalog.delete_copy`). Genel Müdürlüğe
    bildirilmiş nadir eser ve onaylı teklifteki nüsha "yanlış açılmış kayıt" yoluyla
    yumuşak silinebiliyordu (kayıttan düşme yapılmadan defterden ve E9'dan düşüyor,
    uygulama "Nüsha bulunamadı" diye duruyordu). Artık bir ayıklama teklifine (süren,
    uygulanmış ya da iptal edilmiş) ya da canlı bir nadir eserler listesine girmiş nüsha
    silinemez; taslaktaki kalem ve hazırlanan listedeki satır önce çıkarılır. Test:
    `test_ayiklama.py::TestTeklifKaydininKorunmasi`, `test_nadir_eser.py::test_listedeki_nadir_eser_silinemez`.
23. **Komisyonca tespit edilen nadir eserin işareti kilitli** (madde 7). Kararı bağlanmış
    taslak listedeki nüshanın işareti kaldırılıp nüsha ayıklanabiliyordu. Kilit gönderilmiş
    VE kararı bağlanmış listeyi kapsar; yol listeden çıkarmaktır (listede görünen,
    bilinçli adım). `selectors_ayiklama.decided_rare_items_for_copy`.
24. **Kullanımdaki kararın tarihi, ona dayanan kaydın tarihinden sonraya alınamaz**
    (`commissions.update_commission_decision`, D7'nin tarih yüzü). "Karardan önce olamaz"
    kuralı (onay, gönderim, bağış edinimi — TMY 10/1-a) yalnız bağlı kayıt yazılırken
    sınanıyordu; kararın tarihi sonradan ileri alınınca geriye dönük bozuluyordu. Tarih
    ileri alınırken onaylanmış/uygulanmış teklifin onay tarihi, gönderilmiş listenin
    gönderim tarihi ve bağış ediniminin tarihi yeniden sınanır; geri almak ve sayıyı
    düzeltmek serbesttir (kararın sayısı ve adları kilitlenmedi: yazım hatası
    düzeltilebilmeli; imzalı kâğıt zaten vardır). Aynı kuralın öbür yüzü: bağış ediniminin
    tarihi elle karardan önceye çekilemez (`catalog.update_acquisition`).
25. **Geri çekilen teklife aynı karar yalnız kapsamındaki kalemlerle bağlanır** (D15).
    Devir için verilmiş karar, gerekçesi değiştirilen kaleme yeniden bağlanıp kalem
    hurdaya ayrılabiliyordu. Geri çekmede kararın ayıklanmasına karar verdiği kalemlerin
    kişisiz izi ([nüsha, gerekçe, ölçüt, TMY yolu]) saklanır (`WeedingBatch.withdrawn_decision`,
    `withdrawn_items`); aynı karar yeniden bağlanırken kalemler bu izin içinde kalmalıdır.
    Alt küme (teklifi bölmek) ve devralacak kurum düzeltmesi serbesttir; yeni kalem,
    değişen gerekçe ya da yol ve komisyonun ayıklamadığı kalem yeni karar ister. Program
    kararın içeriğini bilemez; aynı kararın BAŞKA bir teklife bağlanması denetlenmez.
26. **Süren teklifte nadir eser.** Teklif sürerken nadir işaretlenen nüsha ancak onayda
    yakalanıyordu. Artık komisyon kararı bağlanırken de reddedilir (komisyon kalemi
    "ayıklanmasına karar vermedi" diye işaretler); kalem yanıtı `copy_is_rare` taşır ve
    tabloda "Nadir eser — ayıklanamaz" rozeti çıkar. Engelin tam listesi (ödünç vb.)
    kalem yanıtına eklenmedi: teklif sürerken kitap ödünç verilebilir (madde 2).
27. **10/1-e yorumu takdir olarak yazılır** (madde 4, §10 E7 sapma notu). Kayıttan düşme
    teklif listesinin notu "onaylanabilir … bu belge sayılıp sayılmayacağını harcama
    yetkilisi değerlendirir" der; ekran, kılavuz ve sözlük aynı dilde.
28. **Mevzuata metinde olmayan hüküm yüklenmez.** Yön. Md. 12/1 devri 10/1-b için ister;
    düzeye uygunsuzluğun (Yön. 12/1-c) devre bağlanması ve devrin "yalnız" bu gerekçeyle
    yapılması programındır (iletiler, yardım metni ve teklif listesi notu böyle der; belge
    gerekçesi "(Yön. Md. 12/1-c; 10/1-b)"). Yön. Md. 12/2 ayıklama yasağı koymaz ("…ayıklanamaz;
    listesi Genel Müdürlüğe gönderilir (Yön. Md. 12/2)"). Bağışın "kabulü" Kılavuz 2.3.3'tür,
    10/3 "değerlendirilir" der. 10/4 okul kütüphanelerini bağlar ("hiçbir kütüphanede"
    kalktı). Genel Bakış kartı Kılavuz 2.4'ün cümlesini Yön. Md. 12/1'e atfediyordu; kart artık
    Yön. Md. 12/1'in söylediğini yazar. İletilerdeki ayar sekmesi adı "Ders Yılları" (sözlük §4.3).
29. **Hurdaya ayırma: imha kalem düzeyinde, 28/8, işin uzmanı.** İmha kararı teklif
    düzeyinde tek bayraktı; bütün 28 kalemleri İmha tutanağına giriyordu. `WeedingItem.destruction_decided`
    (DB kısıtı: yalnız 28 yolunda) ve onayda `destruction_items` (verilmezse onaylanan
    bütün 28 kalemleri; ekranda "İmha kararının kapsadığı kalemler" listesi); İmha
    tutanağı yalnız bu kalemleri basar, geri çekme işaretleri temizler. Kılavuz 28/8'i
    (ekonomik değeri olan hurda — 7330 sayılı Kanun) anar. 28/1'in "biri işin uzmanı"
    şartı: işin uzmanı "Komisyon üyeleri"nin ilk satırına yazılır ve belgede
    "Komisyon üyesi (işin uzmanı)" diye basılır (boş imza satırlarında da ilk satır).
30. **E9 tamamlayıcı gizleme** (madde 8; CLAUDE.md §2-5). Eşik altındaki grup basılan
    toplamdan çıkarılarak bulunabiliyordu (ör. toplam − öğrenci = tek öğretmenin ödünç
    sayısı). `selectors_yil_raporu._gizlenenler` iki eşitliği (toplam = türler; öğrenci =
    sınıf düzeyleri + düzeysiz öğrenciler) korur: türetilebilen her gizli toplam ya sıfır
    ya da en az k farklı üyeye aittir; eksik kalırsa farklı üyesi en az olan görünür
    hücre de gizlenir. Farklı üye sayıları veritabanında sayılır, kimlik Python'a gelmez.
    Rapor anındaki aktif üye sayısı da k'nın altında "—". Şema sürümü 2 (*aktif üye
    gizlemesi F10 ekleri K1 kararıyla — 27.09.2026 — kaldırıldı, şema 3*). Türetme testi:
    `test_yil_sonu_raporu.py::TestTamamlayiciGizleme`. Küçük bir okulda bu, kırılımın
    tamamen "—" olması demektir; bilinçlidir.
31. **E9 "kazandırılan" yalnız Yön. Md. 10/5 yolları.** Mevcut koleksiyonun programa aktarımı
    (programın ilk yılında binlerce nüsha) "yıl içinde kazandırılan" diye raporlanıyordu.
    Toplam ve eser sayısı dört yoldan; programa aktarım ve sayım fazlası ayrı alt başlıkta
    ("Kayıt içi girişler (kazandırılan sayılmaz)"), ekranda "Kayıt içi giriş" kartı.
32. **Ekran ve belge kusurları.** Yıl Sonu Raporu'nda kaydedilmemiş "Tespit edilen
    hususlar" "Raporu sonlandır" ile sessizce kayboluyordu: kaydedilmemiş değişiklik önce
    kaydedilir, onay penceresi bunu ve raporun dönemini yazar, belge satırı kaydedilmemiş
    değişikliğin belgeye girmediğini söyler. Devir listesi XLSX'inde başlık biçimi boş
    satıra, bölme başlığın üstüne düşüyordu (openpyxl boş `append` hücre açmaz):
    başlık satırı eklendikten sonra okunur, test biçimi ve bölmeyi sınar. Kurumu
    yazılmamış devir kaleminde "Devralan — —" basılıyordu: künye "Yazılmadı", imza
    "Devralan okul ya da kurum". "TMY yolu" seçicisinin yer tutucusu "Seçin" (sözlük §3),
    yönlendirme yardım metninde.
33. **Hasar dosyasından gelen kalem belgede ayrılır — madde 34 kararıyla TEMİZLENDİ.**
    Kayıttan düşme teklif listesi hasar önerisinden gelen kalemi "Aşırı kullanımdan
    yıpranmış (Yön. Md. 12/1-a)" ve 5/8'in "olağan yıpranmada sorumluluk aranmaz" cümlesiyle
    basıyordu; hasar olağan yıpranma değildir. Ara düzeltme ("— hasar dosyasından"
    işareti, o kalem varken 5/8'in basılmaması, dayanağa Kayıp/hasar tutanağı) madde 34'ün
    (a) kararıyla gereksiz kaldı ve kaldırıldı (25.09.2026): hasar önerisi artık teklife
    girmez, kalemin kayıp/hasar dosyası bağı (`WeedingItem.loss_damage_case`, göç 0007'de)
    kalktı; aday ucunun `proposals` süzgeci, `write_off_proposed` alanları ve ekrandaki
    "Kayıttan düşme önerisi" rozeti de kalktı. Kalan: 27/1 paragrafı TMY 27/1'in lafzıyla
    ("yıpranma, kırılma veya bozulma gibi nedenlerle") yazılır ve 27/3 ile 5/8'i basar.

**Kullanıcıya sunulan öneriler — düzeltme turu — KULLANICI KARARI (25.09.2026).**

34. **Hasar dosyasının kayıttan düşme önerisi ayıklamada mı? KULLANICI KARARI
    (25.09.2026): SEÇENEK (a), UYGULANDI.** *Karar.* Hasar önerileri ayıklama adaylarından
    çıkarılır: kayıp önerileri gibi aday ucunun ayrı bölümünde (`damage_proposals`;
    `selectors_ayiklama.damage_write_off_proposals` — nüsha rafta, ödünçte, teslimde ya da
    onarımda olabilir) gerekçesiyle gösterilir ve teklife eklenemez (ileti
    `weeding.DAMAGE_PROPOSAL_MESSAGE`: "Hasar dosyasında kayıttan düşme önerilen nüsha
    ayıklamaya konmaz (Yön. Md. 12/1 gerekçelerinden değildir); sayımda kayıttan düşülür.").
    Engel yalnız EKLEMEDEDİR: teklif sürerken yazılan hasar önerisi komisyonun Yön. Md. 12/1
    gerekçesiyle verdiği kararı düşürmez (uygulanırsa nüsha ayıklamayla çıkar). Ekranda
    "Kalem ekle" penceresinin altında iki bilgi kutusu ("Kayıp nüshaların kayıttan düşme
    önerileri", "Hasar dosyalarının kayıttan düşme önerileri"). **F9 sözleşmesi:** kayıp
    ve hasar dosyasının kayıttan düşme önerisi sayımda **TMY 27/1 ve 10/1-e yolundan,
    kayıp/hasar tutanağıyla (E6), komisyonsuz — harcama yetkilisinin onayıyla** düşülür
    (kayıpta `WITHDRAWN_LOST`; hasarda F9 uygun terminal durumu belirler). Madde 33'ün ara
    belge düzeltmesi temizlendi. Aşağıdaki metin kararın dayanağıdır. Yön. Md. 12/1-a
    "aşırı kullanımdan dolayı yıpranan" der; bir kişinin hasara uğrattığı kaynak (Yön. Md. 19)
    ayrı bir olgudur ve Yön. Md. 12/1'in bentlerinde hasar yoktur. Madde 6'nın kayıp için kurduğu
    gerekçe (a-ç bentleri kaybı saymaz; kayıp tutanağıyla 10/1-e'nin komisyonsuz onayı)
    hasara da uyar. *(a)* Hasar önerisi kayıptaki gibi ayıklama dışında tutulur ve TMY
    27/1 + 10/1-e yolundan (E6 Kayıp/hasar tutanağıyla komisyonsuz onay) F9 ile birlikte
    düşülür; aday listesindeki "Kayıttan düşme önerisi" hasar kalemleri ayrı bölüme geçer
    (F7 ekleri (a) ve bu belgenin madde 6'sı birlikte güncellenir). *(b)* Ayıklamada kalır;
    hasar kaleminde belge gerekçeyi "Hasar — Kayıp/hasar tutanağı (Yön. Md. 19)" diye basar
    (Yön. Md. 12/1 bendi yerine), 5/8'i basmaz, 27/3'ü korur ve dayanağa tutanağı ekler — madde
    33 bunun belge kısmını zaten yapar. *Öneri:* (a) — kayıp ve hasar aynı TMY yolundan
    düşülür, Seçim ve Ayıklama Komisyonuna mevzuatta olmayan bir gerekçe sunulmaz.
35. **Yaz ayıklaması ve raporun dönemi. KULLANICI KARARI (25.09.2026): SEÇENEK (a) —
    bugünkü kural KALIR.** *Karar.* Dönem kuralı değişmez (`selectors_yil_raporu.report_period`);
    onay penceresi dönemi yazar, kılavuz düzeltildi ve Yıl Sonu Raporu ekranı her zaman
    şu uyarıyı gösterir (`YilSonuRaporuPage.YAZ_DONEMI_UYARISI`): "Raporu yeni ders yılı
    tanımlandıktan sonra sonlandırmanız önerilir; Haziran'da sonlandırırsanız yaz
    aylarındaki işler (ör. Ağustos'taki ayıklama) bu rapora girmez. Gerekirse
    sonlandırmayı geri alıp yeni ders yılı tanımlandıktan sonra yeniden sonlandırın."
    Kılavuz uyarının ilk iki cümlesini birebir yazar (testli). Öneri (b) seçilmedi.
    Aşağıdaki metin kararın dayanağıdır. Dönem ders yılının başından sonraki
    ders yılının başına dektir; sonraki ders yılı tanımlanmadan (Haziran'da) sonlandırılan
    rapor ders yılı sonunda kapanır ve Ağustos ayıklaması hiçbir sonlandırılmış rapora
    girmez (sonraki yılın dönemi Eylül'de başlar). Ekranlar (Yıl Sonu 5. adımı, Genel
    Bakış kartı) sonlandırmayı Haziran'a yönlendirir. Düzeltme turunda kılavuz gerçeğe
    çekildi ("yeni ders yılı tanımlandıktan sonra sonlandırın ya da geri alıp yeniden
    sonlandırın") ve onay penceresi dönemi yazar. *(a)* Bu kalır; ekran da aynı uyarıyı
    verir. *(b)* Dönem sınırı değişir: bir yılın dönemi önceki ders yılının bitişinden
    sonraki günden başlar (Haziran'da sonlandırılan rapor eksiksizdir, yaz işi sonraki
    yılın raporuna girer). *Öneri:* (b) — okul müdürlüğüne yazı Haziran'da gider;
    rapora sonradan dönmeyi gerektirmeyen dönem kuralı daha güvenlidir.

**F9 ekleri (25.09.2026).** F9'da tasarımdan bilinçli sapmalar ve tasarımda yazmayan
kararlar. Üç iş kolunda (çekirdek: model, servis, kapılar ve uçlar — madde 1-12; belge ve
ekranlar — madde 13-18; kılavuz ve sözlük — madde 19-20) yapıldı, ardından bütünleştirildi
(madde 21-23) ve denetimden sonra bir düzeltme turundan geçti (madde 28-43). Kararına
sunulan öneriler (madde 24-27 ve K1-K7) **25.09.2026'da karara bağlandı ve uygulandı**:
madde 24-27 KULLANICI KARARI, K1-K7 ANA OTURUM KARARI (öneriler kabul); her maddede
"KARAR (25.09.2026)" satırı, uygulamanın ayrıntısı karar turunda (madde 44-52). Bu bölümde
KARAR BEKLEYEN madde kalmadı. Kod kapısı (§14.1 F9 satırı; kapının bütün maddelerini tek
sentetik sayımda sırayla geçen kalıcı test madde 21) ve `bash scripts/gates.sh` yeşildir
(25.09.2026; karar turundan sonra ilgili testler, tam backend `pytest`, ruff, mypy,
`makemigrations --check` ve ön yüz denetimleri yeniden koşuldu — madde 52). **D1'in
F9 kısmı, D4, D16, D17 ve D18 kapandı** (§13; madde 3, 4, 7, 5 ve 9 ile 30, 4). Her madde atfı
`docs/mevzuat/` metninden doğrulandı (atıf haritası `docs/mevzuat/BENIOKU.md` §3.2). E10'un
gerçek yazıcıdan çıktısı ve sayım gününün kendisi saha denemesidir (F12).

1. **§6.2 — modeller ve tek göç** (`0008_sayim`): `StockTake` + `StockTakeItem`. Şifreli:
   sayım kurulunun başkanı, taşınır kayıt yetkilisi, kurul üyeleri, durduran harcama
   yetkilisi (`tmy_stop_by_name`) ve onaylayan harcama yetkilisi (`approved_by_name`).
   Kalem kişisizdir: ödünç alanın, teslim alanın ve kayıp/hasar dosyası kişisinin kimliği
   hiçbir sayım verisine girmez. Yeni terminal nüsha durumu **"Hasar (kayıttan düşüldü)"**
   (`WITHDRAWN_DAMAGED` — F8 ekleri 34'teki "hasarda F9 uygun terminal durumu belirler").
   Aynı anda tek canlı sayım (taslak dahil): `open_slot` + kısmi teklik kısıtı.
2. **Durum makinesi.** Taslak → Sürüyor → Tamamlandı → Onaylandı | İptal edildi. OYS'nin iki
   turlu durumu "Sürüyor"un içinde tur sayacı oldu (`round`; ekranda "İkinci sayım"
   rozeti). Seçenekler, kurul ve kurulun seçimi YALNIZ taslakta değişir. Kurul (32/2):
   başkan (harcama yetkilisi ya da görevlendirdiği kişi), taşınır kayıt yetkilisi ve en az
   üç FARKLI kişi. Bütün işlemler yalnız yönetici kipindedir (`require_admin_mode`); şifreli
   ada yazan uçlar parola kurulmadan 409 döner.
3. **D1 — atıflar metinden.** Noksanın düşüm teklifi **32/7** (OYS 32/6 diyordu; 32/6 ikinci
   sayımdır), ödünçteki ve teslimdeki nüsha **32/5** (OYS 32/4), sayım fazlasının girişi
   **TMY 17/1** ve 32/7. `StockTakeWriteOffPath` iki yolu adıyla taşır: "Sayım noksanı (TMY
   32/7)" ve "Kullanılmaz hâle gelme — hasar (TMY 27/1, 10/1-e)". D1'in 10/1-m → 34/2-c +
   34/3-a kısmı E11'indir (F10).
4. **İki AYRI seçenek (§9-10; D4, D18).** *TMY 32/3 durdurması* isteğe bağlıdır; seçildiyse
   kurulun talep tarihi, durduran harcama yetkilisinin adı ve durdurma tarihi zorunludur
   (durdurma talepten önce, ikisi bugünden sonra olamaz). `tmy_kapisi.ensure_open` doldu:
   **edinim ve yeni nüsha** (`EDINIM` — edinim partisi, tek ve çoklu nüsha, bağış
   kataloglaması, boş etiket bağlama; içe aktarımın önizlemesi ve uygulaması satır düzeyinde
   değil BAŞTA reddedilir), **kayıttan düşme** ve **devir** (ayıklama "Uygula"), **kayıp
   bildirimi** ve **kayıp/hasar dosyası çözümü** (D4) — çözümün kapsamı F7 ekleri 17'dir
   (`dosya_cozumu_kapsamda_mi`: kayıpta bulunma ve bedel adımları dışındaki çözümler —
   bulunma K1 kararıyla çıktı —, hasarda yalnız kayıttan düşme önerisi). Ret 400, kod
   `tmy_32_3_durdurmasi`. Programa aktarım ("Mevcut koleksiyon (programa aktarım)" yolu)
   da durur ama iletisi TMY'ye dayanmaz ve kodu `sayim_programa_aktarim`'dır (K4). *Sayım
   için hizmet arası* okul kararıdır, TMY'ye dayandırılmaz (tutanakta dayanağı "Okul kararı
   (TMY 32/3 ikinci cümle: sayımda önlem almak kurulun görevidir)"); yeni ödüncü
   (`circulation.checkout`) ve yeni teslimi (`deliveries.deliver`, teslim ön denetimi —
   madde 27 KARAR) durdurur — ret kodu `sayim_hizmet_arasi`, üyeye ve nüshaya bakılmadan
   (ret sırası bir şey ele vermez). **İade ve geri alma hiçbir durumda durmaz** (Yön.
   23/1-c; ödünç TMY'de giriş-çıkış değildir — 13/1, 23/4). Taslakta kilit yoktur. Sözlük:
   "sayım kilidi" ve "dondurma" hiçbir metinde ve kodda yok.
5. **D17 — kilitler onaya dek.** Seçilen kilitler "Sürüyor" ve "Tamamlandı"da sürer
   (`LOCKING_STOCKTAKE_STATUSES`), onayla ya da iptalle kalkar. Onay kilitleri İLK iş olarak
   kaldırır, sonra sayımın kendi çıkışını (32/7, 27/1) ve girişini (TMY 17) işler.
6. **Anlık görüntü** başlatmada alınır: kayıtlı her nüsha (kayıttan düşülmüş, devredilmiş
   ve silinmiş hariç) beklenen durumu, teslim türü, bölümü ve sınıf kitaplığıyla bir kalem
   olur. Sayım sırasındaki değişiklikler kalemi değiştirmez; sayım başladıktan sonra kayda
   giren nüsha kapsam dışıdır; sayım sırasında kayıttan çıkan nüsha "Sayım sırasında
   kayıttan çıktı" olur (ne bulunan ne noksan). Süren sayımda sayılan nüsha ve sayım fazlası
   olarak açılan nüsha silinmez.
7. **D16 ve okutma kuyruğu.** Sayım fazlasının okutulan kodu yalnız
   `StockTakeItem.surplus_barcode`'dadır, hiçbir nüsha alanına yazılmaz; kayda alınan fazla
   yeni numara alır (numara asla yeniden kullanılmaz), yalnız hiçbir kitaba bağlanmamış boş
   etiket kendi numarasıyla bağlanır. Tek istekte en çok 200 kod; her kod ayrı sonuç
   (kararlı kodlar `bulundu`, `zaten_okutuldu`, `fazla`, `fazla_tekrar`, `kapsam_disi`,
   `gecersiz`); aynı kodu ikinci kez okutmak zararsızdır. ISBN ve üye kartı reddedilir ve
   yazılmaz (kart numarası kişiye bağlanabilir). Etiketsiz kitap elle fazla olarak eklenir.
8. **Kurulun seçimi (§9-11, AT-1).** Ödünçteki nüsha: "Sayımdan önce toplanır" ya da "Kayda
   göre alınır" (32/5'e kıyasen; 23/4). Sınıf kitaplığına teslim: "Yerinde sayılır" (32/5
   birinci cümleye kıyasen; teslim listesi Dayanıklı Taşınırlar Listesi işlevini görür —
   23/6'ya kıyasen) ya da toplanır; toplanamayan yerinde aranır (K3 KARAR: "Kayda göre
   alınır" kalktı). Öğretmene teslim: toplanır ya da kayda göre (Taşınır Teslim Belgesi
   düzenlendiyse 32/5 ikinci cümle, düzenlenmediyse 32/5'e kıyasen — 23/4). Onarımdaki
   nüsha: "Sayımdan önce geri alınır" ya da "Kayda göre alınır — onarımda" (K2 KARAR;
   sayım kurulunun kararı, TMY'de doğrudan hüküm yok). Açık ödünçteki, öğretmendeki ya da
   onarımdaki nüsha noksan SAYILMAZ, kayda göre alınır (toplanamadıysa işaretli); sınıf
   kitaplığında bulunmayan nüsha noksandır, düşülürse açık teslimi "Kayba dönüştü" ile
   kapanır. Sayım sırasında kütüphaneye dönen nüsha (iade, teslimden geri alma, kayıp
   dosyasında bulunma ya da aynısının temini, sayım başladıktan SONRA onarımdan dönüş —
   madde 28, 29) o turda "bulundu" sayılır.
9. **Tamamla (32/6) ve onay (D17).** İlk turda noksan varsa sayım ikinci tura geçer; ikinci
   turun sonunda sonuçlar kesinleşir. Onay TEK işlemdir: harcama yetkilisinin adı ve onay
   tarihi zorunlu; tarih tamamlanma gününden önce ve bugünden sonra olamaz (TMY 10/1-a: VİF
   dayanağından önceki tarihi taşıyamaz). Her noksan kalem onayda YENİDEN sınıflanır:
   durumu değişmiş (kütüphaneye dönmüş, ödünç verilmiş, kayıttan çıkmış) kalem düşülmez,
   "Onayda durumu değişmişti — düşülmedi" ve "Onayda durumu: …" notuyla kalır. Harcama
   yetkilisinin onaylamadığı noksan ya da hasar kalemi gerekçesiyle "Onaylanmadı" olur ve
   kayıtta kalır. Düşülecek nüshanın durumu arada değiştiyse bütün onay geri sarılır.
10. **Kayıp ve hasar (F8 ekleri 34).** Kayıptaki nüsha bulunmazsa 32/7 ile düşülür ("Kayıp
    (kayıttan düşüldü)"); kayıp dosyası AÇIK kalır (Yön. Md. 19 yükümlülüğü TMY çıkışından
    bağımsızdır), bulunma yolları kalkar, temin ve bedel yolları açık kalır ve eski kayda
    dokunmaz. Kayıp önerisi noksanla bağlanır; düşüldükten sonra öneri geri alınamaz. Hasar
    önerisi: sayımda bulunan (rafta ya da onarımda, açık ödünç ya da teslim yok) nüsha
    onayda 27/1 + 10/1-e yolundan komisyonsuz düşülür ("Hasar (kayıttan düşüldü)"; açık
    onarım kaydı kapanır); onayda ödünçteyse düşülmez. **LOST uzlaştırma:** kayıpta görünüp
    okutulan nüshanın dosyası onayda "Bulundu" ile kapanır, nüsha rafa döner (onay sonucu
    "Kayıp kaydı kapandı"); kayıp bildirimi okutmadan SONRA yapılmışsa uzlaştırma yapılmaz.
11. **Sayım fazlası (TMY 17/1).** Kurul fazla için ya kayda alınacağı eseri seçer ya da
    gerekçesiyle "Kayda alınmayacak" der; çözülmemiş fazla onayı durdurur. Kayda
    alınacaklar onayda tek "Sayım fazlası (kayda giriş)" edinimiyle, onay tarihiyle girer.
    Kayıttan düşülmüş ya da silinmiş eski kaydın bölümü ve işaretleri taşınır, numarası
    taşınmaz; kayda alınan süreli yayın ciltli sayılır (15/4). Birim fiyatı program yazmaz.
12. **Uçlar** (`library/stocktakes/…`, 15 desen: liste ve oluşturma, durum, ayrıntı,
    başlat, okut, kalemler, kalem, fazla, ilerleme, tamamla, onay, iptal, TMY 34/1, belge
    listesi, belge). Görevli kipi izin listesinde **yalnız okutma** vardır (madde 24 KARAR;
    yanıt daralır); öbür 14 desen kapalıdır. Kalem ve liste yanıtları kişi alanı taşımaz; serializer alan
    listeleri anlık görüntüyle sınanır (T13). Durum ucu Genel Bakış kartını, masa şeridini ve
    bantları besler. Ağ Kataloğu sayım tablolarını okumaz; sayımla düşülen nüsha katalogda
    görünmez (§5.10-4/5 yeniden koştu).
13. **E10 — Sayım tutanağı (PDF + XLSX).** Taslakta ve iptal edilmiş sayımda basılmaz;
    sürerken "TASLAK" ibaresiyle ara döküm, tamamlanınca imzaya (OLUR boş), onaydan sonra
    onayla. Tablolar: sayım sonuçları · sayım sırasındaki seçenekler (TMY 32/3 durdurması,
    sayım için hizmet arası ve iade **üç ayrı satırda**; seçilmeyen de satırda durur) ·
    ödünçteki ve teslimdeki nüshalar için kurulun seçimi ve dayanağı (kişisiz, sayıyla) ·
    bölümlere göre · 32/7 noksan düşüm teklifi · 27/1 hasar teklifi · kayıpta görünüp
    bulunanlar · sayım fazlası (17/1 alıntısıyla) · onaydan sonra onaylanmayanlar ve onayda
    durumu değişenler. "Kayıp/hasar tutanağı" sütunu kalemi dosyaya tespit tarihiyle bağlar.
    İmzalar SAYIM KURULU ve OLUR; dipnot resmî Sayım Tutanağı, Kayıttan Düşme Teklif ve Onay
    Tutanağı ve VİF'in TKYS'de düzenlendiğini söyler. **Ödünç alanın ve teslim alanın
    kimliği YOK** (TMY 10/1-g, 32/8) — sentetik adla PDF ve Excel taraması. Kurul ve harcama
    yetkilisinin adları şifreli alandan yalnız belgeye çözülür. Excel sayfaları: Sayım
    tutanağı · Kalemler · Cetvele aktarılacak sayılar.
14. **A8 eki (F8 ekleri 13).** Yeni sayfada "EK: TAŞINIR SAYIM VE DÖKÜM CETVELİNE AKTARILACAK
    SAYILAR": 34/1 alıntısı; önceki yıldan devir, yıl içinde giren (10/5 yolları ve sayım
    fazlası; programa aktarım ayrı satırda — taşınır girişi değildir), yıl içinde çıkan
    (ayıklama, sayım noksanı, kayıp, hasar, devir), kayda göre yıl sonu, **gelecek yıla
    devir = sayımda bulunan miktar** (TMY 10/1-ğ), fark, fazla ve noksan; "Bu döküm Taşınır Sayım
    ve Döküm Cetveli değildir; resmî cetvel TKYS'de düzenlenir." Çıkışın tarihi kayıttan
    düşmeyi onaylayan harcama yetkilisinin onay tarihidir. Sayım sürerken gelecek yıla devir
    "Sayım tamamlanınca yazılır". Fark satırı: madde 25 (KARAR: gelecek yıla devirden onayda
    27/1 ile düşülenler çıkarılır, ayrı satırda gösterilir).
15. **Sayfa bütçesi (CLAUDE.md §3).** Kapanış (notlar, kurul imzaları, OLUR, dipnot) bölünmez
    kutudur (F8 şablonuyla aynı); uzun listede tablo başlığı her sayfada yinelenir. Gerçek
    uzunlukta verili tek noksanlı sayım en çok 3 sayfa + 1 sayfa ektir (test). Uzun kurul ve
    notlarda önceki sayfanın altında boşluk kalabilir (bilinçli).
16. **Ekranlar.** Katalog → **Sayım** (`/katalog/sayim`): liste; ayrıntıda adım rayı (Taslak ·
    Sayım · İkinci sayım · Harcama yetkilisi onayı · Onaylandı). Taslakta Sayım Kurulu, Sayım
    Sırasındaki Seçenekler (iki kutu; her birinin açıklaması ve iadenin hiç durmadığını
    söyleyen satır), Ödünçteki ve Teslimdeki Nüshalar. Sürerken Kitapları Okutun (okutma
    kuyruğu), İkinci Sayım: Bulunamayan Nüshalar, Bölümlere Göre İlerleme (yerinde sayılan
    sınıf kitaplıkları ayrı), Sayım Fazlası. Tamamlanınca Sonuçlar ve Kalemler; onay ve iptal
    pencereleri; Sayım Belgeleri. Genel Bakış'ta canlı sayım varken **Sayım** kartı (durum,
    kişisiz ilerleme, süren seçenekler ayrı satırlarda). Durdurmanın kapsadığı ekranlarda
    bant "TMY 32/3 durdurması sürüyor" (Edinimler ve Bağışlar, Hızlı Kayıt, Eser Ayrıntısı,
    onaylı ayıklama teklifi, Kayıp ve Hasar); İçe Aktarma'da ve programa aktarım edinimli
    Hızlı Kayıt'ta "Sayım sürüyor" (K4 KARAR). Onay penceresinde onaylanmayan kalem
    seçimi ilk 200 noksan ve 200 hasar kalemiyle ve arama kutusuyla yapılır; okutma kuyruğu
    her kodu ayrı istekle gönderir (sunucu 200'lük toplu gövdeyi de kabul eder).
17. **Masa.** Dolaşım Masası'nda (ve madde 27 KARAR'ından beri Teslimler → Yeni Teslim'de)
    şerit "Sayım için hizmet arası — yeni ödünç ve teslim yapılamıyor. İade ve teslimden geri
    alma açık." Şerit iki kipte de kişisiz masa durumundan (`library-desk-state`) açılışta
    açılır (madde 26 KARAR; dakikada bir yeniden okunur); ödünç reddi şeridi hemen açar ve
    okutulan kitabın iadesi önerilir; başarılı ödünç şeridi kaldırır (madde 40).
18. **Kayıp/hasar dosyası.** Nüsha sayımda kayıttan düşülmüşse açık dosyada bulunma çözümleri
    yoktur; pencere bulunan kitabın "Sayım fazlası (kayda giriş)" edinimiyle, temin edilen ya
    da bedelle alınan kitabın "Nüsha ekle" ile yeni nüsha olarak kaydedileceğini söyler. Ön
    yüzün nüsha durumu birliğine "Hasar (kayıttan düşüldü)" eklendi.
19. **Kılavuz — Sayım bölümü**; F8'in "sonraki bir sürümde" dediği iki cümle Sayım bölümüne
    gönderir. Kılavuz 10/1-e'yi F8 ekleri 27'deki takdir diliyle noksan için de yazar; cetvel
    cümlesi 32/9'a göredir (kurul düzenler; kurul ile taşınır kayıt yetkilisi imzalar; cetvel
    TKYS'dedir); ödüncün TMY'de giriş-çıkış olmadığı 13/1 ve 23/4 ile gösterilir. Alıntılar
    fıkranın metniyle, iletiler ve adlar koddan birebir sınanır
    (`test_sayim_kilavuz_metinleri.py`).
20. **Sözlük §4.15** (sayım ekranlarının ve belgesinin adları) ve §4 satırları: sayım durumları,
    kurulun seçimi, sayım ve onay sonuçları, okutma iletileri, bulunma ve düşme yolu, E10
    adları, "Kayda alınmayacak". Sayım listesinin "Seçenekler" sütunu ikinci seçeneği kısaca
    "Hizmet arası" diye yazar (sözlükte kısa ad).

**Bütünleştirme (25.09.2026).**

21. **Uçtan uca kod kapısı testi** (`apps/kutuphane/tests/test_sayim_uctan_uca.py`). Tek
    sentetik sayım: TMY 32/3 durdurması ve hizmet arası seçili başlar → edinim, yeni nüsha ve
    kayıp bildirimi reddedilir, yeni ödünç reddedilir, iade geçer ve o turda "bulundu"
    sayılır (anlık görüntü etkilenmez) → okutma (üye kartı yazılmaz), sayım fazlası →
    ikinci sayım → tamamlanır, kilitler sürer → onaydan önce yerinde sayılıp bulunmayan
    sınıf kitaplığı nüshası teslimden geri alınır ve onayda DÜŞÜLMEZ → noksan 32/7, kayıp
    önerili nüsha 32/7 ("Kayıp (kayıttan düşüldü)"), hasar önerisi 27/1, fazla TMY 17 ile
    girer → kilitler kalkar, edinim ve ödünç açılır → E10 (PDF + XLSX) ve eki basılır;
    ödünç alanın, dosya kişisinin ve teslim alan öğretmenin adı, okul numarası ve kart
    numarası hiçbir çıktıda (belge, uçtan indirilen PDF ve XLSX, sayım yanıtları) yoktur.
    Onay anında noksan bir kalemin kütüphaneye dönüş yolları teslimden geri alma ve (K1
    KARAR'ından beri) kayıp dosyasında bulunmadır: hizmet arası onaya dek yeni ödüncü ve
    teslimi durdurduğu için noksan nüshanın ödüncü o arada açılıp kapanamaz. Karar turunda
    test genişledi: programa aktarım TMY'siz iletiyle, yeni teslim hizmet arası koduyla
    reddedilir; ekte gelecek yıla devir onayda 27/1 ile düşüleni çıkarır (madde 25).
22. **Metin düzeltmeleri.** Kayıp ve Hasar ekranındaki durdurma bandı kapsamı eksik
    söylüyordu ("bedel adımları ve onarım dışında"); kapının kapsamıyla yazıldı: "kayıp
    bildirimi, kayıp dosyasının bedel adımları dışındaki çözümü ve hasar dosyasında
    kayıttan düşme önerisi" (sözlük §4 `LossDamageCase` satırıyla aynı). İkinci sayım kartı
    "bütün liste 'Kalemler' bölümündedir" diyordu, oysa Kalemler bölümü yalnız tamamlanmış
    sayımda çizilir; ileti "bütün liste sayım tutanağının ara dökümündedir (Sayım
    Belgeleri)" oldu (ara döküm sürerken basılır ve noksan tablosunu taşır).
23. **Göç ve sızıntı.** `makemigrations --check` temiz. Depo sızıntısı taraması izlenen VE
    henüz izlenmeyen (git'e girecek) dosyalarla genişletilerek koşuldu: bulgu yok. F9
    değişikliklerinde kurum adı, gerçek IP bloğu, e-posta, telefon ve 11 haneli sayı yok;
    test ve örnek belgelerdeki bütün adlar uydurmadır.

**Kullanıcı kararına sunulanlar — KARAR (25.09.2026), uygulandı.**

24. **Sayım okutması görevli kipine açılsın mı? KARAR (25.09.2026) — KULLANICI KARARI:
    açılır, UYGULANDI.** İzin listesine sayım uçlarından YALNIZ `library-stocktake-scan` POST
    girer; `scan_many`'deki `require_admin_mode` yalnız okutma için kalktı (başlatma,
    düzenleme, tamamlama, onay, iptal, kalem listesi, ilerleme, fazla kararı ve belgeler
    yönetici kipinde kalır — görünüm `YoneticiKipiGorunumu`, servis `require_admin_mode`).
    Görevli yanıtı kişisiz ve daraltılmıştır: `{results: [{code, message, barcode,
    barcode_display, work_title}]}` (`serializers_sayim.STAFF_SCAN_FIELDS`; kalem, özet ve
    kayda göre durum yok; sayım fazlasında eser adı boş). Görevli ekranı süren sayımı kişisiz
    masa durumundan öğrenir (madde 26 ile aynı uç — madde 46); "Sayım okutmasını aç" yalnız
    okutması açık (Sürüyor) sayım varken görünür; bölüm başlığı "Sayım Okutması", çıkış
    "Okutmayı bitir" (`sayim/GorevliSayimOkutmasi`). Emsal etiket doğrulama okutmasıdır (F4).
    Kalan risk: görevli yanlış kitabı "bulundu" işaretleyebilir — yönetici tamamlamadan önce
    ilerlemeyi ve sayım fazlası kartını görür. Testler: `test_kip_koruma` anlık görüntüsü,
    `test_sayim_uclari.py` (görevli kipinde okutma 200 ve daralmış yanıt, öbür 16 yol × yöntem
    403, alan listesi anlık görüntüsü), `test_sayim.py::test_gorevli_kipinde_yalniz_okutma_yapilir`,
    `GorevliEkrani.test.tsx`; kılavuz Kipler ve Sayım, sözlük §4.10.
25. **34/1 ekindeki "Fark". KARAR (25.09.2026) — ANA OTURUM KARARI (öneri kabul):
    SEÇENEK (a), UYGULANDI.** Gelecek yıla devirden onayda
    27/1 ile düşülenler çıkarılır ve altında ayrı satırda gösterilir; sayımda bulunan miktar
    (tutanağın SONUÇLAR'ı) değişmez. Ekin satırları: **"Gelecek yıla devir (sayımda bulunan −
    onayda hasar nedeniyle kayıttan düşülen)"**, altında girintili **"Sayımda bulunan miktar
    (sayım tutanağı)"** ve **"Onayda hasar nedeniyle kayıttan düşülen (TMY md. 27/1)"**, sonra
    Fark (kayda göre yıl sonu − gelecek yıla devir). Hasar düşümünün −1'i kalktı; Fark yalnız
    onaylanmayan noksandan ve sayım sürerken yapılan giriş-çıkıştan doğar. Onaylanmamış hasar
    önerisi varken (Tamamlandı) devir ve Fark **"Harcama yetkilisinin onayından sonra
    yazılır"** (`tmy_34_1.carryover_final`); sayımda bulunan miktar yazılır. Ekin 10/1-ğ notu
    (`GELECEK_YIL_NOTU`) nedeni söyler: 27/1 düşümü sayımın kendi çıkışıdır. Çekirdek:
    `selectors_sayim.found_quantity` (`damage_written_off`, `damage_pending`), `tmy_34_1`
    (`found_quantity`, `carryover_final`); belge `sayim_belgeleri.ek_satirlari`. Testler:
    `test_sayim.py::TestTmy341`, `test_sayim_belgeleri.py::test_ekte_gelecek_yila_devirden_hasar_dusumu_ayri_satirda`,
    uçtan uca test.
26. **Görevli kipinde hizmet arası açılışta gösterilsin mi? KARAR (25.09.2026) — KULLANICI
    KARARI: gösterilir, UYGULANDI.** Yeni kişisiz masa ucu `GET library/desk/state/`
    (`library-desk-state`, görevli izin listesinde, sorgu dizesi yok — `yalniz_sorgu()`):
    `{service_pause, stocktake_scan: {id, round} | null}` (`serializers_masa.DESK_STATE_FIELDS`,
    `services.masa.masa_durumu`). Dolaşım Masası şeridi iki kipte de bu uçtan açılışta açar
    (sayımın yönetici durum ucu masada artık sorulmaz), dakikada bir yeniden okur
    (`dolasim/masaDurumu.ts`); ödünç reddi şeridi hemen açar, başarılı ödünç kaldırır (madde
    40). Görevli ekranı aynı uçla "Sayım okutmasını aç"ı gösterir (madde 24). Bu uç sayım
    uçlarından değildir: madde 24'ün "yalnız okutma" kuralı sayım uçları içindir; masa
    durumu sayımın ayrıntısını, ilerlemesini ve kurulunu taşımaz. Testler:
    `test_sayim_uclari.py::test_masa_durumu_hizmet_arasini_ve_sureni_sayimi_kisisiz_verir`,
    `test_kip_koruma` anlık görüntüsü, `DolasimMasasiHizmetArasi.test.tsx`,
    `GorevliEkrani.test.tsx`.
27. **Hizmet arası toplu teslimi de durdursun mu? KARAR (25.09.2026) — KULLANICI KARARI:
    durdurur, UYGULANDI.** `services.deliveries.deliver` (`ensure_no_service_pause`, alan
    ve listeden ÖNCE) ve teslim ön denetimi (`delivery_check_scan` — her okutma `rejected` +
    hizmet arası iletisi) hizmet arası açıkken reddeder; kod ve ileti ödünçle AYNIDIR
    (`circulation.RED_HIZMET_ARASI`, `SERVICE_PAUSE_MESSAGE` = "Sayım için hizmet arası — yeni
    ödünç ve teslim yapılamıyor. İade ve teslimden geri alma açık."). Teslimden geri alma ve
    iade AÇIK kalır. Tutanağın seçenek satırı: "Seçildi (okul kararı …): sayım süresince yeni
    ödünç ve teslim durdurulur; iade ve teslimden geri alma açıktır."
    (`selectors_sayim.SERVICE_PAUSE_SCOPE_TEXT`). Ekranlar: masa şeridi yeni iletiyi yazar;
    Teslimler → Yeni Teslim'de aynı şerit (altında teslime özgü ipucu) ve "Teslim et" kapalı;
    taslak açıklaması, başlatma onayı ve Genel Bakış kartı "yeni ödünç ve teslim" der.
    CLAUDE.md §2-7, §9-10, §9-11, kılavuz (Dolaşım Masası, Teslimler, Sayım) ve sözlük
    güncellendi. Testler: `test_sayim.py::TestHizmetArasi`,
    `test_sayim_uclari.py::test_hizmet_arasinda_teslim_reddi_kodludur`, uçtan uca test,
    `YeniTeslim.test.tsx`.

*Bilinçli sınırlar.* (a) 32/6'nın ikinci sayımı yalnız noksanlar içindir (okutulmuş ya da elle
yazılmış fazla sayım sırasında kurulun elindedir, yeniden sayılmaz; tutanağın notu bunu söyler —
madde 35); (b) yıl sonu raporu (E9) sayım sonuçlarını ayrıca raporlamaz (durum sayıları yeni
terminal durumu kendiliğinden sayar); (c) 34/1 ekinde çıkış tarihi harcama yetkilisinin onay
tarihidir, E9 uygulama zamanını kullanır (farklı amaç); (d) okutulan fazla kod yalnız rakamdır
(en çok 32 hane; harf içeren kod okutulmaz ve yazılmaz, kitap elle fazla eklenir — madde 31);
(e) sayım fazlasının birim fiyatını program yazmaz (17/1); (f) iptal edilmiş sayımın tutanağı
basılmaz; süren sayım ekranında Sonuçlar ve Kalemler yoktur (ilerleme ve ikinci sayım listesi
vardır; tutanak ara döküm olarak basılır); (g) sayım başladıktan sonra aynı gün onarımdan dönüş
onarım kaydının kapanma anıyla ayrılır (`CopyRepair.updated_at`; kayıt yalnız açılışta ve
kapanışta yazılır — kapanmış onarım kaydını düzenleyen bir yol eklenirse bu varsayım yeniden
değerlendirilir); (h) kaydı olmayan (eski veriden gelen) "Onarımda" nüshanın sayım sırasındaki
dönüşü görülemez (F7 bilinen sınır b) — okutulmalıdır.

**Düzeltme turu (25.09.2026).** Denetimin yirmi iki bulgusu şüpheyle yeniden doğrulandı (kod
okuması + depo dışı sondalar); gerçek olanlar kök nedeninden düzeltildi ve her biri kilitleyen
testle bağlandı (`tests/test_sayim_duzeltme.py`, `test_sayim_belgeleri.py::TestDuzeltmeTuru`,
`test_sayim_kilavuz_metinleri.py` son dört test, `test_on_yuz_sabitleri.py`,
`SayimDuzeltme.test.tsx`, `DolasimMasasiHizmetArasi.test.tsx`, `HizliKayitPage.test.tsx`,
`BarcodeInput.test.tsx`). Tasarım kararını değiştirecek olanlar düzeltilmedi; güvenli ara önlem
alındı ve karar aşağıda K1-K7'dedir. Hiçbir bulgu bütünüyle reddedilmedi.

28. **Onarımdan dönüş AN düzeyinde.** `return_event_q` onarım dönüşünü GÜN düzeyinde
    karşılaştırıyordu: sayım başlamadan önce aynı gün onarımdan dönen ve hiç okutulmayan nüsha
    "bulundu" sayılıyor, 32/7 teklifine girmiyordu. Artık ertesi gün ve sonrası kesin dönüştür;
    aynı gün onarım kaydının kapanma anı sayımın başlangıcıyla karşılaştırılır (bilinçli sınır g).
    İlerleme çubuğu da aynı koşulu kullanır.
29. **Kayıp dosyasında temin dönüştür.** "Aynısı temin edildi" ve "Bedelle aynısı alındı" nüshayı
    rafa döndürür (F7) ama dönüş sayılmıyordu: kitap kütüphanede dururken tamamlanırken noksan
    oluyor, onayda durum değişmediği için 32/7 ile düşülüyordu. Nüshayı rafa döndüren çözümler tek
    kaynaktır (`models.SHELF_RETURN_RESOLUTIONS` — `resolve_case` ve sayımın dönüş sorgusu aynı
    kümeyi kullanır; yalnız kayıp dosyasında). Madde 8'in dönüş listesine eklendi.
30. **D17 sayım fazlasına da uygulanır.** Sayım fazlası olarak okutulan boş etiket sayım sürerken
    Hızlı Kayıt'ta bağlanırsa kitap o anda kendi edinimiyle kayda girmiştir; onay onu ikinci kez
    (yeni numarayla) kayda alıyordu. Artık onayda her fazla yeniden doğrulanır
    (`selectors_sayim.surplus_bound_q`: etiketin numarası, sayım başladıktan sonra açılmış canlı
    bir nüshaya çözülüyor mu): böyle fazla "Kayda alınmadı" olur, notu "Etiket sayım sırasında …
    nüshasına bağlandı; kitap kayıtta, yeniden kayda alınmadı."; kararı beklenmez, onayı
    durdurmaz, sayımda bulunan miktara girer (kitap vardır). Kalem yanıtına
    `surplus_bound_barcode` eklendi (T13 alan listesi güncellendi); ekranda ve tutanakta "Sayım
    sırasında kayda girdi: …".
31. **Harfli kod birleşmez.** Okutulan kod rakamlarına indirgeniyordu: "KTP-A00123" ile
    "KTP-B00123" aynı fazlada birleşiyor, ikincisi "zaten yazıldı" diye düşüyordu; yalnız harften
    oluşan kod "Okutulan kod boş." alıyordu. Bilinçli sınır (d) ("harfli eski kod okutulamaz")
    artık gerçekten uygulanır: harf içeren kod yazılmaz, ileti "Bu kod harf içeriyor; programın
    kütüphane etiketi değil. …" (ham kodla fazla yazmak K7).
32. **Kararı bekleyen fazla varken sayılar kesin değildir.** Tamamlanmış sayımda kararı bekleyen
    fazla "sayımda bulunan miktar"a katılıp kesin sayılıyordu; kurul sonra "Kayda alınmayacak"
    derse imzalı tutanak onaydaki sayıdan farklı kalıyordu. `found_quantity.final` artık
    kararsız fazla varken yanlıştır; tutanağın durum notu "N sayım fazlası kitabın kararı
    bekleniyor; … Tutanağı kararlardan sonra imzaya basın." der, SONUÇLAR'da ayrı satır durur,
    ekte gelecek yıla devir "Sayım fazlası kararları verilince yazılır".
33. **Seçenek metinleri kapıyla aynı.** Tutanak, taslak, başlatma onayı ve Genel Bakış kartı
    durdurmanın kapsamını bütüncül yazıyordu ("kayıp/hasar dosyası çözümü"); artık kapının
    gerçek kapsamıyla: "… kayıp bildirimi, kayıp dosyasının bedel adımları dışındaki çözümü ve
    hasar dosyasında kayıttan düşme önerisi" (tek kaynak `selectors_sayim.TMY_STOP_SCOPE_TEXT`, ön
    yüzde `TMY_DURDURMA_KAPSAMI`; test eşitler). İki seçenek birlikte seçilince tutanak, ret
    iletisi ve bant "Ödünç ve iade açıktır" diyordu, oysa hizmet arası yeni ödüncü durdurmuştu:
    cümle durumu değil kapsamı söyler — "Durdurma ödüncü ve iadeyi kapsamaz."
    (`TMY_STOP_NOT_COVERED_TEXT`; sözlük satırı güncellendi). *K1 KARAR'ından (25.09.2026)
    sonra kapsam metni: "… kayıp dosyasının bulunma ve bedel adımları dışındaki çözümü …".*
34. **Sınıf kitaplığında kayda göre almanın dayanağı uydurulmaz.** "Kayda göre alınır: TMY
    32/5'e kıyasen (teslim listesi — 23/6'ya kıyasen)" metinden desteklenmiyordu: 23/6'ya kıyas
    sınıf kitaplığını ortak kullanım alanı yapar ve 32/5'in birinci cümlesi onu SAYAR; "sayım
    yapılmaksızın" yalnız ikinci cümlede ve kamu görevlilerine teslim belgesiyle verilen taşınır
    içindir. §9-11 madde 11 şube için yalnız yerinde sayımı verir. Seçenek (sözleşmede "kurul
    seçer") kaldı, dayanak metni dürüst yazıldı: "sayım kurulunun kararıdır; TMY 32/5 birinci
    cümle (23/6'ya kıyasen) sınıf kitaplığının yerinde sayılmasını öngörür, kayda göre almanın
    Yönetmelikte doğrudan dayanağı yoktur." Toplanamayan şube nüshası için de aynı cümle.
    Kaldırılması K3. *K3 KARAR (25.09.2026): seçenek kalktı; `SECTION_BY_RECORD_NOTE` silindi,
    şube dayanakları yalnız 32/5 birinci cümleye kıyasendir (madde 45).*
35. **32/6 notu yaptığını söyler.** Tutanak "Kayıtlı miktardan farklı çıkan nüshaların sayımı bir
    kez daha tekrarlanmıştır" diyordu; program yalnız bulunamayanları yeniden aratır. Not:
    "İlk sayımda bulunamayan nüshaların sayımı bir kez daha tekrarlanmıştır; … Sayım fazlası
    kitaplar ikinci kez sayılmamıştır: okutulan ya da elle yazılan kitap sayım sırasında kurulun
    elindedir." Elle eklenen fazlaya kurul teyidi K5.
36. **Tutanak düzeni.** Barkod hücresi `nowrap` idi: 10 haneli barkod %12'lik sütunun çizgisini
    kesiyor, 13-32 haneli fazla kodu yandaki sütunun üstüne biniyordu. Barkod sütunları %15,
    "Okutulan kod" %16; `tek` hücresi kırılabilir (`overflow-wrap: anywhere; word-break:
    break-all`). Sayfa bütçesine WeasyPrint düzen kutularından YATAY taşma testi eklendi (10
    haneli barkod, 13, 20 ve 32 haneli fazla kodu; eski CSS'le kırmızı). Sürerken boş noksan
    tablosu "Noksan sayım tamamlanınca belirlenir." der ("Noksan çıkmadı." kesin sonuç gibi
    okunuyordu). Sayım fazlası ediniminin notu iç kimlik ("sayım #12") yerine ekrandaki adı
    taşır: "Sayım fazlası — Sayım · 2026 · 21.12.2026 (TMY 17, 32/7)" (`stocktake.sayim_adi`).
    XLSX'in ek sayfasında sayılar ve özetteki mali yıl SAYI hücresidir (`#,##0`); ek satırları
    ham sayıyı taşır (`EkSatiri`).
37. **Ekin ara sayım notu.** Cetvel yıl sonu hesabı içindir (TMY 10/1-ğ "yıl sonu hesaplarına ilişkin
    işlemlerinde", 32/9 "yıl sonu hesabını oluşturur"); 32/1 yıl sonu sayımını harcama
    yetkilisinin gerekli gördüğü sayımdan ayırır. Program bu ayrımı tutmadığı için ek her sayımda
    şu paragrafı taşır: "… Bu sayım yıl sonu sayımı değilse (TMY md. 32/1: harcama yetkilisinin
    gerekli gördüğü sayım), aşağıdaki sayılar yılın o güne kadarki durumunu gösterir ve cetvele
    aktarılmaz." "Yıl sonu sayımı" işareti K6 (KARAR: F10'a devredildi; F9'da bu koşullu
    not kalır).
38. **Onay penceresi uyarıları.** Özet `missing_recorded_lost` ve `missing_in_repair` sayılarını
    taşır; pencere bunlar için uyarır ("Noksanlardan N kitap kayıtta kayıp görünüyor. Kitap sayım
    tamamlandıktan sonra getirildiyse “Onaylanmadı” ile işaretleyin; onaydan sonra kayıp
    dosyasında “Bulundu”yu seçin." ve onarım eşi), kalemin altında kısa uyarı durur. Bu, K1 ve
    K2 kararına dek ara önlemdir: TMY 32/3 durdurması sürerken Tamamlandı'da getirilen kayıp
    kitap ne okutulabilir ne dosyası kapatılabilir; onarımcıdaki kitap okutulamaz. Onaylanmama
    gerekçesinde yardım "Kişi adı yazmayın." (gerekçe tutanağa ve Excel'e basılır; sayfalar VİF'e
    eklenip muhasebe birimine gider — TMY 10/1-g, 32/8). Kılavuzun "sayımda okutun" cümlesi
    Tamamlandı'da yapılamayanı söylüyordu; düzeltildi. *K1 ve K2 KARAR'ından (25.09.2026)
    sonra ara önlem sadeleşti (madde 44, 47): kayıp uyarısı "Onaylanmadı" yerine onaydan
    ÖNCE bulunmayı söyler ("… Kitap sayım tamamlandıktan sonra getirildiyse onaydan önce
    kayıp dosyasında “Bulundu”yu seçin; onayda kayıttan düşülmez."); onarım uyarısı yalnız
    sayım SIRASINDA onarıma gönderilen noksan için kalır ("Noksanlardan N kitap sayım
    sırasında onarıma gönderilmiş. …").*
39. **Okutma kuyruğu pencerelerde de bekler.** Okutma kutusu yalnız onay ve iptal penceresinde
    beklemedeydi; sayım fazlası penceresi ve onay kutuları (tamamla, çıkar) açıkken okutulan kod
    kayboluyor ya da açıklama alanına yazılıyordu. Artık hepsinde beklemededir (F6 tamponu).
    `BarcodeInput` sırada bekleyen ve işlenmekte olan okutma sayısını bildirir
    (`onBekleyenDegisti`); bu sayı sıfır değilken "Sayımı tamamla" kapalıdır, onay kutusu açıkken
    okutulan kod sıraya girdiyse tamamlama başlamaz ("Sırada işlenmeyi bekleyen N okutma var. …")
    — tamamlanınca okutma kutusu kalkar ve sıradaki kod kaybolurdu.
40. **Masa şeridi kalkar.** Hizmet arası şeridi ilk retten sonra hiç kalkmıyordu. Masa artık
    kendi gözlemini (ret → açık, başarılı ödünç → kapalı) sunucunun son okumasına dek tutar;
    yönetici kipinde durum dakikada bir yeniden okunur (`DURUM_YENILEME_MS`). Görevli kipinde
    açılışta gösterme madde 26'dır (KARAR: uygulandı — iki kip de kişisiz masa durumunu okur,
    `MASA_DURUMU_YENILEME_MS`).
41. **Hızlı Kayıt durdurmada eser açmaz.** Etiket ön denetimi (`check_label`) kapıyı sormuyordu:
    durdurma sürerken eser açılıyor, nüsha kapıda reddediliyor, katalogda nüshasız eser
    kalıyordu. Ön denetim artık durdurmayı söyler (`tmy_kapisi.durdurma_iletisi`; "bindable"
    yanlış, yeni numara ipucu verilmez) ve "Nüshayı aç" durdurma sürerken kapalıdır.
42. **Sayım Fazlası kartı sayfalıdır.** Kart 200 kalemde sessizce kesiliyordu; onay bütün
    fazlanın kararını istediği için 201. ve sonrasına ulaşılamıyordu. Kart sayfalıdır (25),
    "Göster" seçicisi (**Karar bekleyenler** · **Tümü**; uç `?undecided=`) ve "N sayım fazlası ·
    kararı bekleyen M" sayacı vardır.
43. **Kılavuz ve sözlük.** Kılavuzun Sayım ve Kayıp ve Hasar bölümleri ile sözlük §4 ve §4.15
    yukarıdaki davranışları yazar; BENIOKU atıf haritası (şubede kayda göre almanın dayanağı
    yok; ekin ara sayım notu — TMY 10/1-ğ, 32/9, 32/1) güncellendi. `makemigrations --check` temiz
    (göç değişmedi); genişletilmiş depo sızıntısı taraması bulgu vermedi.

**Düzeltme turundan karara kalanlar — KARAR (25.09.2026), ANA OTURUM KARARI (öneriler kabul).**

- **K1 — TMY 32/3 durdurması ile kayıp dosyasında "Bulundu". KARAR (25.09.2026) — ANA OTURUM
  KARARI: SEÇENEK (a), UYGULANDI.** "Bulundu" ve "Bulundu (bedel teslim alınmıştı)" 32/3
  kapsamından ÇIKTI: kayıptaki kitabın rafa dönüşü taşınır giriş-çıkışı değildir; nüsha
  kayıttan düşülmediyse kayıtta zaten vardır (programda "Kayıp" TMY çıkışı değildir, çıkış
  32/7'deki düşümdür; sayım dönüşü yakalar — `return_event_q`, onay STATE_CHANGED yazar).
  F7 ekleri 17 güncellendi; `tmy_kapisi.dosya_cozumu_kapsamda_mi` (`FOUND_RESOLUTIONS`
  hariç), kapsam metni (`TMY_STOP_SCOPE_TEXT` — "kayıp dosyasının bulunma ve bedel adımları
  dışındaki çözümü"), ön yüz sabiti ve Kayıp ve Hasar bandı. Madde 38'in ara önlemi (onay
  uyarısı) sadeleşti: Tamamlandı'da getirilen kayıp kitap için yol artık onaydan ÖNCE
  "Bulundu"dur. *(Önceki metin: (a) kapsamdan çıkar · (b) Tamamlandı'da okutma açılır · (c)
  bugünkü gibi; öneri (a).)*
- **K2 — Onarımdaki nüsha. KARAR (25.09.2026) — ANA OTURUM KARARI: SEÇENEK (a), UYGULANDI.**
  Onarımdaki nüsha için kurul seçimi: **"Sayımdan önce geri alınır"** · **"Kayda göre alınır —
  onarımda"** (`StockTake.repair_basis`, kod COLLECT · BY_RECORD, varsayılan BY_RECORD;
  `REPAIR_BASIS_CHOICES`, `REPAIR_BASIS_LABELS`; DB kısıtı `ck_stocktake_repair_basis`; göç
  0008 yayınlanmadığı için yerinde düzenlendi, `makemigrations --check` temiz). Okutulmayan
  ve hâlâ onarımda olan nüsha (anlık görüntüde onarımda) noksan sayılmaz, kayda göre alınır
  ("Sayımdan önce geri alınır"da geri alınamadığı işaretlenir — `basis_fallback`, kalemde
  "Onarımdan geri alınamadı; kayda göre alındı."); sayım sırasında onarımdan dönen bulunmuş
  sayılır. Tutanakta AYRI satırda: SONUÇLAR'da "Kayda göre alınan (onarımda — sayım kurulunun
  kararı)", kurul seçimi tablosunda "Onarımdaki nüsha". Dayanak metinden doğrulandı: TMY'de
  onarıma gönderilmiş taşınırın sayımına ilişkin hüküm YOKTUR (TMY md. 32'nin hiçbir fıkrası
  onarımı anmaz — test; BENIOKU §4), bu yüzden dayanaksız ama açık ibare: "sayım kurulunun
  kararıdır; Taşınır Mal Yönetmeliğinde onarıma gönderilmiş taşınırın sayımına ilişkin
  doğrudan hüküm yoktur." (`selectors_sayim.REPAIR_NOTE`; 32/5 atfedilmez). Sayım
  SIRASINDA onarıma gönderilen (anlık görüntüde rafta) nüsha okutulmazsa yine noksandır;
  onay penceresi onun için uyarır. Bilinçli sınır: kayda göre alınan onarımdaki nüshanın
  hasar önerisi o sayımda 27/1 ile düşülmez (yalnız bulunan nüsha düşülür — madde 10).
- **K3 — Sınıf kitaplığında "Kayda göre alınır". KARAR (25.09.2026) — ANA OTURUM KARARI:
  SEÇENEK (a), UYGULANDI.** Seçenek kalktı (`SECTION_DELIVERY_BASIS_CHOICES` = Yerinde
  sayılır · Sayımdan önce toplanır; DB kısıtı daraldı): 32/5'in birinci cümlesi ortak kullanım
  alanını SAYAR; "sayım yapılmaksızın" yalnız ikinci cümlededir ve kamu görevlilerine teslim
  belgesiyle verilen taşınır içindir. "Sayımdan önce toplanır"da geri alınamayan şube nüshası
  yerinde aranır; okutulmazsa noksandır (onayda düşülür, teslimi "Kayba dönüştü"). §9-11
  madde 11 ile tutarlı. Öğretmene teslimde 32/5 ikinci cümle yolu kalır.
- **K4 — Programa aktarım ve 32/3. KARAR (25.09.2026) — ANA OTURUM KARARI: SEÇENEK (b),
  UYGULANDI.** Programa aktarım ("Mevcut koleksiyon (programa aktarım)" yolu: içe aktarım,
  bu yoldaki edinim partisi ve Hızlı Kayıt'ta bu edinimle yeni nüsha) durdurma süresince
  kapalı KALIR; ret iletisi TMY'ye dayandırılmaz: **"Sayım sürerken programa aktarım
  yapılamaz; sayım bitince aktarın."** (`tmy_kapisi.PROGRAMA_AKTARIM`,
  `PROGRAMA_AKTARIM_MESSAGE`, kod `sayim_programa_aktarim`; yolu `edinim_islemi(method)`
  seçer). Edinim (Yön. Md. 10/5 yolları ve sayım fazlası — gerçek taşınır girişi) iletisi TMY
  32/3'e dayanmaya devam eder. Ekranda İçe Aktarma'da ve programa aktarım edinimli Hızlı
  Kayıt'ta bant "Sayım sürüyor" (`AktarimBandi`). Bilinçli sınır: Hızlı Kayıt'ın etiket ön
  denetimi (`check_label`) edinimi bilmez, durdurmada "edinim ve yeni nüsha kaydı" iletisini
  verir — ekran durdurma sürerken "Nüshayı aç"ı zaten kapattığı için bu ön denetime
  gidilmez.
- **K5 — İkinci sayımda elle eklenen fazlanın teyidi. KARAR (25.09.2026) — ANA OTURUM
  KARARI: GEREKMEZ.** Kural kalır: 32/6'nın ikinci sayımı yalnız noksanlar içindir; okutulmuş
  ya da elle yazılmış fazla sayım sırasında kurulun elindedir ve yeniden sayılmaz (madde 35,
  bilinçli sınır a). Tutanağın 32/6 notu bunu söyler.
- **K6 — "Yıl sonu sayımı" işareti. KARAR (25.09.2026) — ANA OTURUM KARARI: SEÇENEK (a),
  F10 İLE.** İşaret F10'da eklenir; **F10 sözleşmesine devredildi** (işaretsiz sayımda ek
  basılmaz ya da başlığı "Ara sayım — sayılar cetvele aktarılmaz" olur; bir alan + göç;
  F10'un E11 — 34/2-c + 34/3-a — işiyle birlikte). F9'da bugünkü koşullu not kalır (madde
  37, `ARA_SAYIM_NOTU`).
- **K7 — Harfli eski etiket. KARAR (25.09.2026) — ANA OTURUM KARARI: BUGÜNKÜ GİBİ.** Harf
  içeren kod ham koduyla sayım fazlası olarak YAZILMAZ (madde 31, bilinçli sınır d); kitap
  "Etiketsiz kitap ekle" ile yazılır.

**Karar turu (25.09.2026).** Madde 24-27 ve K1-K7 kararlarının uygulanması:

44. **K1** — `tmy_kapisi.dosya_cozumu_kapsamda_mi` kayıpta `FOUND_RESOLUTIONS`'ı dışlar;
    kapsam metni ve ön yüz sabiti eşitlendi; `test_kayip_hasar.py` (kapsam tablosu, bulunmada
    kapı sorulmaz), `test_sayim.py` (durdurma sürerken "Bulundu" geçer, "Aynısı temin edildi"
    ve öneri reddedilir). Onay uyarısı ve kalem uyarısı sadeleşti (`SayimDiyaloglari`).
45. **K2, K3** — model ve göç (madde K2), servis (`_kalem_bicimi` onarımda `repair_basis`;
    `_siniflandir`: şube teslimi kayda göre alınmaz, anlık görüntüde onarımda ve hâlâ
    onarımda olan kayda göre), seçici (`BASIS_DAYANAK`, `BASIS_CATEGORY_FIELDS`,
    `BASIS_FALLBACK_TEXT`, `basis_label`, `item_basis_label`, `category_lines` onarım satırı),
    serializer (`repair_basis`, `repair_basis_display`, `basis_choices.repair_basis`; kalemin
    `basis_display`'i onarımda kararın sözcükleri — T13 anlık görüntüsü güncellendi), tutanak
    (SONUÇLAR'da ayrı satır, tablo başlıkları "ÖDÜNÇTEKİ, TESLİMDEKİ VE ONARIMDAKİ NÜSHALAR"),
    taslak kartı "Ödünçteki, Teslimdeki ve Onarımdaki Nüshalar" (dört seçici).
46. **Madde 24, 26** — izin listesine `library-stocktake-scan` POST ve `library-desk-state`
    GET (sorgu dizesi yok) girdi; `StockTakeScanView` `APIView`'dır ve görevli kipinde
    `staff_scan_result` döndürür; `services.masa.masa_durumu`. Ön yüz: `dolasim/masaDurumu.ts`
    (`useMasaDurumu`), `DolasimMasasi` iki kipte de bu uçtan okur, `GorevliEkrani` düğmesi ve
    `sayim/GorevliSayimOkutmasi`.
47. **Madde 25** — madde 25'teki satırlar; `tmy_34_1` yeni alanları (`found_quantity`,
    `damage_written_off`, `damage_pending`, `carryover_final`); belge sabitleri
    `GELECEK_YIL_SATIRI`, `SAYIMDA_BULUNAN_SATIRI`, `HASAR_DUSULEN_SATIRI`, `BELIRSIZ_ONAY`.
48. **Madde 27** — `deliveries.ensure_no_service_pause`; `SERVICE_PAUSE_MESSAGE` ve
    `SERVICE_PAUSE_SCOPE_TEXT`; Yeni Teslim şeridi ve kapalı "Teslim et"
    (`TESLIM_HIZMET_ARASI_IPUCU`).
49. **K4** — `tmy_kapisi.edinim_islemi`; `catalog.create_acquisition`, `validate_new_copy` ve
    içe aktarımın önizleme/uygulaması yolu yönteme göre seçer; `AktarimBandi`,
    `PROGRAMA_AKTARIM_KAPALI` (sunucuyla birebir — `test_on_yuz_sabitleri.py`).
50. **Kılavuz ve sözlük** — kılavuzun Kipler, Katalog, Dolaşım Masası, Teslimler, Kayıp ve
    Hasar, Sayım ve İçe Aktarma bölümleri; sözlük §4 (`LossDamageCase`, `StockTake`, seçenekler
    satırı), §4.1, §4.10 (görevli ekranının işleri, masa şeridi), §4.15; BENIOKU §3.2 ve §4
    (onarımın dayanağı yok, programa aktarım programın kuralı). Testler:
    `test_sayim_kilavuz_metinleri.py` (K1, K2, K3, K4 testleri), `KilavuzPage.test.tsx`.
51. **CLAUDE.md** — §2-7 (hizmet arası yeni ödünç ve teslimi durdurur; geri alma da açık) ve
    §7 F9 paragrafı ("Sıradaki: F10" satırı "yıl sonu sayımı" işaretini üstlenir).
52. **Kapı** — tam backend `pytest -q --no-cov` (3855 geçti, 2 atlandı), `ruff check`,
    `ruff format --check`, `mypy` (327 dosya), `makemigrations --check` (değişiklik yok), ön
    yüz `typecheck`, `eslint`, `prettier --check` ve ilgili `vitest` (sayım, dolaşım, kip,
    teslim, kütüphane, kayıp, kılavuz, panel, App — 42 dosya, 628 test) yeşil (25.09.2026).
    Karar turunda görevli yüzeyinin anlık görüntüleri de güncellendi
    (`test_masa_gorevli_yuzeyi.py`, `test_uc_kapilari.py`, `test_kisi_yazan_uclar.py`).
    `bash scripts/gates.sh` bu turda koşulmadı.

**F10 ekleri (27.09.2026).** F10'da tasarımdan bilinçli sapmalar ve tasarımda yazmayan
kararlar. İki iş kolunda (R: istatistik, Yön. Md. 7 kartı, çok okunanlar, E12, E20 — madde 1-6;
D: dışa aktarım şeması ve kipi, E17, E11, kişi dökümü, K6 işareti, A21 — madde 7-14)
yapıldı, bütünleştirildi ve denetimden sonra bir düzeltme turundan geçti (madde 15-35).
Kararına sunulan dört konu (K1-K4) **27.09.2026'da KULLANICI KARARI ile bağlandı ve
uygulandı** (karar turu, madde 36-37): K1'de İstatistik ve E9'daki aktif üye gizlemesi
kaldırıldı (üyelik sayısı ödünç verisi değildir); K2, K3 ve K4'te bugünkü davranış kaldı.
Bekleyen karar yoktur. Kod kapısı (§14.1
F10 satırı: gidiş-dönüş, §5.10-12, profil yasağı testleri, ciltsiz süreli yayın E11'e
girmez, E20 ve kişi dökümü yalnız yönetici kipinde, §5.10-4/5 vitrin, A21, K6) ve `bash
scripts/gates.sh` yeşildir (madde 35). **D1'in F10 kısmı kapandı** (TMY 34/2-c + 34/3-a — madde
11). Her atıf `docs/mevzuat/` metninden doğrulandı (atıf haritası `BENIOKU.md` §3.1, §3.2).
E11, E12, E17, E20 ve kişi dökümünün gerçek yazıcı çıktısı F12'ye ertelendi.

1. **Tek göç** (`0009_yil_sonu_sayimi_ve_bakanlik_sistemi`): `StockTake.is_year_end` (K6),
   `LibraryPolicy.ministry_system_in_use` (A21, varsayılan kapalı) ve
   `LibraryPolicy.popular_min_members` (A12: 3-10, varsayılan 5).
2. **İstatistik** (`selectors_istatistik`, Raporlar → İstatistik): koleksiyon, edinim,
   dolaşım, teslim, kayıp/hasar, ayıklama/devir. Dolaşım hesabı E9'unkidir — TEK kaynak
   `selectors_yil_raporu._dolasim` (k farklı üye eşiği + tamamlayıcı gizleme, F8 ekleri 30);
   konu ekseni dolaşımda hiç yoktur. Dönem: etkin ders yılı, başka ders yılı ya da serbest
   tarih aralığı (sınırı madde 34, K2).
3. **Yön. Md. 7/1 bilgi kartı** (`kitap_esigi`): elde bulunan kitap nüshası 10.000'i AŞINCA Genel
   Bakış'ta; yalnız bilgi, bağlantı ve düğme yok. Sayım kuralı madde 24-25.
4. **Çok okunanlar** (`services.populer`, `kd_katalog_populer`): gün değişimi kapısında günde
   bir; eşik pencerede en az k FARKLI üye (§5.10-12 testli); dönem penceresi vitrin, ay
   penceresi E12; sayı yazılmaz, yalnız sıra; kapanan pencere bir kez son hesapla dondurulur,
   anonimleştirmeden sonra yeniden hesaplanmaz. Ağ Kataloğu vitrini bu tablodan okur
   (§5.10-4/5 yeniden sınandı).
5. **E12 "Ayın Kitapları" afişi**: eser bazlı, eşikli, sayısız, asılabilir.
6. **E20 okuma ödülü iç çıktısı**: yalnız yönetici kipinde, "İç kullanım" ibareli; ölçüt
   dönem içinde iade edilmiş FARKLI eser; sayı ve okul no basılmaz; ağa, panoya, E9'a ve E12'ye
   girmez (profil yasağı testleri). Kaynak taramasının sınırı TB37.
7. **Dışa aktarım şeması** (`export_schema`, `docs/disa-aktarim.md`, sürüm `v1`): içe aktarım
   sözlüğünün üst kümesi (ilk on altı sütun aynı başlıklarla), 35 sütun; sayfalar Bilgi ·
   Katalog · Bölümler · Numara Sayaçları · Üye Özeti. Kişisel veri yoktur (bağışçı ve komisyon
   üyelerinin adları dahil); komisyon kararının yalnız tarihi ve sayısı yazılır.
8. **"Dışa aktarım dosyası" kipi** (`services.export_import`): barkod ve kayıt no korunur,
   sayaçlar dosyanın "Numara Sayaçları"na ilerler; çakışma dört kaynağa karşı (kayıtlı nüsha,
   ayrılmış numara, sayacın gerisi, dosya içi tekrar). Gidiş-dönüş testi kod kapısıdır. Bilinen
   kayıplar TB35. Düzeltme turunda üç kural eklendi (madde 29-31).
9. **E17 Alfabetik katalog dökümü** (`katalog_dokumu`): üç eksen (kaynak adı, yazar — "Soyad,
   Ad", konu — her konu ayrı giriş), TR sıralı, PDF bir eksen + XLSX üç sayfa, bölüm süzgeci.
   Büyük koleksiyonda süre TB36.
10. **E11 Taşınır Kütüphane Defteri dökümü** (`tmy_dokumleri`): nüsha başına satır, kayıt no
    sırasıyla; ciltletilmemiş süreli yayın GİRMEZ (kod kapısı, TMY 10/1-a-4, 15/4); kayıttan
    çıkmış nüsha çıkış tarihiyle kalır.
11. **E11 Yönetim hesabı cetveli hazırlığı** (TMY 34/2-c, 34/3-a — **D1'in F10 kısmı**; OYS'nin
    "10/1-m" atfı yoktur): YALNIZ "yıl sonu sayımı" işaretli ve onaylanmış sayımdan; sayılar
    `selectors_sayim.tmy_34_1`'den (E10'un ekiyle aynı), tutarlar birim fiyatı kayıtlı
    nüshalardan; not "Sayım kurulunca onaylanan Taşınır Sayım ve Döküm Cetveline dayanır;
    resmî cetveller TKYS'dedir."
12. **Kişi dökümü** (KVKK md. 11; `kisi_dokumu`): okul no ile kör indeksten TAM eşleşme ya da
    adla; aynı numaralı birden çok kayıt ayrı aday; döküm SEÇİLEN kişinindir; arama POST
    gövdesiyle; yalnız yönetici kipinde; indirme adında kişi adı yok.
13. **K6 — "Yıl sonu sayımı" işareti** (F9 ekleri K6): taslakta ve onaya dek ayrıntıda
    değişir; işaretsiz sayımın eki "Ara sayım — sayılar cetvele aktarılmaz" başlığını, Excel
    sayfası "Ara sayım" adını alır; künyede "Sayımın türü".
14. **A21 — "Bakanlık sistemi kullanımda"** (Kütüphane Politikası): varsayılan kapalı;
    açıkken ayrılış ve İlişik Listesi hatırlatır; konum cümlesi program o sistemin yerine
    geçmez der.

**Düzeltme turu (27.09.2026).** Bütünleştirme sonrası denetimin yirmi bir bulgusu (ikisi aynı
konu) şüpheyle yeniden doğrulandı: her biri Docker'da sondayla ya da kodun okunmasıyla
sınandı, gerçek olanlar kök nedeninden düzeltildi ve kilitleyen testle bağlandı; tasarım
kararını değiştirecek olanlar düzeltilmedi, kararına sunuldu (K1-K4).

15. **Kişi dökümünde başkasının dosyası — DÜZELTİLDİ (yüksek).** Öğretmene teslim edilen
    kitabı öğrenci kaybedip dosya öğrencinin üyeliğiyle açılınca dosyada hem üyelik hem
    teslim duruyordu; `_dosya_tablosu` personelde `delivery__personnel` koşulunu üyelik
    koşuluna VEYA'yla eklediği için öğrencinin dosyası ve sorumlu notu öğretmenin dökümüne,
    "Yalnız başvuru sahibine verilir" ibaresiyle giriyordu. F7'nin tek kuralı (önce üyelik,
    yoksa teslim alan) `selectors_teslim.person_case_q` adıyla genelleşti ve döküm onu
    kullanır. Test: öğretmenin dökümünde dosya ve not YOK, öğrencininkinde VAR; üyeliksiz
    teslim dosyası öğretmenindir.
16. **Kişi dökümünün kapsamı — DÜZELTİLDİ.** Belge KVKK md. 11/1-a'yı alıntılıyor ama neyi
    aramadığını söylemiyordu. Not eklendi (`KAPSAM_NOTU`): üyelik, ödünç, kişiye bağlı dosya
    ve teslim kayıtlarını kapsar; serbest metindeki adlar (üyeliksiz dosyanın sorumlu notu,
    kurul ve komisyon üyeleri, onaylayan, bağışçı) aranmaz. Kılavuz aynısını yazar. Sorumlu
    notunda adla arama yapılmadı (K4 — karar (i)(a): yapılmaz).
17. **Kişi dökümünde bölünen tarih ve bedel — DÜZELTİLDİ.** %10'luk "İade tarihi" sütunu
    gg.aa.yyyy'yi son hanesinden ("12.10.202" / "6"), %9'luk "Bedel" beş haneli tutarı
    bölüyordu. Sütunlar 12/12'ye çıktı; gerçek uzunlukta veriyle `hucre_satirlari` testi ve
    yatay taşma testi (CLAUDE.md §3).
18. **E20 ekranının açıklaması — DÜZELTİLDİ.** Programın kendi cümlesi ödünç sırasını "en çok
    kitap okuyan öğrenciler" diye sunuyordu (sözlük: ödünç ≠ okuduğu kitap). Yeni metin
    (`E20_ACIKLAMASI`): "Okul, Uygulama Kılavuzu 7'deki ödül önerisini uygulamak isterse
    karar vermesine yardım eden iç çıktı. …". Yasak kalıp `/en çok (kitap )?okuyan/i`;
    Kılavuz 7'nin cümlesi alıntı olduğu için taramadan çıkarılır (kılavuz ve ekran testi).
19. **Ara sayımın eki cetvel sütununu basıyordu — DÜZELTİLDİ (K6 kod kapısı).** İşaretsiz
    sayımın ekinde "Gelecek yıla devir" satırı, ona göre "Fark" ve cetvelin "Gelecek Yıla
    Devir" sütununu anlatan not (`GELECEK_YIL_NOTU`) kalıyordu. Artık yalnız yıl sonu
    sayımında basılır (PDF ve Excel); ara sayımda "Sayımda bulunan miktar" ve "Onayda hasar
    nedeniyle kayıttan düşülen" kendi satırlarıdır, "Kayda göre yıl sonu" yerine "Kayda göre,
    belgenin düzenlendiği gün (…)". Kapı testi satırları, notları, PDF metnini ve Excel'i
    sınar.
20. **Ara sayımın tarih iddiası — DÜZELTİLDİ (metin).** "Sayım günündeki ara durum" /
    "yılın o güne kadarki durumu" yanlıştı: `tmy_34_1` kesim tarihi taşımaz, sayılar basım
    anındaki kayıtlardandır (onaydan sonra giren nüsha sayıyı değiştirir — test). Metin
    gerçeğe çevrildi (`ARA_SAYIM_SAYILARI`: "Kayda dayanan sayılar belgenin düzenlendiği
    günkü kayıtlardan hesaplanır; sayım gününden sonra yapılan giriş ve çıkışları da
    içerir. …"); `ARA_SAYIM_NOTU` ve kılavuz aynı yönde. Sayılarını sayım gününe kesmek
    ayrı bir seçenekti (K4 — karar (ii)(a): kesilmez).
21. **Cetvel hazırlığı ciltsiz süreli yayını sayıyordu — DÜZELTİLDİ (savunma derinliği).**
    Defterin süzgeci yalnız defterdeydi; `tmy_34_1` ve `management_account_values` doğrudan
    yazılmış eski bir ciltsiz dergi nüshasını "Programa aktarım"da ve (noksan çıkıp
    düşülünce) "Yıl içinde çıkan"da sayıyordu. Süzgeç tektir
    (`selectors_sayim.ciltsiz_sureli_yayin_q`) ve üç hesap da uygular; E10 ekinin kayıt
    tabanlı sayıları da. Test: defter, 34/1 ve cetvel hazırlığı aynı nüsha kümesini görür.
    Modül başlığındaki test dosyası adı düzeltildi.
22. **Onaysız sayım iletisinin dayanağı — DÜZELTİLDİ.** İleti yönetim hesabı cetvelini
    32/9'a bağlıyordu; 32/9 Taşınır Sayım ve Döküm Cetvelidir. Zincir: 34/3-a (hazırlık
    TSDC'ye dayanır) → 32/9 (TSDC kayıtlar uygun hâle gelince düzenlenir) → 32/7 (uygunluğun
    belgeleri) — programda sayımın onayı (noksan düşülür, fazla kayda alınır). İleti, kılavuz
    ve BENIOKU bu zinciri yazar; test metinden doğrular.
23. **Bir mali yılın tek yıl sonu sayımı — DÜZELTİLDİ.** Aynı mali yıl için birden çok sayım
    işaretlenebiliyor, iki ayrı cetvel hazırlığı basılabiliyordu; iptal edilmiş yıl sonu sayımı
    listede "onaylandıktan sonra basılır" diye duruyordu. İşaret (açılışta, taslakta, onaya
    dek ayrıntıda) ve başlatma, aynı mali yılda iptal edilmemiş başka yıl sonu sayımı varsa
    reddedilir ("YYYY mali yılının yıl sonu sayımı zaten var (…). …" — TMY 32/1, 34/2-a).
    İptal edilmiş sayım listelenmez; doğrudan istenirse "İptal edilmiş sayımdan yönetim hesabı
    cetveli hazırlığı basılmaz." Ekran açıklaması (`YIL_SONU_ACIKLAMASI`) ve kılavuz kuralı
    söyler.
24. **Yön. Md. 7 kartının metni — DÜZELTİLDİ.** Kart "kayıttan düşülmemiş" diyor, sözlüğün
    "devredilmemiş"ini atlıyordu. Metin sözlükle eşit (`MD7_SAYIM_KURALI`); kayıp bildirilmiş
    ama kayıttan düşülmemiş kitap sayıya dahildir ve kart bunu SAYIYLA yazar (`lost_books`;
    "Kayıp bildirilmiş ama henüz kayıttan düşülmemiş N kitap bu sayıya dahildir."). Kaybın
    dışlanması K3'e sunuldu — karar (a): sayıda kalır.
25. **Yön. Md. 7 sayım kuralının dayanağı — DÜZELTİLDİ.** BENIOKU ve docstring "kitap"ı
    Yönetmelik 4/1-d'ye dayandırıyordu; 4/1-d "Kütüphane"nin tanımıdır ve aynı madde hem
    dergiyi dışlamaya hem referans kaynağını dahil etmeye gerekçe olamaz (Yön. 16/1-a/b de danışma
    kaynağını kitaptan ayrı bent sayar). Kural artık **programın sayım kuralı** diye yazılır:
    kaynak türü "Kitap", danışma kitapları dahil; Yönetmelik "kitap"ı tanımlamaz.
26. **E17'de kurum yazarı — DÜZELTİLDİ.** "Millî Eğitim Bakanlığı" "Bakanlığı, Millî Eğitim"
    diye basılıp B harfinde sıralanıyordu. `keys.is_corporate_author`: en az iki sözcük ve son
    sözcük kurum sözcüğüyse (Bakanlığı, Kurumu, Müdürlüğü, Başkanlığı, Üniversitesi, Derneği,
    Vakfı, Yayınları, Yayınevi, Merkezi, Enstitüsü …) ad ters çevrilmez, adıyla sıralanır ve
    yer numarası adın ilk harflerini alır ("371.3 MİL"). D11 sezgisinin inceltilmesidir: yer
    numarası elle değiştirilebilir kalır; listenin kapsamadığı kurum adı kişi adı gibi işlenir.
27. **E17'de bölümsüz eserler — DÜZELTİLDİ.** "Bölüm bölüm basabilirsiniz" denirken bölümü
    yazılmamış eserler hiçbir bölüm çıktısına girmiyordu. Seçicide **"Bölümü yazılmamış"**
    (uç `section=0`, `katalog_dokumu.SECTION_NONE`; seçenek bölümsüz eser varken görünür —
    özet `unsectioned_works`).
28. **A21 tek kişilik ayrılışta — DÜZELTİLDİ.** Hatırlatma Ayrılış Havuzu'nda ve İlişik
    Listesi'nde vardı; Kişiler ekranındaki "Ayrıldı olarak işaretle" onayında yoktu (§9-8
    ayrılışın yolunu ayırmaz). Onay penceresi, ayar açıkken `AYRILIS_HATIRLATMASI`'nı yazar
    (`useBakanlikSistemi`); vitest, kılavuz.
29. **Dışa aktarım dosyası "Excel listesi" yolunda — DÜZELTİLDİ (yüksek).** Varsayılan kipte
    dosya tanınmadan kabul ediliyordu: bütün nüshalar yeni numara alıyor, numaralar eski
    etiketlerle aynı aralıkta ama başka sırayla verildiği için okutulan eski etiket başka
    kitabı açıyor, kayıttan çıkmış ve kayıptaki nüsha "Rafta" açılıyordu; ardından doğru kiple
    yeniden denemek de "kayıtlı nüshada" diye reddediliyordu. Olağan yol dosyayı "Bilgi"
    sayfasından tanır ve reddeder (`export_import.is_export_file`,
    `EXPORT_FILE_AS_LIST_MESSAGE`). `docs/disa-aktarim.md`'deki "olağan Excel içe aktarımına
    da verilebilir" paragrafı, Bilgi sayfasının notu ve şema belgesi düzeltildi; test ters
    çevrildi.
30. **Reddedilen satırın numarası yanıyordu — DÜZELTİLDİ (hepsi ya da hiçbiri).** Sayaç
    dosyanın "Numara Sayaçları"na ilerlediği için ilk uygulamada reddedilen satır (ör.
    okunamayan tarih) dosya düzeltilince "sayacın gerisinde" diye bir daha aktarılamıyor,
    kitap yeni etiket istiyordu. Dışa aktarım kipinde aktarılamayan satır varken uygulama
    reddedilir (`ROWS_NOT_IMPORTED_MESSAGE`; tek işlem, sayaç ilerlemez); ekranda Uygula
    kapalıdır ve nedeni yazar (`aktarilmayanSatirEngeli`). Düzeltilemeyen satır dosyadan
    silinir (o kitap sonra yeni etiketle kaydedilir). Test: bozuk dosya reddedilir, hiçbir
    şey yazılmaz; özgün dosya bütün numaralarıyla aktarılır.
31. **Dolu kataloğa aktarım eserleri çoğaltıyordu — DÜZELTİLDİ.** Eşleştirme yapılmadığı
    için nüshasız eserler (e-kitap) her uygulamada yeniden açılıyor, kısmen aktarılmış eserin
    nüshası ikiz esere bağlanıyordu. Katalogda canlı eser varken önizleme de uygulama da
    reddedilir (`ensure_empty_catalog`, `NOT_EMPTY_MESSAGE`; aynı dosya daha önce
    uygulanmışsa ileti bunu da söyler). Belge ve ekranın "boş bir kuruluma" dediği artık
    zorlanır.
32. **Bağış dışı edinimin kararı düşüyordu — DÜZELTİLDİ.** Satın alma, Bakanlık gönderimi ve
    değişimin "Kaynak seçimi" kararı dosyaya yazılıyor ama geri yüklemede sessizce
    kayboluyor, kararı farklı iki satın alma tek edinime birleşiyordu. Karar her yolda tarih
    ve sayısıyla yeniden kurulur (bağışta "Bağış değerlendirme", öbür yollarda "Kaynak
    seçimi") ve edinim anahtarına her yolda girer. Şema değişmedi (sürüm `v1`); kararın türü
    dosyada olmadığı için bağış dışı yola bağlanmış bir "Bağış değerlendirme" kararı "Kaynak
    seçimi" olarak döner (TB35 c).
33. **Üye özeti eşiksiz — KARARA SUNULDU (K1); KARARA BAĞLANDI (27.09.2026, seçenek (b) —
    madde 36).** Aynı bulgu iki kez geldi. İstatistik ve E9, k'dan az aktif üyesi olan türün
    sayısını gizliyor; Dökümler'deki Üye Özeti ve dışa aktarım dosyasının "Üye Özeti" sayfası
    türe ve şubeye göre sayıyı eşiksiz veriyor. Ödünç kırılımları farklı üye eşiği ve
    tamamlayıcı gizlemeyle korunduğu için ödünç sayısı türetilemez; açıkta kalan üyelik
    bilginin kendisi ve iki çıktı arasındaki kural çelişkisidir. Tasarım §8.4 yalnız "kişisiz"
    der; hangi kuralın doğru olduğu tasarım kararıdır — bu turda kod değişmedi. *Karar:
    üyelik sayısı ödünç verisi değildir; üye özeti eşiksiz kalır, İstatistik ve E9'daki aktif
    üye gizlemesi kaldırıldı (çelişki bu yönde giderildi).*
34. **İstatistiğin serbest dönemi — BELGELENDİ, KARARA SUNULDU (K2); KALAN RİSK OLARAK KABUL
    EDİLDİ (27.09.2026, seçenek (a)).** Örtüşen dönemlerin farkı tek sorgudaki tamamlayıcı
    gizlemeyi aşabiliyor; kısa dönemde toplamlar eşiksiz. Ekran yalnız yönetici kipindedir,
    çıktısı yoktur ve aynı kişi adlı ödünç kayıtlarını zaten görür; konu ekseni yoktur. Kalan
    risk TB38; modül belgesi sınırı söyler.
35. **Kapı.** Değişen alanların testleri (kişi dökümü, dökümler, sayım belgeleri ve sayım,
    dışa aktarım, istatistik, profil yasağı, metin testleri), ruff, ruff format, mypy (356
    dosya), ön yüz `typecheck`, `eslint`, `prettier --check` ve ilgili vitest (raporlar,
    dökümler, kişiler, kılavuz, sayım, kütüphane) yeşil; ardından tam `bash scripts/gates.sh`
    yeşil (27.09.2026): backend `pytest` 4042 geçti, 2 atlandı; masaüstü + paketleme 658
    geçti, 2 atlandı; ruff, ruff format, mypy (356 dosya); ön yüz typecheck, eslint, prettier,
    vitest 121 dosya / 1313 test (kapsam: satır %95,49, dal %87,35). Genişletilmiş depo
    sızıntısı taraması (izlenen + izlenmeyen 886 dosya) bulgusuz. Göç değişmedi.

**Kullanıcı kararları (27.09.2026).** Dört konu kullanıcıya seçenekleriyle sunuldu; seçilen
seçenek ve uygulanan her maddenin başındadır. Seçenekler kayıt için olduğu gibi kalır.

- **K1 — Üye özetinde eşik. KULLANICI KARARI (27.09.2026): SEÇENEK (b) "GİZLENMESİN",
  UYGULANDI (madde 36).** Üyelik sayısı (türe ve şubeye göre kaç kişinin üyeliği sürüyor)
  ödünç verisi DEĞİLDİR ve profil yasağının konusu sayılmaz. Üye özetine eşik getirilmedi;
  İstatistik ve E9'daki aktif üye gizlemesi KALDIRILDI. Sınır: ödünçten türeyen bütün
  eşikler (üye türü ve sınıf düzeyi ödünç kırılımlarında en az k farklı üye, tamamlayıcı
  gizleme `_gizlenenler`, çok okunanlar eşiği, şube × konu yasağı) AYNEN kalır; eşiksiz olan
  yalnız salt üyelik sayısıdır; öneri (a) seçilmedi. Seçenekler: (a) Üye özetine de k kuralı:
  türde 0 < n < k ise "—"; şube satırlarında da eşik ve toplamdan geri hesap olmasın diye
  tamamlayıcı gizleme ("Sınıfı yazılı olmayan" dahil) — dışa aktarım dosyasının "Üye Özeti"
  sayfası da aynı; (b) üyelik sayısı profil yasağının konusu değildir (ödünç verisi
  taşımaz): üye özeti eşiksiz kalır, İstatistik ve E9'daki aktif üye gizlemesi kaldırılır ya
  da gerekçesi "yalnız bu ekranda, ödünç kırılımının yanında" diye daraltılır; karar sözlük
  §4.17 ve kılavuza yazılır. **Öneri (a):** okul dışına verilebilen dosyada "9/A: 1 üye" gibi
  küçük grupları göstermemek veri en aza indirme ilkesine uyar ve iki çıktıyı eşitler.
- **K2 — İstatistiğin serbest tarih aralığı (TB38). KULLANICI KARARI (27.09.2026): SEÇENEK
  (a) "KALSIN".** Serbest tarih aralığı kalır, TB38 kalan risk olarak kabul edildi; kod
  değişmedi. Seçenekler: (a) Kalan risk olarak kabul (bugünkü davranış); (b) dönemi
  ay/dönem/ders yılı hizasına bağlamak ve
  farklı üye sayısı k'dan azken "Verilen ödünç", "Ödünç alan farklı üye" ve aylık toplamları da
  gizlemek (ekran değişir). **Öneri (a):** eşik yönetici karşısında bir gizlilik sınırı
  değildir; ekranın çıktısı yoktur ve konu ekseni yoktur.
- **K3 — Yön. Md. 7 kartında kayıp nüsha. KULLANICI KARARI (27.09.2026): SEÇENEK (a).** Kayıp
  bildirilmiş ama kayıttan düşülmemiş kitap sayılır ve `lost_books` ile ayrıca yazılır
  (bugünkü davranış); kod değişmedi. Seçenekler: (a) Bugünkü gibi: kayıp bildirilmiş ama
  kayıttan düşülmemiş kitap kayıtta olduğu için sayılır, kart sayısını ayrıca yazar (madde 24); (b) "elde bulunan" kaybı dışlar (Yön. Md. 7 sayısı ile istatistiğin "Elde
  bulunan nüsha"sı ayrışır, sözlük satırı değişir). **Öneri (a):** kayıt, kayıttan düşme
  onayına dek nüshayı taşır (F7, F9 LOST uzlaştırma); kart bilgi verir, hüküm kurmaz.
- **K4 — Kişi dökümünde serbest metin ve ara sayımın kesim tarihi. KULLANICI KARARI
  (27.09.2026): (i) SEÇENEK (a) VE (ii) SEÇENEK (a).** Kişi dökümünde serbest metinde ad
  araması yapılmaz, yalnız kapsam notu durur; ara sayım ekinin sayıları belgenin düzenlendiği
  günün kayıtlarındandır ve metin bunu söyler (bugünkü davranış); kod değişmedi. Seçenekler:
  (i) Serbest metin: (a) bugünkü gibi yalnız not (madde 16); (b) yönetici kipinde çözülmüş
  sorumlu notlarında seçilen kişinin adıyla TR katlamalı arama yapıp eşleşmeyi
  "adla eşleşen serbest metin — doğrulayın" diye ayrı tabloya koymak. **Öneri (a):**
  ad araması yanlış eşleşmeyle başka kişinin notunu belgeye taşıyabilir. (ii) Ara sayımın
  eki: (a) bugünkü gibi — sayılar belge günündendir ve metin bunu söyler (madde 20); (b) kayıt
  tabanlı sayıları sayımın onay gününe kesmek. **Öneri (a):** ara sayımın sayıları cetvele
  aktarılmaz; kesim, satır adlarını ve `tmy_34_1`'i ikiye böler.

**Karar turu (27.09.2026).** K1-K4 kararlarının uygulanması:

36. **K1 — aktif üye sayısı eşiksiz.** `selectors_yil_raporu._aktif_uyeler` eşiksiz sayıları
    döndürür (`None` üretmez; `k` parametresi kalktı); E9 şeması **3**
    (`SCHEMA_VERSION`; `AKTIF_UYE_ESIKSIZ_SURUM = 3`). İstatistik dolaşım hesabını E9'dan
    aldığı için (`_dolasim`, tek kaynak) aynı değişikliği kendiliğinden taşır; İstatistik
    şeması 1 kaldı (F10 yayımlanmadı). **Dondurulmuş eski rapor:** şema 2 ile sonlandırılmış
    raporun sayıları yeniden hesaplanmaz; `active_members`'taki `None` belgede "—" basılmaya
    devam eder ve ödünç notundaki "{k} kişiden az aktif üyesi olan türün sayısı da
    gösterilmez." cümlesi YALNIZ şeması 3'ten küçük raporda basılır (`yil_raporu_belgesi._odunc`,
    `schema` parametresi); yeni raporda bu cümle yoktur. Ekran: İstatistik'in "Aktif üye
    (bugün)" sütunu düz sayı yazar; eşik açıklaması "… kişiden az aktif üyesi olan türün
    sayısı da gösterilmez" yerine "Aktif üye sayısı ödünç verisi değildir; eşiksiz yazılır."
    der. Tipler: `raporlar/api.ts` `number`; `ayiklama/api.ts` dondurulmuş eski rapor için
    `number | null` (yorumunda nedeni). Ödünçten türeyen eşikler değişmedi: üye türü ve sınıf
    düzeyi kırılımı, `_gizlenenler`, çok okunanlar, şube × konu yasağı. Kılavuz (Yıl Sonu
    Raporu, Raporlar → İstatistik, Dökümler → Üye Özeti), sözlük (E9 satırı, §4.16 İstatistik,
    §4.17 Üye özeti), `docs/disa-aktarim.md` ve modül belgeleri karara göre yazıldı; CLAUDE.md
    §4 "bulgu DEĞİL" tablosuna satır eklendi. **Testler:** `test_yil_sonu_raporu.py`
    `TestAktifUyeSayisiEsiksiz` (tek öğretmen üye `active_members["TEACHER"] == 1` görünür,
    aynı öğretmenin ödüncü üye türü kırılımında gizli kalır ve türetme denetimi geçer; ödünç
    almamış üye sayılır, sonlanmış üyelik sayılmaz) ve eski "tek öğretmen üye gizli"
    beklentilerinin tersi; `test_istatistik.py` aynısını API yanıtında; `test_yil_raporu_belgesi.py`
    yeni raporda "Öğretmen: 1" ve eski cümlenin yokluğu, şema 2 ile dondurulmuş raporda "—" ve
    eski cümle; vitest (`RaporlarPage.test.tsx`, `KilavuzPage.test.tsx`). K2, K3, K4'te kod
    değişmedi; modül belgeleri ve TB38 kararı anar.
37. **Kapı.** Hedefli koşular (yıl sonu raporu, belgesi, istatistik, ayıklama uçları, profil
    yasağı, rapor ve döküm metinleri, dışa aktarım — 135 test; vitest raporlar, kılavuz,
    ayıklama, dökümler — 214 test) yeşil; ardından tam `bash scripts/gates.sh` yeşil
    (27.09.2026): depo sızıntısı (832 izlenen dosya) bulgusuz; backend `pytest` 4046 geçti, 2
    atlandı; masaüstü + paketleme 658 geçti, 2 atlandı; ruff, ruff format, mypy (356 + 52 + 15
    dosya); ön yüz typecheck, eslint, prettier, vitest 121 dosya / 1314 test (kapsam: satır
    %95,49, dal %87,33). `makemigrations --check --dry-run`: "No changes detected" — göç
    değişmedi.

**F11 ekleri — S kolu: saklama ve anonimleştirme (27.09.2026).** §6.4'ün uygulanması; tek
göç `0010_saklama_ve_belge_izi` (bu fazın tek model değişikliği). Kurallar
`apps/kutuphane/services/saklama.py`'dedir, testler `tests/test_saklama.py` ve
`tests/test_saklama_uclari.py`. **D13 kapandı** (§13), **TB16 kapandı** (teknik borç).

- **S-1 — §6.4 tablosu bir kural kümesidir.** Süreler `LibraryPolicy`'dedir (öbür dört süreyle
  aynı kalıp, 1-10 yıl): yeni alan `retention_years_left_person` (KULLANICI KARARI
  27.09.2026: ayrılış + 2 yıl). Ayrılmış kişi (üye olmuş ya da olmamış) KATI silinir; sona
  ermiş üyeliğin kapalı ödünç ve dosya bağları koparılır ve üyelik satırı silinir (kartı
  `CardRevocation`'a "Üyelik silindi" ile yazılır — okutulursa "iptal edilmiş kart";
  `IssuedCard` kalır); aktif üyenin iade edilmiş ödünçleri ders yılı sonu + 1 yıl (A3);
  kapanmış dosya kapanış + 2 yıl; kapanmış öğretmen teslimi geri alma + 2 yıl (AÇIK
  GÜNCELLEMEYLE, `on_delete`'e güvenilmez). "İade edilmiş ödünç" = "İade edildi" ya da "Kayba
  dönüştü" (kapanış anı). **"Ders yılı sonu"**: iade gününü kapsayan ders yılının bitişi; yaz
  arasındaki iade bir sonraki ders yılının bitişine sayılır; ders yılı tanımlı değilse izleyen
  30 Haziran. Kişi ancak bütün üyelikleri silinebilir ve bütün öğretmen teslimlerinin bağı
  aynı tetikte koparılabilirken silinir (PROTECT); değilse bekler (`persons_held`).
- **S-2 — D13: temizlenen metinler.** Ödünçte `override_reason`, `override_note` ve kartsız
  ödünç gerekçesi (`cardless_reason` — kapalı liste ama şifreli gerekçe); kişisiz `cardless`
  işareti kalır (DB kısıtı anonimleştirilmiş ödüncte boş gerekçeye izin verir). Dosyada
  `responsible_note`. Üç tabloda `anonymized_at` + tutarlılık kısıtları
  (`ck_loan_anonymized`, `ck_lossdamagecase_anonymized`, `ck_delivery_anonymized`).
- **S-3 — kişi bağı F7'nin tek kuralıyla tutarlı.** Anonimleştirilmiş dosya hiçbir kişiye
  yazılmaz: `person_case_q`, `section_case_q`, `case_person` ve ilişik anahtarı
  `anonymized_at`'e bakar — üyelik bağı koparılınca `membership__isnull` doğru olur ve süzgeç
  olmasa öğrencinin anonimleştirilmiş dosyası teslim bağı üzerinden ÖĞRETMENE yazılırdı (F10
  düzeltme turu 15'in kurgusu; testli). Dosyanın ödünç ve teslim bağı KALIR (o satırların
  kişi bağı kendi süreleriyle koparılır); öğretmen tesliminin bağı, kişiyi o teslimden bulan
  (üyeliksiz) ve henüz anonimleştirilmemiş dosya varken koparılmaz — dosya kendi süresinden
  önce kişisini yitirmesin. (Düzeltme turu D-1, D-3: teslim bağı belge no düzeyinde; bekletme
  iki yönlüdür — dosya da teslimini, ödünç de dosyasını bekler.)
- **S-4 — sapma: şube (sınıf kitaplığı) teslimi.** §6.4 "alan bağı koparılır" der; şube kişi
  değildir (§6.3 "açık kalanlar"), bağı kalır. Yalnız öğretmen teslimi anonimleştirilir.
- **S-5 — açık yükümlülük (kod kapısı).** Açık ödünç, açık teslim ve AÇIK dosya — "Bedel
  teslim alındı"da bekleyen dahil (okulun açık işi; §6.4 "sessizce silinmez") — olan kişi ve
  üyelik aday olmaz; tetik her kişi için `persons.open_obligations` ve `deletion_blocks`'u
  yeniden sorar, biri doluysa bütün tetik geri sarılır (testli). Kullanıcının "Sil"i kendi
  kuralıyla kalır (F7: bedeli teslim alınmış dosya "Sil"i engellemez) — saklama tetiği daha
  sıkıdır.
- **S-6 — çalışma biçimi.** Gün değişimi kapısına `saklama-taramasi` işi (hiçbir kaydı
  değiştirmez; kişisiz özet ve onay bekleme başlangıcı `RetentionState`'e; tetikte
  silinemeyen güncelleme öncesi yedeği yeniden siler — düzeltme turu D-7: ADIYLA, dosya
  zamanına bakmadan). Genel Bakış: **"Saklama Süresi Dolan Kayıtlar"** ve
  **"Bedel Bekleyen Dosyalar"** (bir yılı geçen bedel adımı — yıllık hatırlatma). Ayarlar →
  **Saklama**: kişisiz önizleme, adlar yalnız "Silinecek kişileri göster" ile, "ne kalır",
  son işlem, yedeklerdeki kalıntı. Onay: yönetici parolası + "geri alınamaz" kutusu +
  önizlemenin **parmak izi** (SHA-256 — liste arada değiştiyse 409 `saklama_listesi_degisti`,
  hiçbir şey yazılmaz). Uçlar yönetici kipinde; görevli izin listesi DEĞİŞMEDİ; tetik kişi
  yazan uçlar listesindedir (`RequiresAdminPassword`).
- **S-7 — tetik: tek işlem ve yedekler.** Sıra: `pre-anonim-<tarih>-<saat>.kdbak` (alınamazsa
  tetik ÇALIŞMAZ; saat, aynı gün ikinci tetiğin sabahki yedeği yeniden kullanmaması içindir —
  sözleşmedeki `pre-anonim-<tarih>` adına ek) → tek `transaction.atomic` (liste yeniden
  hesaplanır ve parmak iziyle karşılaştırılır) → işlem kalıcı olunca tetik ANINDAN eski
  `pre-migrate` yedekleri silinir (ölçü dosyanın yazılma zamanı) → `wal_checkpoint(TRUNCATE)`.
  `desktop/backup.py` rotasyonu `pre-anonim`i günlük yedekler gibi 14 gün tutar. Geri
  yüklemenin kenara aldığı `db-onceki-*` dosyalarına ve indirilen yedeklere program dokunmaz:
  Saklama ekranı sayılarını, kılavuz ve aydınlatma metni akıbetini söyler. *(Karar turu KT-3
  ile değişti: tetik `db-onceki-*`'nin 14 günden eskilerini siler; indirilen yedeklere yine
  dokunmaz.)*
- **S-8 — 6 ay.** Onay beklemesi, adayların ilk tespit edildiği günden ölçülür (`pending_since`;
  aday kümesi boşalınca ve tetikten sonra sıfırlanır). Süre dolunca Genel Bakış kartında ve
  Saklama ekranında kapatma düğmesi olmayan uyarı; işlem onaylanınca kalkar.
- **S-9 — `BelgeIzi` ve ibare (KM-12, kod kapısı).** İz bırakan belgeler: E5, E6, E15 teslim
  listesi ve geri alma dökümü (kişiyi adıyla anan, ıslak imzalı belgeler; E7 ve E10'daki adlar
  §6.4 kapsamında değildir). İz kişisizdir (tür, tarih, belge no ya da dosya numarası, satır
  sayısı, PDF'in SHA-256'sı) ve görünümde yazılır — belge üreticileri veritabanına yazmaz, iz
  yazılamazsa belge yine verilir. Anonimleştirilmiş kayıttan (dosyanın ya da teslimin bağı
  kopmuşsa) yeniden üretilen belgede kişi alanı "Anonimleştirildi" ve antetin altında
  **"Anonimleştirilmiş kopya — ıslak imzalı asıl nüsha okul arşivindedir"** (§6.2 metni,
  `documents/base.html`); iz `anonim_kopya` işaretlidir. Anonimleştirme izlere dokunmaz.
- **S-10 — dondurulmuş sonuçlar.** Çok okunanların kapanmış penceresi ve sonlandırılmış E9
  anonimleştirmeden sonra değişmez (test: beş farklı üyeli pencere, bütün bağlar koparılır,
  yeniden hesap, aynı sıra; E9 `review_stats` aynı). Kişisiz ödünç satırı kalır;
  sonlandırılmamış (taslak) raporun "farklı üye" sayısı bağı koparılan ödünçleri saymaz
  (`_dolasim` zaten böyleydi).
- **S-11 — TB24 değerlendirmesi.** `secure_delete` + tetik sonrası `checkpoint(TRUNCATE)`
  anonimleştirmenin artığını WAL'den temizler (testli); `VACUUM` eklenmedi (özel kilit, dosya
  boyu kadar yer, kazancı kuramsal) — TB24 gerekçesiyle kalır.
- **S-12 — aydınlatma metni (E13)** §6.4 kapsamını aynen yazar: süreler politikadan, KVKK
  4/2-d alıntısı (metinden doğrulandı) ve 7/1 atfı, onay ve altı ay, bedel dosyasının yıllık
  hatırlatması, belge ibaresi, yedek süreleri ve tetiğin güncelleme yedeklerini silmesi.

**F11 ekleri — B kolu: bakım — yedek, sürüm, görev devri, güncelleme (27.09.2026).** Model
alanı ve göç YOK (bu kolun hiçbir kararı veritabanına yazmaz).

- **B-1 — Dış yedek hatırlatması (§16 risk 13).** Son şifreli yedek indirmesinin anı
  veritabanında değil veri dizinindeki `dis-yedek.json`'dadır (`apps/okul/services/dis_yedek.py`):
  dış yedek bu bilgisayarın fiziksel olgusudur — veritabanında olsaydı geri yükleme onu geri
  sarar, yeni bilgisayara taşınan veri "dış yedek alındı" derdi. Olayın kendisi
  `encrypted_backup.create_encrypted_backup`'tır (program dosyanın USB'ye kopyalandığını
  bilemez; kart "son indirme"yi söyler). Hatırlatma: son indirmeden 30 gün (ayar 7-90) sonra;
  hiç indirme yoksa parola kurulumundan (`guvenlik.json` oluşturma damgası) 7 gün sonra.
  Uç `GET/PUT backups/external/` (kilit ve kip keser); Genel Bakış kartı **Şifreli Yedeği USB
  Belleğe Alın**, süre ayarı Güvenlik → Şifreli Veritabanı Yedeği kartında. Yazma hatası
  indirmeyi durdurmaz.
- **B-2 — Temiz makinede geri yükleme provası (kod kapısı).** Gerçek süreçlerle
  (`desktop/tests/test_geri_yukleme_provasi.py` + alt süreç betiği `prova_betigi.py`):
  eski makinede parola + doğrulanmış anahtar + uydurma kişi/katalog/üyelik/açık ödünç + dış
  yedek; boş veri dizininde `--geri-yukle` (parolayla ve kurtarma anahtarıyla ayrı ayrı) →
  `--autotest` → aynı parola/anahtarla kilit → çözülmüş adlar, okul no, katalog, üyelik ve açık
  ödünç birebir. Kart defteri: taşınan `verilmis-kartlar.txt` yedekten sonra verilmiş kartı
  korur; aynı bilgisayarda eski yedeğe dönüş defteri değiştirmez; defter taşınmazsa güvence
  kalmaz (TB33 — bu sınır da testli ve taşıma kontrol listesinin gerekçesidir).
- **B-3 — Eski exe yeni DB'yi açmaz: ikinci hat (§4.2-7).** Geri yükleme sürüm damgasını
  sildiği için damga tek başına yetmiyordu: daha yeni sürümün yedeği eski programa geri
  yüklenince program açılıyordu. `desktop.django_bootstrap.unknown_applied_migrations` +
  `desktop.version.ensure_no_unknown_migrations` göç ve göç öncesi yedekten önce koşar; çıkış
  kodu 4 ve başlık aynıdır, ileti "…tanımadığı değişiklikler…" der. Uçtan uca testler
  (`test_eski_surum_kapisi.py`): damga + göç kaydı + yanlış alarm yok (kaldırılmış uygulama);
  `docs/kurulum.md` §10.4 ve §11.
- **B-4 — Görev devri tek akış (§4.4 F11 eki).** `app_password.start_handover` + `library/handover/`
  uçları + Güvenlik → **Görev Devri** kartı; E18 `apps/kutuphane/gorev_devri.py` +
  `documents/gorev_devri_notu.html` (gerçek uzunlukta veriyle en çok iki sayfa). Uçlar
  `library/` önekindedir: kütüphane uç testi bütün uçların bu önekte olmasını ister ve açık
  işler özeti kütüphane modellerini okur (`okul` `kutuphane`'yi import etmez). Notun atıfları
  metinden doğrulandı: KVKK 12/4 (görevden ayrılınca da süren gizlilik), BSG Yönergesi 6/4 (çalışma
  sona erince şifrelerin ve donanımın iadesi, erişim haklarının kaldırılması). "İmha"
  kullanıcı metninde yok (sözlük §1): eski kâğıt "yırtılarak yok edilir".
- **B-5 — TB17/TB23 değerlendirmesi.** DEK döndürme v1 dışında kalır (gerekçe teknik borçta:
  kör indeks, `IssuedCard`/`CardRevocation`, yedeğe girmeyen kart defteri, yedek anahtarı ve
  programın erişemediği USB yedekleri); iki kalem açık, belge ve kılavuz sınırı sayılarıyla
  yazar.
- **B-6 — Güncelleme (karar 1, F5 ekleri 15 kapandı).** Kod hedefi GitHub'da kalır; T11 v4,
  CLAUDE.md §1/§3/§6, §2.3, §12, §17 düzeltildi. Ulaşılamama iletisi kullanıcı kararındaki
  metindir (`updates.ULASILAMADI_MESAJI`; 403/429 ve okunamayan yanıt — engelleme sayfası —
  da indirme alanını anar). Hizmetin adı Güncelleme ekranının açıklamasında geçmez (sözlük
  "Sürüm"), iletide ve Hakkında'da geçer. Açılışta dış istek yok: kaynak düzeyinde kapalı
  liste (`apps/okul/tests/test_dis_istek_kapilari.py` — ağ istemcisi import eden modüller ve
  güncelleme işlevlerini çağıranlar) + gerçek açılışta ağ tuzağı
  (`desktop/tests/test_acilista_dis_istek.py`, tuzağın kendini sınaması dahil). `version_key`
  iki kopyasının eşitliği testlidir (`test_updates.py::test_version_key_iki_kopyasi_aynidir`).

**F11 ekleri — ekranlar ve iki kolun bağlantıları (27.09.2026).** Göç DEĞİŞMEDİ (tek göç
`0010_saklama_ve_belge_izi` kalır); görevli izin listesi değişmedi.

- **E-1 — görev devri ↔ saklama.** Görev devrinin açık işler özetine (Görev Devri kartı ve
  E18) **"Saklama süresi dolmuş, onay bekleyen kayıt"** satırı eklendi (`gorev_devri.acik_isler`
  → `saklama.plan_hesapla`, kayıt yazmaz, yalnız sayı): onay ve altı ay sınırı görevi devralana
  kalır. E18 açık işleri ikişer basar; satır sayfa bütçesini değiştirmez (en çok iki sayfa testi
  yeşil).
- **E-2 — E18 `BelgeIzi` bırakmaz (B kolunun açık sorusu, karar).** İz, KM-12'deki "arşiv
  yükümlülüğü ize, KVKK yükümlülüğü içeriğe" ayrımı içindir: kişiyi adıyla anan ve saklama
  süresiyle anonimleştirilen kayıttan yeniden basılabilen belgeler (E5, E6, E15). E18'in adları
  hiç saklanmaz, yeniden basımı anonimleştirmeden etkilenmez; devir ve doğrulama damgası
  `guvenlik.json`'dadır. `BelgeTuru`'na yeni değer ve göç eklenmedi.
- **E-3 — "ne silinecek" önizlemesi.** Saklama ekranında "Süresi Dolan Kayıtlar" iki gruptur:
  **"Silinecek"** (kişi kaydı, sona ermiş üyelik kaydı) ve **"Kişiyle bağı koparılacak (kayıt
  kalır)"**; onay penceresi aynı ayrımı tekrarlar. "Silinecek kişileri göster" artık kişi kaydı
  silinecekleri VE kişi kaydı kalıp yalnız sona ermiş üyelik kaydı silinecekleri ayrı tablolarda
  verir (`saklama.silinecek_kisiler` → `scope` "person" | "membership" + `terminated_at`; aynı
  plandan, tetikle birebir); "Adları gizle" listeyi kapatır, önizleme yenilenince adlar düşer.
- **E-4 — saklama ↔ dış yedek.** İşlem USB bellekteki yedeklere dokunamaz. "Son İşlem" kartı,
  son şifreli yedek indirmesi (`backups/external/`) son tetikten önceyse (ya da hiç yoksa) yeni
  yedeği alıp eskilerini okul müdürlüğünün kararıyla silmeyi söyler ve Güvenlik'e bağlanır;
  tetik sonrası ileti de yeni yedeği ister.
- **E-5 — Görev Devri adım adım.** Kart yalnız o anki adımın işini gösterir; görev devrinin yeni
  anahtarı modül belleğinde **"gorev-devri" kaynağıyla** bekler (`bekleyenAnahtar`) ve KARTIN
  İÇİNDE aynı panelle (`KurtarmaAnahtariPaneli`) saklatılıp doğrulanır — Güvenlik ekranının
  başında yalnız yönlendiren bant durur. Not indirilince 3. adım tamamlanmış görünür.
- **E-6 — güncelleme iletisinin bağlantısı.** Denetim düşünce iletinin altında elle denetleme
  bağlantısı durur: **`https://okulapp.org/kutuphane-defteri/`** (programın sayfası; dosyalar
  indir.okulapp.org'dan iner). `indir.okulapp.org`'un kökü ve `kutuphane-defteri/` öneki dizin
  sayfası vermez (27.09.2026 denetimi: 404) — bağlantı oraya verilemezdi. Bağlantı
  `target="_blank"` ile açılır; pywebview onu dış tarayıcıda açar (`OPEN_EXTERNAL_LINKS_IN_BROWSER`
  varsayılanı); program o adrese istek atmaz. Sayfa §17'deki ilk site eklemesiyle yayına girer
  (F12); o güne dek bağlantı 404 verir. Ön yüzdeki ileti ile sunucununki eşitliği testlidir
  (`test_on_yuz_sabitleri.py`).
- **E-7 — Şifreli Veritabanı Yedeği kartı** hatırlatmanın durumunu da yazar: süre dolduysa
  "Hatırlatma süresi doldu: …", dolmadıysa "Genel Bakış N gün sonra yeniden hatırlatır.".

**F11 ekleri — kılavuz, sözlük ve kurulum belgesi (27.09.2026).** Kod ve göç değişmedi (üç
küçük metin düzeltmesi dışında: K-5).

- **K-1 — §6.4 "İmha kuralı kılavuzda yazılıdır" = USB bellekteki yedeklerin silme düzeni.**
  Kılavuzun Yedek bölümünde "USB bellekteki yedekler" ve `docs/kurulum.md` §6.3 aynı altı maddeyi
  yazar: İndirilenler'de kopya bırakmama · **son iki yedek** · saklama işleminden sonra yeni yedek
  ve öncekilerin silinmesi · görev devrinden sonra aynısı · belleği elden çıkarmadan önce silme ·
  kayıp bellekte okul müdürlüğüne bildirim (KVKK 12/5 alıntısız; bildirimin gerekip gerekmediğini
  okul müdürlüğü değerlendirir — yedek şifrelidir). Sorumluluk BSG Yönergesi 10/5'e dayanır. "Son iki
  yedek" programın **önerisidir** (metin "Önerilen düzen" der, okul müdürlüğü başka düzen
  belirleyebilir; `docs/mevzuat/BENIOKU.md` §4). Kullanıcı metninde "imha" yoktur (sözlük §1
  "Silme ve imha"). *("Son iki yedek" önerisi KULLANICI KARARI 27.09.2026 ile onaylandı —
  karar turu KT-4.)*
- **K-2 — elle konan yedek dosyası kalıntısı.** `rotate_backups` yalnız kendi adlarını yönetir;
  taşımada yedek klasörüne kopyalanan `kutuphane-defteri-yedek-*` dosyası hiç silinmez ve §6.4'ün
  "yedeklerdeki kalıntı" listesinde yoktu. Kod değişmedi: taşıma listesi (kılavuz, kurulum §7 madde 5)
  sayılar tutunca o dosyanın silinmesini ister; saklama bölümü ve kurulum §6 programın elle konan
  dosyaya ve `db-onceki-*`'ye dokunmadığını söyler. *(`db-onceki-*` için karar turu KT-3 ile
  değişti: tetik 14 günden eskileri siler; metinler buna göre yazıldı.)*
- **K-3 — geri yükleme provası okulun kendi denemesi olarak adım adım** (kılavuz, kurulum §7.1):
  başka bir **demirbaş** bilgisayarda, parola yerine kurtarma anahtarıyla geri yükleme, parolayla
  kilit, sayıların karşılaştırılması, sonra veri, yedek ve günlük klasörlerinin silinmesi
  (kaldırma onları silmez). Kâğıttaki anahtar açmazsa "Kurtarma Anahtarını Yenile" + yeni yedek.
- **K-4 — güncellemede hizmetin adı.** Sözlük "Sürüm" satırı: GitHub adı ulaşılamama iletisinde,
  Hakkında'da, **kılavuzun Güncelleme bölümünde ve kurulum belgesinde** geçer (program dışarı hangi
  adrese çıktığını söyler); Güncelleme ekranının açıklamasında geçmez (B-6 korunur). Kurulum §2 ve
  §3.2 E-6'ya uyarlandı: elle denetleme programın sayfasından (`okulapp.org/kutuphane-defteri`),
  dosyalar indir.okulapp.org'dan; oranın dizin sayfası yoktur.
- **K-5 — sözlüğe uyum düzeltmeleri (başka kolların dosyaları, birer cümle).** Aydınlatma metni
  "yedeklerin … saklanması ve **imhası**" → "**silinmesi**" (sözlük §1; sayfa bütçesi testi yeşil) ·
  Görev Devri kartının 1. adımı "parolasını devreden, … devralan yazar" → "görevi devreden / görevi
  devralan" (sözlük "Görev devri" satırı) · Saklama ekranı kılavuz bölümünü Başlık Düzeninde anar
  ("Saklama ve Anonimleştirme").
- **K-6 — kılavuzda eskimiş cümle.** Üyelik bölümü aydınlatma metni için "programın kayıtları
  bugün kendiliğinden silmediğini" diyordu; artık sürelerin ve onayın yazıldığını söyler.
- **K-7 — sözlük.** §1'e "Saklama ve anonimleştirme", "Silme ve imha", "Belge izi", "Geri yükleme
  provası", "Eski program, yeni veri" satırları; "Yedek" ve "Sürüm" satırları genişledi; §4.2'ye
  açılış iletilerinin başlıkları, §4.6'ya görev devrinin alan adları, §4.18'e "Ne Kalır" ve kılavuz
  ara başlıkları ile USB kuralı satırı, yeni §4.19 Güncelleme ekranı. Testler:
  `test_bakim_kilavuz_metinleri.py` (atıflar fıkrada — KVKK 4/2-d, 7/1, 12/5, BSG Yönergesi 10/3, 10/5;
  süreler `LibraryPolicy`'den; kurulum §11 ↔ `desktop/errors.py`) ve `KilavuzPage.test.tsx`.

**F11 ekleri — bütünleştirme (27.09.2026).** Kod ve göç değişmedi; bir test eklendi (BT-1).

- **BT-1 — kod kapısının her maddesi bir testle.** Eski exe yeni DB'yi açmaz:
  `desktop/tests/test_eski_surum_kapisi.py` (sürüm damgası, tanınmayan göç kaydı, kaldırılmış
  uygulamanın eski kaydında yanlış alarm yok) ve
  `test_geri_yukleme_provasi.py::test_yeni_surumun_yedegi_eski_programda_acilmaz` · yeniden
  basımda ibare: `test_saklama.py::TestIbareVeBelgeIzi` (E6 ve E15, PDF metninde) · açık
  yükümlülük varken kişi silinmez: `TestAcikYukumluluk` (açık ödünç, açık teslim, çözüm bekleyen
  dosya — bu son durum bütünleştirmede eklendi: bedel adımına gelmemiş dosyanın kişisi ve üyeliği
  kalır, dosyanın bağı koparılmaz; tetikte yeniden sorma ve geri sarma), `TestBedelBekleyen`
  (bedel adımı), `TestKapanmisTeslim` (kişiyi tesliminden bulan açık dosya) · temiz makinede geri
  yükleme provası: `desktop/tests/test_geri_yukleme_provasi.py` (gerçek alt süreç) · §6.4'ün her
  satırı: `TestAyrilmisKisi`, `TestSonlanmisUyelik`, `TestIadeEdilmisOdunc`, `TestKapanmisDosya`,
  `TestBedelBekleyen`, `TestKapanmisTeslim` · `pre-anonim` yedeği ve eski `pre-migrate` silme:
  `TestTetik` ve `desktop/tests/test_backup_saklama.py` · 6 ay: `TestAltiAy` · çok okunanlar ve
  E9: `TestDondurulmus` · açılışta dış istek yok: `apps/okul/tests/test_dis_istek_kapilari.py` ve
  `desktop/tests/test_acilista_dis_istek.py` · D13:
  `test_d13_uyelik_satiri_ve_not_metinleri_kapsamda`; TB16: `TestAyrilmisKisi` · görevli izin
  listesi: `kip_izinleri.py` değişmedi; yeni uçlar §5.10-8 dolaşan testte kapalı
  (`test_saklama_uclari.py::test_uclar_izin_listesinde_yok`, `test_gorev_devri.py` ve
  `test_dis_yedek.py`'deki `test_gorevli_kipinde_kapali`).
- **BT-2 — örnek belgeler** uydurma veriyle üretildi ve gözle denetlendi (depo dışında): E18 iki
  sayfa (açık işler iki sütunda, eski yedeklerin sayısı ve en eskisinin tarihi, arşiv sayısı;
  imza bloğu ikinci sayfada tam); saklama tetiğinden sonra yeniden basılan E6 ve E15'te antetin
  altında çerçeveli ibare, kişi alanı "Anonimleştirildi", sınıf, açıklama ve imza altındaki ad
  düşer; kaynak, tarihler ve bedel kaydı kalır.
- **BT-3 — kapı.** Tam `bash scripts/gates.sh` yeşil (27.09.2026): depo sızıntısı (885
  izlenen dosya) bulgusuz; backend `pytest` 4159 geçti, 2 atlandı (kapsam %95,57); masaüstü +
  paketleme 677 geçti, 2 atlandı; ruff, ruff format, mypy (372 + 59 + 15 dosya); ön yüz
  typecheck, eslint, prettier, vitest 125 dosya / 1373 test (kapsam: satır %95,61, dal %87,54).
  `makemigrations --check --dry-run`: "No changes detected". Genişletilmiş depo sızıntısı
  taraması (izlenen ve izlenmeyen 919 dosya) bulgusuz. Bir önceki koşuda masaüstü mypy,
  F5'ten beri değişmemiş `desktop/tests/test_katalog_server.py`'deki iki
  `type: ignore[import-untyped]` yorumunu "kullanılmayan" saydı; çalışma ağacındaki yerel mypy
  önbelleği bayattı (aynı komut taze önbellekle ve yeniden koşuda temiz). Kod değişikliği
  gerekmedi; CI temiz ağaçta koşar.

**F11 ekleri — kararlar (27.09.2026).**

- **KR-1 — KULLANICI KARARI 1 (27.09.2026): güncelleme denetimi GitHub'da kalır.** F5 ekleri
  15 kapandı. Kod hedefi (`api.github.com` + `github.com`) değişmedi; T11 v4, CLAUDE.md §1/§3/§6,
  §2.3 (D-10) ve §12/§17 buna göre yazıldı. `indir.okulapp.org` paket indirme alanıdır, program
  oraya istek atmaz; ulaşılamama iletisi kararın metnidir (`updates.ULASILAMADI_MESAJI`).
  Denetim yalnız "Şimdi denetle" düğmesiyle; açılışta ağ yok (B-6, D-8).
- **KR-2 — KULLANICI KARARI 2 (27.09.2026): ayrılmış kişi ayrılıştan 2 yıl sonra silme adayı
  olur** (`retention_years_left_person`, 1-10 yıl); silme yönetici onayıyla; açık ödünç, teslim
  ya da dosyası olan kişi aday olmaz. TB16 kapandı (S-1, S-5).
- **KR-3 — düzeltme turunun kod kararları** (tasarım kararı değişmedi, §6.4'ün "açık
  yükümlülükte bağ koparılmaz" ilkesinin uygulanışı): öğretmen teslimi belge no düzeyinde
  (D-1); kişisini tesliminden bulan dosya teslimini, dosyaya bağlı ödünç dosyasını bekler
  (D-1, D-3); tetikte silinemeyen güncelleme yedeği ADIYLA yeniden denenir (D-7 — tek göç
  `0010`'a bir alan eklendi, dal içi yayımlanmamış göç); kilit kapısında `updates/`
  muafiyeti kalktı (D-9).
- **KB-1 — KULLANICI KARARI (27.09.2026): seçenek (a) — belge no ve dosya numarası KALIR**
  (karar turu KT-1). *Karardan önceki kayıt:* **(D-12) bağı koparılan kaydın arşivdeki asılla
  eşleşmesi.** Kişiyle bağı koparılan teslim ve dosya satırı belge no'yu, dosya numarasını,
  barkodu ve tarihleri taşır; okul arşivindeki ıslak imzalı E15/E6 asılları aynı numarayla
  kişinin adını taşır (KVKK 3/1-b "başka verilerle eşleştirilerek dahi"). Seçenekler: (a)
  bugünkü hâl + dürüst metin (uygulandı; aydınlatma metni, Saklama ekranı ve kılavuz "kişisel
  veri içermeyen" demez, sınırı yazar) — **öneri: (a)**, çünkü asıl belge arşiv kuralına
  tabidir ve program onu silemez, belge no ise E15'in yeniden basımının ve `BelgeIzi`'nin
  anahtarıdır; (b) bağ koparılırken belge no ve dosya numarası da kişisiz bir sayıyla
  değiştirilir (göç + E15/E6 yeniden basımı arşivdeki asılla eşleşemez, KM-12'nin "arşiv
  yükümlülüğü ize" ayrımı zayıflar).
- **KB-2 — KULLANICI KARARI (27.09.2026): seçenek (a) — görev devrinde DEK değişmez**; bugünkü
  hâl + dürüst metin + masa hesabının parolası; DEK döndürme v1 sonrasına (karar turu KT-2).
  *Karardan önceki kayıt:* **(D-5) görev devrinden sonra eski parolanın gücü.**
  DEK değişmediği için eski parola ya da eski anahtar, eski bir başlıkla devirden SONRAKİ
  yedekleri de açar. Seçenekler: (a) bugünkü hâl + dürüst metin + masa hesabının parolasının
  değiştirilmesi (uygulandı) — **öneri v1 için: (a)**; (b) görev devri arşiv kopyası üretmesin
  ve devirde veri klasöründeki `guvenlik-arsiv-*` ile `pre-parola-*` silinsin (tek başına
  kapatmaz: 14 günlük günlük yedekler, güncelleme öncesi yedekler ve USB yedekleri eski başlığı
  taşır; §4.4 F11 ekinin "önce arşive kopya" kararı değişir); (c) DEK'ten bağımsız, yalnız yeni
  sarmallarla açılan bir yedek anahtarı ya da DEK döndürme (TB17 — v1 dışı; F12 sonrasına).

**F11 ekleri — düzeltme turu (27.09.2026).** Denetimin 20 bulgusu yeniden doğrulandı (sondalar
Docker'da, uydurma veriyle); hepsi gerçekti (biri — §2.3 manifest — iki kez raporlanmıştı).
Her düzeltme kilitleyen testle; tasarım kararını değiştiren iki kalem KB-1 ve KB-2'dedir.

- **D-1 — öğretmen teslimi belge no düzeyinde koparılır (orta).** Satır düzeyinde koparma aynı
  belge no'nun öbür satırını öğretmene bağlı bırakıyordu: "Anonimleştirilmiş kopya" ibareli E15
  "Teslim alan: Anonimleştirildi, <öğretmenin adı>" basıyordu (sonda). `plan_hesapla`: belgenin
  bağı koparılmamış BÜTÜN satırları bu tetikte koparılabiliyorsa hepsi, değilse hiçbiri (açık
  satır, açık dosyaya bağlı satır ya da süresi dolmamış satır belgeyi bekletir). Aynı tur:
  kişisini teslim bağından bulan dosya, teslimi bu tetikte koparılmıyorsa bekler (yoksa
  anonimleştirilmiş E6'nın "Teslim — belge no" satırı öğretmene yeniden bağlanırdı). Testler
  `TestKapanmisTeslim` (üç yeni test; E15 ve geri alma dökümünde ad yok).
- **D-2 — aydınlatma metni (E13) kodun gerçek davranışını yazar (orta).** "O güne dek iade
  edilmemiş kaynak izlenebilir" kalktı; açık ödünç ya da kapanmamış dosyada üyelik ve bağların
  iş kapanana dek kaldığı, süresi dolmamış başka kaydı olan kişinin beklediği, A3'ün iade edilen
  ya da kayba dönüşen her ödünce (üyelik sürse de sona ermiş olsa da) uygulandığı, dosyaya bağlı
  ödüncün dosyayla birlikte ve teslim listesinin birlikte koparıldığı yazıldı (Aydınlatma Tebliği md. 5/1-j).
  Metin en uzun veriyle iki sayfada kaldı (test). Kılavuz aynı maddeleri yazar.
- **D-3 — açık ya da süresi dolmamış dosyaya bağlı ödünç bekler (düşük).** Ödünç → dosya.loan →
  dosya.membership zinciri anonimleştirilmiş ödüncü kişiye bağlıyordu (sonda). Kişi bağı
  koparılmamış (bu tetikte de koparılmayacak) dosyaya bağlı ödünç iki süzgeçten de çıkar; böyle
  ödüncü olan sona ermiş üyelik de silinmez. Testler: `TestAcikYukumluluk` (yeni test; mevcut
  test artık "hiçbir şey tetiklenmez" der).
- **D-4 — "önceki veritabanı" sayısı (düşük).** `-wal`/`-shm` yan dosyaları sayılıyordu (tek
  geri yükleme = 3). Desen `db-onceki-*.sqlite3` (test).
- **D-5 — görev devrinin sınırı dürüst yazıldı (yüksek).** "Eski yönetici parolası ve eski
  kurtarma anahtarı bu bilgisayarda kilidi artık açmaz" gerçeğe aykırıydı: eski parola eski bir
  başlıkla (arşiv, eski yedek, `pre-parola-*`) DEK'i verir, devirden SONRA alınan yedeği açar;
  arşiv `guvenlik.json` yerine konursa güncel kilidi açar (sonda; artık
  `test_gorev_devri.py::test_sinir_eski_parola_eski_baslikla_devirden_sonraki_yedegi_ve_kilidi_acar`
  sabitler). E18, kart, kurtarma anahtarı yenileme penceresi (F1 metni), kılavuz, kurulum §1.6
  ve §6.3, tasarım §4.4 ve risk 9, TB17/TB23 düzeltildi. E18'in teslim listesine ve kılavuza
  "Kütüphane masası Windows hesabının parolası değiştirildi" (BSG Yönergesi 6/4 "erişim hakları
  kaldırılır"); not `pre-parola-*` yedeğinin kendiliğinden silinmediğini de yazar. Arşivin
  üretilmesi ve DEK'ten bağımsız yedek anahtarı: KB-2.
- **D-6 — E18 başlığı dürüst (düşük).** Açık işler basım anının sayılarıdır: "DEVİR GÜNÜ AÇIK
  İŞLER" → **"NOTUN DÜZENLENDİĞİ GÜN AÇIK İŞLER"**; kart ve kılavuz da "notun düzenlendiği gün"
  der.
- **D-7 — güncelleme öncesi yedeğin yeniden silinmesi adla (düşük).** Günlük tarama tetik anını
  dosya zamanıyla karşılaştırıyordu; saat sonradan geri kayarsa tetikten SONRA alınmış yedek
  silinirdi. Silinecekler yalnız tetik anında belirlenir (`backup.pre_migrate_before`);
  silinemeyenlerin ADLARI `RetentionRun.pre_migrate_pending`'e yazılır ve kapı yalnız onları
  yeniden dener (`backup.remove_pre_migrate_named` — yol ayırıcılı ya da biçim dışı ada
  dokunmaz). Göç: `0010_saklama_ve_belge_izi`'ye alan eklendi (dal içi, yayımlanmamış);
  `makemigrations --check` temiz. Testler: `TestTetik` (saat kayması), `test_backup_saklama.py`.
- **D-8 — açılış testi gün değişimi kapısını da koşar (düşük).** `--autotest` kapıyı kurmadan
  döndüğü için kapının işleri tuzak altında hiç koşmuyordu. Prova betiğine `gun-kapisi` komutu,
  ağ tuzağına `--betik`; yeni test kapıyı gerçek işleriyle (günlük yedek, çok okunanlar, saklama
  taraması) bir kez çalıştırır, kayıt boş (`test_gun_degisimi_kapisinin_isleri_disari_istek_atmaz`).
  Katalog denetleyicisine bağlı iki iş (IP, saatlik katalog) burada kurulmaz; kaynak düzeyindeki
  kapalı liste onları kapsar.
- **D-9 — kilit kapısında `updates/` muafiyeti kalktı (düşük).** Gerekçesi (kilit ekranındaki
  otomatik denetim) kalkmıştı; kilitli program GitHub'dan kurucu indirebiliyordu. Kilitliyken
  `updates/latest/` ve `…/installer/` 423 (`test_updates.py::test_kilitliyken_guncelleme_uclari_kapali`).
- **D-10 — §2.3 "Site / dağıtım" satırı** manifest demez (KR-1).
- **D-11 — geri yükleme provası sihirbazı doldurulmuş yeni bilgisayarı da sınar (düşük).** Inno
  `postinstall` programı açar; sihirbazda başka parola kurulmuşsa geri yükleme yabancı güvenlik
  dosyasını `guvenlik-arsiv`, boş veritabanını `db-onceki` adıyla kenara alır; veri birebir
  (`test_sihirbazda_baska_parola_kurulmus_yeni_bilgisayara_geri_yukleme`). Kontrol listesinin 3.
  adımı (kılavuz, kurulum §7) bunu söyler.
- **D-12 — "kişisel veri içermeyen" iddiası kalktı (orta).** Aydınlatma metni, Saklama ekranının
  "Ne Kalır" kartı ve kılavuz bağı koparılan kaydın belge no ya da dosya numarasıyla arşivdeki
  ıslak imzalı asılla eşleşebildiğini yazar; "anonim hâle getirilir (KVKK md. 7/1)" yerine "kişiyle
  bağı koparılır" (sözlük). Sözcük "anonimleştirme" sözlük terimi olarak kalır. Daha güçlü
  çözüm: KB-1.
- **D-13 — E18 ek notu en çok 8 satır (orta).** 46 satırlık not üç, 300 satırlık yedi sayfaya
  çıkıyordu. Fazla satırlar son satırda " · " ile birleşir (metin kaybolmaz); sayfa bütçesi
  testi tek paragraf, 46 ve 300 satırla ve en uzun okul, ilçe ve müdür adıyla en çok iki sayfa.
- **D-14 — CLAUDE.md §1/§3/§6** düğmenin gerçek adını yazar: "Şimdi denetle".
- **D-15 — kılavuzda JSX boşluk hatası** ("verilmis-kartlar.txtdosyasını"): `{" "}`; test
  boşluklu dizgeyi ve ".txt"ye bitişik harfi arar.
- **D-16 — ad tablosunun sütunları** "Ad soyad · Sınıf / üye türü" (sözlük §4.18; "görevi" unvan
  çağrıştırırdı, V2-01). Aynı etiket E6'da da ("Sınıf / görevi" → "Sınıf / üye türü").
- **D-17 — sonraki görev devri (düşük).** Kılavuz ve kurulum §1.6 önceki devirden sonra kartın
  adımları tamamlanmış gösterdiğini ve düğmenin "Görev devrini yeniden başlat" olduğunu yazar;
  kartın not adımı da söyler. Eski devri 30 gün sonra kendiliğinden "önceki devir" sayan öneri
  uygulanmadı (not devir anını ve düzenlenme tarihini ayrı yazdığı için eski devrin notu yanlış
  tarih taşımaz).
- **D-18 — yeni parolanın zarfı.** Teslim kalemi: "Yeni yönetici parolası: görevi devralan
  belirledi; parolayı bilen ikinci görevliye kapalı zarfla bildirildi".
- **D-19 — atıflar fıkranın öznesine ve koşuluna bağlandı (düşük).** KVKK 12/4'ün öznesi veri
  sorumluları ile veri işleyenlerdir (okulun personeli 3/1-ğ'deki veri işleyen değildir): metin
  kuralı onlara bağlar, "veri sorumlusu okuldur; görevi devreden de okulun bu kuralı gereği
  açıklamaz" der. BSG Yönergesi 6/4 "çalışması sona eren kullanıcı"dır; okulda kalan kişinin görev
  değişikliğinde "kıyasen uygulanır". BSG Yönergesi 10/5'in öznesi personeldir: kılavuz atfı
  personelin cümlesine bağlar, düzeni okul müdürlüğünün belirlediğini ayrı söyler. E18,
  kılavuz, kurulum ve `docs/mevzuat/BENIOKU.md` aynı dili kullanır (testler özne ve koşulu da
  arar).
- **D-20 — "Ne kalır" sırası.** Kılavuzun listesi ekrandaki kartın beş maddesini aynı sırayla
  yazar (bedel adımındaki dosya eklendi); test iki listeyi karşılaştırır.
- **D-21 — kapı.** Tam `bash scripts/gates.sh` yeşil (27.09.2026): depo sızıntısı (885 izlenen
  dosya) bulgusuz; backend `pytest` 4170 geçti, 2 atlandı (kapsam %96); masaüstü + paketleme 681
  geçti, 2 atlandı; ruff, ruff format, mypy (372 + 59 + 15 dosya); ön yüz typecheck, eslint,
  prettier, vitest 125 dosya / 1375 test (kapsam: satır %95,61, dal %87,54).
  `makemigrations --check --dry-run`: "No changes detected" (0010'daki yeni alanla). Genişletilmiş
  depo sızıntısı taraması (izlenen ve izlenmeyen 920 dosya) bulgusuz. Örnek E18 uydurma veriyle
  yeniden üretilip gözle denetlendi (iki sayfa; imza bloğu ikinci sayfada tam).

**F11 ekleri — karar turu (27.09.2026).** Kullanıcı bekleyen iki kararı (KB-1, KB-2) ve kılavuz
kolunun iki açık sorusunu (`db-onceki-*` dosyalarının akıbeti, K-1) yanıtladı; ana oturum bir
sözlük çelişkisini kapattı. Göç: yayımlanmamış `0010_saklama_ve_belge_izi`'ye iki alan eklendi
(yeni göç yok). **Bekleyen karar yok.**

- **KT-1 — KB-1 (a), KULLANICI KARARI:** anonimleştirmede belge no ve dosya numarası KALIR. Kod
  değişmedi; dürüst metinler (aydınlatma metni, Saklama ekranının "Ne Kalır" kartı, kılavuz:
  "kişisel veri içermeyen" denmez, arşivdeki asılla eşleşme sınırı yazılır) kalır. TB39 kararla
  kabul edildi.
- **KT-2 — KB-2 (a), KULLANICI KARARI:** görev devrinde DEK değişmez; bugünkü hâl + dürüst metin +
  masa hesabının parolasının değiştirilmesi. DEK döndürme ya da DEK'ten bağımsız yedek anahtarı v1
  sonrasına. Kod değişmedi. TB17 ve TB23 kararla kabul edildi (kalan risk olarak açık).
- **KT-3 — `db-onceki-*`, KULLANICI KARARI: "14 günden eskiler silinsin".** Saklama tetiği,
  veritabanı işlemi kalıcı olduktan sonra (güncelleme öncesi yedeklerin silinmesinin hemen
  ardından, WAL boşaltmadan önce) geri yüklemenin veri klasöründe kenara aldığı
  `db-onceki-<damga>.sqlite3` dosyalarından **damgası tetik anından 14 günden eski olanları**
  `-wal`/`-shm` eşleriyle siler (`saklama.onceki_veritabani_temizle`; dosya işleri
  `backup_restore.old_databases_before` + `remove_old_databases_named`). 14 gün
  `backup.DEFAULT_KEEP_DAYS`'tir: günlük ve `pre-anonim` yedeklerle aynı süre ve gerekçe (yakın
  tarihli geri yüklemenin dönüş yolu korunur, eski artık temizlenir).
  (a) **Ölçü adındaki damgadır, dosya zamanı değil.** Geri yükleme dosyayı `os.replace` ile taşır;
  taşıma dosya zamanını korur, yani dosya zamanı eski veritabanına son yazılan anı söyler
  (program yaz tatilinde kapalı kaldıysa haftalar öncesini) — ona bakılsa dün yapılan geri
  yüklemenin dönüş yolu ertesi tetikte silinirdi. Damga geri yüklemenin anıdır (yerel saat,
  saniyeli; üreten `_swap_database_files` ile okuyan aynı `OLD_DB_STAMP_FORMAT`'ı kullanır —
  test), klasör kopyalama ya da virüs tarayıcısıyla değişmez ve eşler aynı damgayı taşır.
  `pre-migrate`te ölçünün dosya zamanı olmasının gerekçesi başkadır: o adlar yalnız günü taşır.
  (b) **Silinecekler yalnız tetik anında belirlenir** (D-7 ilkesi): silinemeyen dosyaların ADLARI
  `RetentionRun.old_db_pending`'e, silinen veritabanı sayısı `old_db_removed`'a yazılır (eşler
  sayılmaz — D-4); gün değişimi kapısı yalnız bu adları yeniden dener
  (`onceki_veritabani_yeniden_dene`) ve damgayı yeniden karşılaştırmaz: tetikten sonra saat
  kaymışken yapılan geri yüklemenin dosyası "eski" görünse de silinmez.
  (c) Silinemeyen dosya tetiği başarısız saymaz; tetik başarısızsa (yedek alınamadı, işlem geri
  sarıldı) hiçbir dosya silinmez.
  (d) Veritabanının kendisi silinemezse eşleri de silinmez (kalan kopyanın işlenmiş sayfaları
  `-wal`'da olabilir); programın biçiminde olmayan ada (elle konmuş, yol ayırıcılı, geçersiz
  tarihli) dokunulmaz.
  Ekran: "Ne Kalır" kartı önceki veritabanlarının sayısını ve kaçının 14 günden eski olduğunu
  (`residue.old_databases_expired`) yazar, elle silmeyi yalnız daha yenileri için önerir; onay
  penceresi de söyler, "Son İşlem" kartı "Silinen önceki veritabanı: …" yazar; tetik yanıtına
  `old_db_removed` eklendi. Aydınlatma metni (E13, yedeklerdeki kalıntı maddesi), kılavuz (Saklama
  ve Anonimleştirme → Yedeklerde kalan kopyalar; Yedek → Yedekten geri yükleme), `docs/kurulum.md`
  §6, §6.1, §6.3, sözlük ("Yedek" satırı, §4.18'e "Önceki veritabanı" satırı),
  `docs/mevzuat/BENIOKU.md` §4 ve §6.4 "Yedeklerdeki kalıntı" güncellendi; S-7 ve K-2'deki "program
  dokunmaz" cümleleri işaretlendi. Göç: `RetentionRun.old_db_removed` + `old_db_pending`
  yayımlanmamış `0010`'a eklendi. Testler: `test_saklama.py::TestTetik` (14 günden eski silinir,
  yeni kalır, eşler, dosya zamanı ölçü değildir, elle konmuş dosyaya dokunulmaz; silinemeyen ad
  yeniden denenir, saat kayması; yedek alınamadığında ve işlem geri sarıldığında hiçbiri
  silinmez; sayım), `apps/okul/tests/test_backup_restore.py` (üreten ile okuyan aynı damga, biçim
  dışı ad, veritabanı silinemezse eşleri kalır), `test_saklama_uclari.py`,
  `test_dolasim_belgeleri.py`, `test_bakim_kilavuz_metinleri.py`, `SaklamaPaneli.test.tsx`,
  `KilavuzPage.test.tsx`.
- **KT-4 — K-1, KULLANICI KARARI: "son iki yedek" önerisi onaylandı.** Kod değişmedi; kılavuzda
  (kaynak yorumu) ve `docs/mevzuat/BENIOKU.md` §4'te "kullanıcı kararı (27.09.2026)" diye
  işaretlendi. Öneri olarak kalır: okul müdürlüğü başka düzen belirleyebilir.
- **KT-5 — ANA OTURUM KARARI: göç adları kullanıcı iletisinden çıktı.**
  `desktop.version.ensure_no_unknown_migrations` tanınmayan göç adlarını iletide gösteriyordu
  (sözlük §2 iç kimlik kuralı ve "Eski program, yeni veri" satırıyla çelişki). Artık adların hepsi
  yalnız günlüğe (`uygulama.log`) yazılır; ileti "…tanımadığı değişiklikler var." der, ipucu günlük
  dosyasını anar. Test: `test_eski_surum_kapisi.py` (ileti adı İÇERMEZ, günlük İÇERİR — on iki adın
  hepsi; uçtan uca testler adı günlükte bulur). `docs/kurulum.md` §10.4 ve sözlük buna göre.
- **KT-6 — güncelleme denetiminin belgeleri tutarlı.** `docs/kurulum.md` §2 ve §3.2 ile kılavuzun
  Güncelleme bölümü elle denetlemeyi aynı sayfayla (`okulapp.org/kutuphane-defteri`; dosyalar
  indir.okulapp.org'dan) anlatıyordu (K-4); kurulum §2'ye sayfanın F12'de yayına gireceğini
  söyleyen görünmez bakım notu (HTML yorumu) eklendi — kullanıcı metninde faz kodu geçmez
  (sözlük §2).
- **KT-7 — kapı.** Tam `bash scripts/gates.sh` yeşil (27.09.2026): depo sızıntısı (885 izlenen
  dosya) bulgusuz; backend `pytest` 4185 geçti, 2 atlandı (kapsam %95,58); masaüstü + paketleme
  681 geçti, 2 atlandı; ruff, ruff format, mypy (372 + 59 + 15 dosya); ön yüz typecheck, eslint,
  prettier, vitest 125 dosya / 1376 test (kapsam: satır %95,62, dal %87,54).
  `makemigrations --check --dry-run`: "No changes detected" (0010'daki iki yeni alanla). İlk
  koşuda masaüstü `ruff format --check` iki dosyada düştü (biçimleme kapının kullandığı
  `backend/pyproject.toml` yerine kök yapılandırmayla yapılmıştı); aynı yapılandırmayla
  yeniden biçimlendirildi, ikinci koşu baştan sona yeşil.

**F12 ekleri — kullanıcı kararları (27.09.2026) ve kapsam.** F12 KOD tarafıdır; saha kanıtları
kullanıcının yürüteceği protokole bağlanır. Üç karar BAĞLAYICIDIR: (1) okulapp.org işi AYRI
adımdır (okulapp.org deposunda dal + PR, kullanıcı birleştirir); bu dal o depoya dokunmadı,
sitenin metin içeriğini `docs/site-icerigi.md` olarak hazırladı (§17). (2) Saha kabulünü
kullanıcı kendisi yürütür; bu dal işaretlenebilir protokolü (`docs/saha-kabulu.md`) ve uydurma
deneme verisi üreticisini (`scripts/deneme_verisi.py`) hazırladı. (3) İlk sürüm bir **beta**dır
(`v2026.10.0-beta.1`); etiketi ana oturum kullanıcı onayıyla atar, bu dal `VERSION`'ı hazırladı ve
etiket yolunu sınadı. Göç YOK; yeni Python bağımlılığı YOK; görevli izin listesi DEĞİŞMEDİ.

**F12 ekleri — P kolu: paket ve lisanslar (27.09.2026).**

- **P-1 — `THIRD_PARTY_LICENSES/` (TB28 kapandı).** Depo kökünde, betikle üretilir
  (`packaging/lisanslar/uret.sh`, Docker'da iki adım, ağ ister): `on_yuz_paketleri.mjs` Vite
  derlemesini dosya yazmadan koşturup çıktıya GERÇEKTEN giren npm paketlerini toplar (ağaç
  sarsmayla düşenler girmez); `lisanslar.py uret` backend ve paketleme pinlerinin kapanışını
  Windows ve Linux için çözer, lisans dosyasını kurulu dağıtımdan, yoksa PyPI tekerleğinden ya da
  kaynak arşivinden okur. Sonuç: 64 bileşen, 98 lisans dosyası, Türkçe `BENIOKU.txt` (dizin + LGPL
  kaynak erişimi) ve makine için `bilesenler.json`. PySide6 için LGPL-3.0 seçildi (LGPL-3.0 ve
  GPL-3.0 metni birlikte); WebView2 SDK lisansı NuGet'ten, Evergreen önyükleyicisi ve VC çalışma
  zamanı için not dosyaları. *Sapma:* sözleşmedeki "`THIRD_PARTY_LICENSES` + `BAGIMLILIKLAR.md`"
  (okulzili yolu) yerine tek dizin — insan ve makine biçimi aynı üreticiden.
- **P-2 — kapı testi** `packaging/tests/test_lisans_kapisi.py` (55 test; var olan GPL-Qt testi
  `test_spec_kapsami.py`'den buraya taşındı ve genişletildi): her pin aynı sürümle listede,
  çalışma zamanı kapanışı listede, npm bağımlılıkları listede ya da gerekçeyle dışarıda, yalnız
  GPL'li bileşen yok, lisans dosyaları eksiksiz, sahipsiz dosya yok, dizin depo sızıntı
  kapısından geçer. CLAUDE.md §2-10'a "lisans halkası" eklendi.
- **P-3 — derleme sonrası lisans kapısı** (`lisanslar.py paket`; `build.sh` ve `build.ps1`):
  pakete giren her dosyanın sahibi PyInstaller TOC ve RECORD kayıtlarından bulunur; sistem
  kütüphaneleri için Windows'ta MSYS2 pacman veritabanı, Linux'ta dpkg + Debian copyright.
  Pakete `THIRD_PARTY_LICENSES/paket-icerigi.txt` (paketin gerçekten içerdiği sürümler) ve
  `yerel-kutuphaneler/` (sistem kütüphanelerinin lisans/telif dosyaları, kaynak adresleriyle)
  eklenir. Listede olmayan dağıtım, sahibi bilinmeyen dosya, yalnız GPL'li yerel kütüphane,
  PyInstaller derleme kodu, süzülmemiş pyphen sözlüğü ya da eksik pystray kaynağı derlemeyi
  DURDURUR.
- **P-4 — kapının bulduğu üç GPL sızıntısı** (CI paketlerinde de vardı; sürüm yayımlanmadığı
  için dağıtılmadı): `libreadline.so.8` (GPL-3.0; spec `excludes`), pywebview'ın PyInstaller
  kancasının sürüklediği PyInstaller derleme kodu (GPL-2.0+) ve altgraph
  (`collect_submodules('webview')` süzgeci), hook-pyphen'in bütün heceleme sözlükleri (bir kısmı
  yalnız GPL; yalnız `en_US` kalır). pystray `module_collection_mode="py"` ile `.py` olarak
  girer (CLAUDE.md §2-10 "kaynağı pakete girer"). Düzeltmeden sonra Qt'li Linux paketi kapıdan
  geçti (39 Python dağıtımı, 85 Debian paketi); `.deb` 187,9 MB, `.tar.gz` 258,6 MB (TB27
  ölçümü güncellendi). Qt'siz ve Qt'li tam Linux derlemesi, debian:11/12 kurulum provaları ve
  yerel ISCC 6 ile Inno derlemesi geçti; Windows paketi yalnız CI'da doğrulanabilir.
- **P-5 — Inno ve `.deb`.** `LicenseFile=` paket kökündeki UTF-8 BOM'lu `LICENSE.txt`'dir
  (PolyForm Noncommercial); `LICENSE.txt` ya da `THIRD_PARTY_LICENSES` yoksa kurulum dosyası
  derlenmez (`#error`; iki dal da yerel ISCC ile sınandı). `THIRD_PARTY_LICENSES\` `{app}`'e
  kurulur. `.deb`: DEP-5 `/usr/share/doc/kutuphane-defteri/copyright` (`lisanslar.py
  deb-copyright`) ve `THIRD_PARTY_LICENSES` bağlantısı; `kap-ici-test.sh` denetler (readline
  yok dahil). F12 satırının Inno kalemleri (AppId değişmez, WebView2, iki mutex, kapatma olayı,
  güncellemede kural korunur) F0/F5 kodunda ve testlerde doğrulandı; NOTLAR.md §3b "kod tarafı
  tamam, sahada doğrulanacak"; yeni W21 (Windows lisans denetimi), W22 (pystray kaynak dosyadan),
  W23 (lisans sayfası Türkçe harfler).
- **P-6 — `veri_sizintisi` ×2.** *Sapma:* sözleşme Windows'ta tarama olmadığını varsaymıştı;
  `build.ps1`'de F0'dan beri vardı ve CI'da F4-F11 boyunca yeşildi. Kapsam genişletildi: betik
  arşivleri de okur (`.zip`, `.tar.gz`, `.deb`/ar — içerik açılmadan); Windows'ta paket dizini +
  `.zip`, Linux'ta paket dizini + `.deb` + `.tar.gz` (eşit kapsam); yayın işi Release'e ve
  indirme alanına gidecek son paketleri iki platform için aynı betikle bir kez daha denetler.
  `setup.exe` içeriğinin sabit kaynak kümesinden geldiği testle bağlandı.
- **P-7 — beta yolu (karar 3).** `VERSION` = `2026.10.0-beta.1`. `updates.offered()`: KARARLI
  sürüm kullanan kuruluma ön sürüm önerilmez, indirme ucu da aynı kuralı uygular; beta kullanıcısı
  sonraki betayı ve kararlı sürümü alır; GitHub'da hiç kararlı sürüm yokken `_latest_prerelease`
  (F11) en yeni ön sürümü verir. `version_key` iki kopyası değişmedi. `test_surum_yolu.py`
  `paketleme.yml`'in yayın adımlarını sahte `gh`/`npx` ile gerçekten koşturur: etiket ↔
  `VERSION` kapısı, `.deb` sürümünde `~` (dosya adında `.`), "pre-release" işareti, R2 secret'ı
  yokken uyarıyla atlama, varken sürümlü adlarla yükleme, dpkg sıralaması, AppId sabit. *Sapma:*
  paketleme alanı dışında `apps/okul/services/updates.py` değişti (görev kararlı kullanıcıya beta
  önerilmemesinin sınanmasını istiyordu). Taşınabilir Linux arşivinin `BENIOKU.txt`'sinde sözlük
  düzeltmesi ("uygulama parolası" → "yönetici parolası") ve lisans bölümü.

**F12 ekleri — S kolu: saha kabul protokolü, deneme verisi, belgeler (27.09.2026).**

- **S-1 — `docs/saha-kabulu.md` (karar 2).** İşaretlenebilir (`- [ ]`) protokol; her adımda
  Yap / Gör / Sorun olursa / Kaynak. Zincir: hazırlık (deneme verisi, sürüm indirme + SHA-256 +
  pre-release denetimi) → temiz Windows 11'de kurulum (UAC'de BTR kimliği, lisans sayfası,
  güvenlik duvarı kuralı, HKLM, zamanlanmış görev, WebView2, tanılama bayrakları) → sihirbaz →
  tepsi → e-Okul → Excel katalog → etiket → üyelik → dolaşım → teslim → Ağ Kataloğu (ikinci
  bilgisayar, tahta) → sayım → ayıklama → raporlar → E1-E20 yazıcı çizelgesi → yedek, USB,
  temiz bilgisayarda geri yükleme → saklama tetiği → görev devri → güncelleme → kaldırma →
  taşınabilir sürüm → Pardus kısaltılmış zinciri (§24) → gerçek kullanıma geçiş (§25). §26
  eşleme tablosu: §14.1 F12 satırı, bütün "F<n> ekleri"ndeki F12'ye ertelenenler, §4.5 / §5.7 /
  §5.10-15/16 / §4.2-3, NOTLAR W1-W23 ve çek-listesi 1-17, S1-S15, ilgili TB kalemleri, CLAUDE.md
  §7'nin F0 elle doğrulananları. *Ek (sözleşmede yok):* belge kapısı
  `backend/apps/kutuphane/tests/test_saha_kabulu_belgesi.py` — yeni bir W, çek-listesi ya da S
  maddesi ya da bir "F<n> ekleri"ne eklenen F12 satırı protokolde karşılıksız kalamaz; eşlemedeki
  her adım tanımlıdır; iki sözlük kararı ve herkese açık belgelerde IP ve "yerine geçer" iddiası
  yokluğu kilitlenir.
- **S-2 — deneme verisi üreticisi** `scripts/deneme_verisi.py` (yalnız standart kitaplık +
  openpyxl, program modülü içe aktarmaz, tohumla belirlenimci): e-Okul OOG01001R020 yerleşiminde
  öğrenci listesi (25 şube bloğu, 9/I ve 9/İ ayrı, dipnotlar), ikinci dönem listesi (ayrılan,
  gelen, şube değiştiren), OOK01001R1 personel listesi (bir tanınmayan görev), ~2.000 eserlik
  katalog Excel'i (şablon başlıkları; ISBN-13 / tireli / ISBN-10 / ISBN'siz, ciltli süreli yayın,
  görsel-işitsel, danışma, ders kitabı, çok nüshalı, eski kayıt no'lu bölünmüş eserler, 11
  bölüm), önizlemenin bütün kollarını gösteren "Sınama —" dosyası ve `OZET.txt`. T.C. kimlik
  numarası, telefon ve e-posta üretilmez; çıktı `deneme-verisi/` `.gitignore`'dadır. Uyum
  `test_deneme_verisi.py` ile (gerçek F1 ve F3 servisleri; tam boy `yavas`). *Sapmalar:* (a)
  e-Okul listeleri `.xlsx` üretilir — `.XLS` yazmak yeni bağımlılık (xlwt) isterdi; program biçimi
  içerikten tanır ve e-Okul yerleşimini iki biçimde aynı önişleyiciden geçirir; gerçek `.XLS` kabı
  depodaki sentetik fixture ile ve protokol §25.4'te gerçek listeyle sınanır. (b) Dijital kaynak
  Excel'le aktarılamaz (şablonun kaynak türlerinde E-kitap yok, F3) — üretici yazmaz, protokol
  §7.5 elle ekletir.
- **S-3 — iki sözlük çelişkisi çözüldü** (sözlük §1'e gerekçeli karar satırı): "kurucu" (ve
  "yükleyici") kullanıcı metninde YASAK → "kurulum dosyası / kurulum penceresi / kurulum
  seçenekleri" (Güncelleme ekranı zaten "kurulum dosyası" diyordu; kod yorumları ve `packaging/`
  serbest); kılavuzun Tepsi bölümü düzeltildi, kılavuz testinin yasak listesine eklendi.
  "DHCP rezervasyonu" yalnız BTR'ye dönük cümlede ve aynı satırda "sabit adres ayır…" ile;
  kullanıcı metninde "sabit adres ayırma".
- **S-4 — belgelerin son gözden geçirmesi:** `docs/kurulum.md` (beta durumu, lisans sayfası ve
  dosyaları, ön sürüm güncelleme davranışı, önce etiket yolu, `SHA256SUMS-<sürüm>`, kaldırmada
  görev / HKLM / ufw kuralları), `docs/ag-kurulumu.md`, `README.md` (kurum adı, unvan, kişi adı,
  IP yok), masa kartı E19 (değişiklik gerekmedi). `docs/site-icerigi.md` (karar 1): kısa ve
  uzun tanıtım ("okulun kütüphane işlerini yürüttüğü yerel araç"), özellik listesi, dürüst
  gizlilik özeti, indirme ve doğrulama tablosu, beta metni, `kd-release.json` alanları, SSS.
  NOTLAR.md §5 (W ve çek-listesi → protokol adımı).

**F12 ekleri — bütünleştirme (27.09.2026).** Kod ve göç değişmedi; bir kapı adımı eklendi (BT-2).

- **BT-1 — iki kolun bağlantıları.** Taşınabilir Linux arşivinin `BENIOKU.txt`'sindeki eski yedek
  cümlesi ("her açılışta alınır … klasörü USB'ye kopyalayın") programın davranışına çevrildi
  (her gün yedek, 14 günden eskiler silinir, USB için Ayarlar → Güvenlik → "Şifreli yedeği
  indir"). Protokol §2.2, §24.1, §24.11 ve `docs/kurulum.md` §3.1, §4.1 lisans dosyalarının son
  yerleşimine getirildi: Windows'ta `{app}\LICENSE.txt` ve `{app}\THIRD_PARTY_LICENSES\`
  (`BENIOKU.txt`, `paket-icerigi.txt`, `yerel-kutuphaneler\`); Linux'ta
  `/opt/kutuphane-defteri/{LICENSE.txt,THIRD_PARTY_LICENSES/}` ve
  `/usr/share/doc/kutuphane-defteri/{copyright,THIRD_PARTY_LICENSES}`; taşınabilir arşivde
  `uygulama/…`. README'nin lisans bölümü `THIRD_PARTY_LICENSES/BENIOKU.txt`'ye bağlandı. CLAUDE.md
  §5 (yeni kapı adımı), §6 (ön sürüm kuralları), §7 (F12 durumu); §17 ve §18 güncellendi. W21-W23'ün
  protokol eşlemesi (§26.3, NOTLAR §5) doğrulandı.
- **BT-2 — `scripts/` kapıda.** `gates.sh`'e "scripts: ruff + mypy" adımı: deneme verisi
  üreticisi ve ağ provasının istemcisi (`ag_katalogu_provasi.py`) hiçbir lint ve tip kapısından
  geçmiyordu; ikisi de ilk koşuda temizdi.
- **BT-3 — deneme verisi provası** (depo dışında, uydurma veriyle). Üretici Docker'da varsayılan
  boyutla koşuldu (6 dosya). Boş bir veritabanında (kap içi geçici dizin) programın GERÇEK API'si
  üzerinden: parola kurulumu, ders yılı, e-Okul öğrenci önizleme + uygulama, ikinci dönem
  önizleme + uygulama, personel önizleme + uygulama, katalog önizleme (bölüm kararından önce ve
  sonra) + uygulama, aynı dosyanın ikinci uygulamasının engeli, Türkçe arama çiftleri ve sorunlu
  satırlar önizlemesi. **77 denetimin 77'si** `OZET.txt`'nin METNİNDEN okunan sayılarla aynı:
  750 öğrenci / 25 şube (9/I ve 9/İ ayrı); ikinci dönem 8 yeni, 5 güncellenen, 12 havuza, 733
  değişmeyen (etkin öğrenci 758 — kimse ayrılmadı, silinmedi); 60 personel (51 öğretmen, 9 diğer;
  satır 15'te tanınmayan görev uyarısı); katalog 2.044 satır → 2.000 eser, 44 mevcut esere nüsha,
  3.367 nüsha, 11 bölüm, 32 ders kitabı varsayılanı, 20 ciltli süreli yayın, 12 görsel-işitsel,
  305 eski kayıt no'lu nüsha, önizleme = uygulama; arama "şiir"/"ŞİİR" 165, "ılık"/"ILIK" 34,
  "ince"/"İNCE" 65, "ilik"/"İLİK" ve "ınce"/"INCE" 0; sorunlu dosyanın 18 satırı OZET'teki
  sonuçla (mevcut, şüpheli, aktarılmadı, yazılamadı, uyarılı ve uyarısız yeni, sorulan bölüm
  "Gezi Rafı"). Veritabanı kapla silindi; depoya veri girmedi.
- **BT-4 — lisans dizini güncel.** `uret.sh`'in iki adımı Docker'da ağla yeniden koşuldu, çıktı
  geçici dizine yazıldı: depodaki `THIRD_PARTY_LICENSES/` ile bayt bayt aynı (64 bileşen, 98
  lisans dosyası; `diff -r` farksız).
- **BT-5 — kapı.** Tam `bash scripts/gates.sh` iki kez yeşil (27.09.2026); ikincisi son ağaçta
  baştan sona: depo sızıntısı (919 izlenen dosya) bulgusuz; backend `pytest` 4230 geçti, 3
  atlandı (kapsam %95,59); masaüstü + paketleme 755 geçti, 2 atlandı; ruff, ruff format, mypy
  (374 + 59 + 18 + 2 dosya — yeni `scripts/` adımı dahil); ön yüz typecheck, eslint, prettier,
  vitest 125 dosya / 1376 test (kapsam: satır %95,62, dal %87,54). Kırmızı çıkmadı, kapı için
  kod düzeltmesi gerekmedi. `KD_YAVAS=1` ile `test_deneme_verisi.py` 16/16 (tam boy uçtan uca
  aktarım dahil). `makemigrations --check --dry-run`: "No changes detected". Genişletilmiş depo
  sızıntısı taraması (`git ls-files --cached --others --exclude-standard`, son ağaçta: izlenen
  919 + izlenmeyen 110 = 1.029 dosya) bulgusuz — kapının kendi adımı yalnız izlenen dosyaları görür;
  bu dalın yeni dosyaları (`THIRD_PARTY_LICENSES/`, protokol, üretici, testler) commit'e dek
  izlenmez.

**F12 ekleri — düzeltme turu (28.09.2026).** Denetimin 32 bulgusu (iki çift aynı bulgu: 30
ayrı kalem) yeniden doğrulandı; hepsi gerçekti, hiçbiri reddedilmedi, hiçbiri tasarım kararını
değiştirmedi. Göç YOK, yeni Python bağımlılığı YOK, görevli izin listesi DEĞİŞMEDİ. Her kod
düzeltmesi kilitleyen testle.

- **D-1 — Qt'nin yalnız GPL'li modülleri Linux paketindeydi (yüksek; iki bulgu).** Doğrulama:
  27.09.2026 Qt'li derlemesinde (`dist/paket-linux`) 22 kitaplık (Charts, Data Visualization,
  Graphs, Quick 3D ×13, Quick Timeline, Virtual Keyboard, Wayland Compositor), QML modülleri,
  `platforminputcontexts` ve `qmltooling` eklentileri ve `QtDataVisualization` bağlayıcısı;
  lisans listesi PySide6_Addons'ı dağıtım düzeyinde "LGPL-3.0-only" diye bildiriyordu ve kapı
  yeşildi. Liste Qt 6.8'in resmî lisans sayfasından (`doc.qt.io/qt-6.8/licensing.html`, 15
  modül) alındı; Shader Tools ve Spatial Audio kitaplıkları LGPL'dir. Kök neden: PyInstaller'ın
  PySide6 kancaları QtWebEngine'in Quick/Qml bağımlılığı üzerinden BÜTÜN QML modüllerini
  toplar; kapı Qt'yi yalnız dağıtım etiketiyle görüyordu. Düzeltme: TEK kaynak
  `lisanslar.py::QT_YALNIZ_GPL_MODULLER`; spec `qt_gpl_suz` ile ada göre ve DT_NEEDED
  kapanışıyla ayıklar (stdlib ELF okuyucu; adında modül adı taşımayan Virtual Keyboard giriş
  eklentisi ve Quick 3D profil eklentisi kapanışla yakalanır); `lisanslar.py paket` aynı kuralı
  paketin diskteki hâlinde dosya düzeyinde sınar; `kap-ici-test.sh` kurulu pakette arar (liste
  eşitliği testli). Qt'nin LGPL modülleri ve QML ağacının geri kalanı (19 MB) pakette kalır:
  ağacın tamamını çıkarmak pencereyi saha kanıtı olmadan riske atardı (TB27). Yerel Qt'li
  derleme yeniden koşuldu: 768 dosya ayıklandı, lisans denetimi uyarısız geçti (BT-1).
  `BENIOKU.txt` ve `packaging/README.md` "Qt'nin tamamı LGPL / GPL'li kütüphane yok" demez.
- **D-2 — Qt ile gelen üçüncü taraf bildirimleri (orta).** ICU 73.2 Linux paketinde ayrı
  kitaplıktır (`libicu*.so.73`); lisans metni artık üretici tarafından ICU'nun `release-73-2`
  etiketinden alınır (`ICU-73-LICENSE.txt`, elle bileşen, yalnız Linux). Qt kitaplıklarına
  derlenmiş kod ve Qt WebEngine'deki Chromium için `Qt-6.8.3-ucuncu-taraf-NOT.txt` resmî bildirim
  sayfalarını ve kaynak arşivini gösterir. Tam bildirim METNİNİN pakete girmesi KB-3'tedir.
- **D-3 — Hakkında ekranı (orta; iki bulgu; LGPLv3 §4(c)).** "Üçüncü Taraf Bileşenler" kartı:
  pystray (© 2016-2022 Moses Palmér) ve Qt 6 / PySide6 (© The Qt Company Ltd. ve katkıda
  bulunanlar) LGPL-3.0 ile kullanılır; bütün bileşenlerin bildirimleri ve kaynak erişimi
  `THIRD_PARTY_LICENSES\BENIOKU.txt`, `LGPL-3.0-metni.txt`, `GPL-3.0-metni.txt`. FE testiyle.
- **D-4 — ön yüz çıktısı kapıda (orta).** `gates.sh` yeni adımı: `on_yuz_paketleri.mjs`
  (ön yüz kabı) → `lisanslar.py npm-denetle` (ad + sürüm kümesi listedeki npm kayıtlarıyla
  birebir); `PAKETLENMEYEN_NPM`'deki zod çalışma anına geçerse çıktıya girer ve kapı kırılır.
- **D-5 — yerel kütüphanelerde GPL (orta).** MSYS2 `%LICENSE%` satırları SPDX olarak
  değerlendirilir (eski önekisiz adlar eşlenir, birden çok satır temkinle AND); yalnız GPL
  görünen paket `MSYS2_GPL_IZINLERI`'nde DLL düzeyinde gerekçeli izinle geçer (gcc-libs:
  çalışma anı istisnası; gettext-runtime/gettext: libintl, libasprintf; libiconv: libiconv,
  libcharset); ayrıştırılamayan ifade uyarıdır. Debian'da copyright dosyaları makine okunur
  biçimde güvenilir olmadığı için kural bilinen yalnız-GPL kitaplıkların AD listesidir
  (`YASAK_YEREL`: fftw3, gsl, poppler, ghostscript, jbig2dec, x264, x265, postproc, mad, faad,
  cdio, dvdcss, xvidcore, mpeg2, pci, iw, parted eklendi; kısa adlar `lib` önekiyle). Windows'ta
  ilk CI koşusunda doğrulanır (NOTLAR W25).
- **D-6 — kapanış testi ekleri izlemiyordu (düşük).** (ad, ekler) çiftleri; `fonttools[woff]` →
  brotli, zopfli artık gezilir (testli).
- **D-7 — sürüm kayması (düşük).** `lisanslar.py kisitlar --platform …` listedeki sürümlerden pip
  kısıt dosyası yazar; `build.sh` ve `build.ps1` `pip install -c` ile kurar (PowerShell 5.1'in
  `>` yönlendirmesi UTF-16 yazacağı için dosyayı betik yazar). Yerel Qt'li derlemede sürüm
  uyarısı kalmadı (fonttools 4.65.0). Windows: NOTLAR W24.
- **D-8 — WebView2 SDK ve Android arşivi Linux paketindeydi (düşük).** spec
  `_webview_platform_disi`: `webview/lib/` Linux'ta, `pywebview-android.jar` her platformda
  süzülür; derleme denetimi bu dosyaları yersiz görürse durur; `kap-ici-test.sh` de arar.
- **D-9 — DEP-5 (düşük).** Ayrı `Files:` paragrafları: `opt/kutuphane-defteri/kutuphane-defteri`
  (PyInstaller önyükleyicisi GPL-2.0-or-later WITH Bootloader-exception + gömülü üçüncü taraf bayt
  kodu) ve `opt/kutuphane-defteri/THIRD_PARTY_LICENSES/*` artık PolyForm'a bağlanmaz.
- **D-10 — beta kanalı kararlı sürümden sonra (düşük).** P-7'nin sözü ("beta kullanıcısı sonraki
  betayı ve kararlı sürümü alır") ilk kararlı sürümden sonra tutmuyordu. `latest_release(
  prereleases=…)`: çalışan sürüm ön sürümse doğrudan sürüm listesi (son 10 yayın) okunur ve en
  yüksek sürüm önerilir; kararlı kurulumda `releases/latest` (yoksa liste) ve `offered` kuralı
  aynen (kararlıya ön sürüm önerilmez); iki kanal ayrı önbelleklenir. `_latest_prerelease` →
  `_highest_listed_release`. `docs/kurulum.md` §3.2 buna göre düzeltildi. Kullanıcı kararı 3 ile
  uyumludur; bilinen sınır (a) kapandı.
- **D-11 — `test_surum_yolu.py` VERSION'ı sabite kilitliyordu (düşük).** Yalnız CalVer + ön sürüm
  eki deseni; ilk beta `2026.10.0-beta.1` bu bölümde kayıtlıdır.
- **D-12 — tanılama (orta).** `giris.py`: duman kipleri (`--pdf-duman`, `--bagimlilik-duman`)
  günlük kurulmadan koşar ve penceresiz exe'de stderr `None`'dır — çıktı artık günlük klasöründe
  `tanilama.log`'a da yazılır (her koşuda baştan; "Hedef PDF", eksik modül/harf, font ve
  fontconfig tanısı, "Çıkış kodu"). `--pdf-duman` sonrasındaki bayraksız öğeler boşlukla
  birleştirilir: PowerShell 5.1 `Start-Process -ArgumentList` boşluklu masa hesabı yolunu ikiye
  bölüyor, yalancı 8 kodu veriyordu. Protokol §2.5 komutu tırnaklar ve tanı dosyasını gösterir.
- **D-13 — protokol düzeltmeleri** (`docs/saha-kabulu.md`): §13.5 artık İPTAL eder (onay okutulmayan
  bütün nüshaları kayıttan düşürüp §14.2 ve §15.2'yi — E17 süresi, TB36 — anlamsızlaştırıyordu);
  onay yeni **§15.5**'te ayrı sayımla ve dökümlerden sonra. §10.6 ve §19.2 saat ön koşulları (BTR
  kimliği, otomatik saat ve konuk saat eşitlemesi kapalı, geri alma; §19.2 anlık görüntüyle) ve
  §21.1'de "saat doğru mu"; §21.1-21.2 `*.githubusercontent.com` sınaması. §24 Pardus 21'de
  zorunlu (24.1-24.3, 24.5), 24.4'e üyelik ve kart, 24.6 etiket kaynağı, 24.10 indirilen yedek
  `backups/`'a, 24.12 önce Çık + açıkken kurma gözlemi (`docs/kurulum.md` §4.1 bilinen sınır;
  KB-4). Günlükte aranan metinler gerçek iletilerle ("Paket ortamı uyarısı:",
  `kutuphane_defteri.tepsi`, "Zorunlu sütun(lar) bulunamadı"; NOTLAR W8 de). 0x2235 → `0x223d`.
  §8.3 iki bölüm (OZET'e "Bölüm başına nüsha" satırı eklendi; varsayılan veride Sanat 29 +
  Danışma 32), §10.2 ve §11.1 (20 nüsha) etiketli nüshalarla, §21.3 portu yeniden 8766'ya
  çevirir. Gözlenemeyen ölçütler: §17.2 Güvenlik kartındaki son indirme cümlesi (Genel Bakış kartı
  §10.6'da), §17.3'ün 14 gün silmesi "uzun süreli gözlem", §17.4 kronometre yöntemi ve "HDD
  yoksa TB3 açık kalır", §12.4 yönetim ekranındaki aramayla karşılaştırma, §15.2 ciltsiz süreli
  yayın yerine sınanabilir ölçüt (süreli yayınlar yalnız ciltli nüshalarıyla, OZET sayısı kadar).
  KVKK: protokol GitHub'da işaretlenmez (doldurulmuş protokol okulda kalır), §0.2'de ad değil
  görev; §3.3 ilçe ve müdür adı uydurma; §25.4 il/ilçe/okul yer tutucuyla.
- **D-14 — eşleme kapısı madde düzeyinde** (`test_saha_kabulu_belgesi.py`): §14.1'de F12 geçen
  her "F<n> ekleri" MADDESİ (numara, kod ya da "başlığı") §26.2'de aynı kimlikle; "F12" ya da
  "saha" geçen her TB kalemi §26.6'da; §14.1 F12 satırının kapsam ve kapı kalemleri §26.1'de.
  S-1'in iddiası artık doğrudur (faz düzeyi yetmiyordu).
- **D-15 — `veri_sizintisi` (düşük).** `YASAK_UZANTILAR` = `depo_sizintisi.RISKLI_UZANTILAR`
  (.csv, .db, .xlsm eklendi; eşitlik testli). Yerel Linux paketinde bu uzantıda dosya yok.
- **D-16 — metin düzeltmeleri.** "yönetici parolası olmadan" → "sistem yöneticisi (sudo) yetkisi
  gerekmez" (site, kurulum ×2; sözlük Parola satırına not). Özet dosyası: siteden
  `SHA256SUMS-<sürüm>.txt`, Linux komutu `sha256sum -c … --ignore-missing` (site, README,
  protokol 1.3). Site gizlilik özeti: program kişi kayıtlarını kendiliğinden silmez, yedekler
  14 gün / son beş güncellemeyle döner. `docs/kurulum.md` §6.3 ve program içindeki Saklama
  metinleri değişmedi: Saklama bağlamında kayıtlardan söz ederler, kurulum.md yedeklerin
  kendiliğinden silinmesini hemen ardından sayar ve ifade F11 metin kilidindedir. `BENIOKU.txt`'de sayısal olmayan sürüm parantezle
  ("… önyükleyicisi (sürüm: derlemede indirilen güncel sürüm)"). Deneme verisi ve test
  yorumlarındaki "kamu malı" iddiası düzeltildi (Güntekin, Safa, Adıvar, Karaosmanoğlu,
  Tanpınar FSEK md. 27'nin 70 yıllık süresi içinde; künye ne kişisel veri ne telif konusudur).
  Güncelleme denetiminde sertifika doğrulama hatası artık "okul ağında engellenmiş olabilir"
  demez: `SERTIFIKA_MESAJI` tarih/saat ve ağın güvenli bağlantı denetimini söyler (doğrulama
  gevşetilmez).
- **BT-1 — yerel Qt'li Linux derlemesi (28.09.2026, düzeltmelerden sonra).** `uret.sh` ağla
  yeniden koşuldu (66 bileşen, 100 lisans dosyası: ICU ve Qt notu eklendi, sürümler değişmedi).
  Qt'li `docker-build.sh`: kısıt dosyasıyla kurulum, 768 dosya ayıklandı, lisans denetimi
  uyarısız (39 Python dağıtımı, 85 Debian paketi; sürüm farkı uyarısı yok), veri sızıntısı
  denetimi, `--bagimlilik-duman`, `--pdf-duman` (tanı çıktısında "Hedef PDF" ve "Çıkış kodu")
  ve `--autotest` geçti; `.deb` 180,1 MB (187,9'dan), `.tar.gz` 247,4 MB (258,6'dan) — TB27.
  Qt'li `.deb` temiz debian:11 kabında kurulum provasından geçti (`test-kurulum.sh 11`; yeni
  Qt-GPL ve pywebview `find` denetimleri dahil; ifadenin ihlali yakaladığı sahte ağaçla ayrıca
  sınandı).

**F12 ekleri — açık kalanlar (27.09.2026; düzeltme turuyla güncellendi 28.09.2026; dört karar
28.09.2026'da verildi — karar turu aşağıda).**

- **KB-1 — KULLANICI KARARI (28.09.2026): beta için (a) yazılı teklif; kararlı sürümden önce
  (b) Windows'un MSYS2 kaynak arşivleri Release'e** — LGPL kütüphanelerin tam kaynağına erişim
  (TB28'in kalanı). pystray'in kaynağı pakettedir. Qt 6.8.3 / PySide6 (yalnız Linux) tam kaynak
  adresleri (download.qt.io) `BENIOKU.txt`'de; paketle gelen LGPL-2.1'li sistem kütüphanelerinin
  kaynak paketi adresleri derlemede `yerel-kutuphaneler/`'e yazılır. LGPL-2.1 §6 kaynağın
  dağıtımla aynı yerden sunulmasını ya da en az üç yıl geçerli yazılı teklif ister. Seçenekler:
  (a) yazılı teklif (`BENIOKU.txt`'ye üç yıllık teklif cümlesi + iletişim adresi; maliyetsiz,
  üreticinin metnine eklenir), (b) kaynak arşivlerinin Release'e ve `indir.okulapp.org`'a ayrı
  "kaynak" paketi olarak konması (Windows MSYS2 kaynakları onlarca MB; Qt kaynağı ~1 GB — ayna),
  (c) ikisi. Öneri beta için (a), kararlı sürümden önce Windows MSYS2 kaynakları için (b) idi;
  karar öneriyle aynıdır. İletişim yolu GitHub deposunun Issues sayfası ya da — 29.09.2026
  kullanıcı kararıyla (İA-2) — geliştiricinin e-postasıdır; kişi adı, unvan ve kurum adı
  yazılmaz (28.09.2026'daki ilk hâlinde e-posta da yazılmıyordu); (b)'nin kaynak paketi
  Release'e konur (kararda `indir.okulapp.org` anılmadı). Uygulama: KT-1; (b) KT-5 listesinde.
- **KB-2 — KULLANICI KARARI (28.09.2026): Pardus'un taşınabilir arşivinde Ağ Kataloğu
  AÇILAMAZ** (F5 ekleri 27'den süren karar) — Windows'un taşınabilir paketiyle aynı davranış;
  katalog yalnız kurulu pakette (`.deb`) açılır. Protokol §24.11 artık gözlem değil
  doğrulamadır. Uygulama: KT-2.
- **KB-3 — KULLANICI KARARI (28.09.2026): beta için (a) adresle kalır; kararlı sürümden önce
  (b)** (düzeltme turu D-2) — Qt ve Chromium üçüncü taraf bildirimlerinin tam METNİ Linux
  paketine girsin mi. Bugün ICU'nun lisans metni pakette, öbürleri (Qt kitaplıklarına derlenmiş
  kod, Qt WebEngine'deki Chromium bileşenleri) resmî sayfaların ve kaynak arşivinin adresiyle
  verilir. Seçenekler: (a) adresle kalsın (bugünkü hâl); (b) üretici Qt 6.8.3 kaynak
  arşivindeki `qt_attribution.json` dosyalarından pakete giren modüllerin bildirim metnini
  üretsin (qtbase + qtwebengine kaynağı indirilir, çıktı tahminen birkaç MB; yalnız Linux
  paketine konur). Öneri beta için (a), kararlı sürümden önce (b) idi — BSD türü lisanslar
  bildirimin dağıtımla "birlikte" verilmesini ister; karar öneriyle aynıdır. Uygulama: KT-3;
  (b) KT-5 listesinde.
- **KB-4 — KULLANICI KARARI (28.09.2026): beta için (a) belge yeterli; (b) KOŞULLU — saha
  kabulünde (§24.12) sorun görülürse kararlı sürümden önce** (düzeltme turu D-13) — Pardus
  paketinde açık programın kapatılması. Windows kurulumu açık programa kapanma isteği gönderir
  (§4.2); `.deb`'in `prerm`'i hiçbir şey yapmaz — program açıkken kurulum ya da kaldırma
  dosyaları çalışan programın altında değiştirir. Bugün belgelenmiştir (`docs/kurulum.md` §4.1
  "önce Çık", protokol §24.12 gözlem). Seçenekler: (a) belge yeterli; (b) `prerm` çalışan
  kopyaya tek kopya kanalı üzerinden düzenli kapanma isteği gönderip bekler (kök hakla koşar,
  masa hesabının oturumuna ulaşmak ek iş). Öneri beta için (a); sahada (§24.12) sorun görülürse
  kararlı sürümden önce (b) idi; karar öneriyle aynıdır. Uygulama: KT-4; (b) KT-5 listesinde
  (`docs/teknik-borc.md` TB40).
- **Bilinen sınırlar.** (a) *Beta kanalı:* KAPANDI (düzeltme turu D-10) — beta kullanıcısı ilk
  kararlı sürümden sonra da sonraki betayı alır; kararlı kullanıcıya beta önerilmemesi sahada
  ancak kararlı sürümden sonra gözlenir. (b) *Geçişli bağımlılıklar:* KAPANDI (D-7) — paket
  ortamı listedeki sürümlere kısıtlıdır; kısıt dosyası liste `uret.sh` ile tazelenince
  kendiliğinden değişir. (c) Qt WebEngine'in Chromium bildirimleri ve Qt'ye derlenmiş öbür
  kodun bildirimleri pakete metin olarak konmadı, adresle verilir (ICU'nunki pakette) — KB-3
  (a); kararlı sürümden önce (b), KT-5.
  (d) setuptools
  pakete cffi'nin çalışma anında kullanılmayan yardımcısı üzerinden girer (MIT, listede);
  dışlanması çalışma anı riski taşıdığı için yapılmadı. (e) Windows'ta yerelde doğrulanamayanlar
  (W21-W25: MSYS2 pacman veritabanı, lisans dosyaları ve SPDX değerlendirmesi CI koşucusunda,
  pystray'in `py` kipi, BOM'lu lisans sayfası, pip kısıt dosyası) PR'ın ilk CI Windows
  koşusunda ve sahada görülür. (g) Qt'li Linux paketinin penceresi (Qt WebEngine) düzeltme
  turundaki ayıklamadan sonra yalnız Pardus'ta gerçek masaüstünde görülür (protokol §24.3,
  24.5 — Pardus 21 zorunlu). (f)
  `okulapp.org/kutuphane-defteri` site adımı yayına girene dek 404 verir (protokol §21.1 bunu
  beklenen diye yazar); site görseli geçici logodan türer (TB4 — 29.09.2026'da kapandı, site
  görseli yeni logodan türer: aşağıda "kullanıcı kararları (29.09.2026)" L-1).
- **Sıradaki (ana oturum, kullanıcı onayıyla):** PR ve CI (Windows lisans kapısının ilk koşusu),
  beta etiketi `v2026.10.0-beta.1` (Release + R2), okulapp.org site adımı (ayrı depo), saha
  kabulü (kullanıcı, `docs/saha-kabulu.md`), kararlı sürümden önce yapılacaklar (karar turu
  KT-5), kararlı sürüm.

**F12 ekleri — karar turu (28.09.2026).** Kullanıcı açık kalan dört kararı (KB-1…KB-4) verdi;
dördü de önerilen seçenektir. Göç YOK, yeni Python ya da npm bağımlılığı YOK, görevli izin
listesi DEĞİŞMEDİ.

- **KT-1 — KB-1 (a), KULLANICI KARARI: beta için LGPL kaynağına yazılı teklif.** Teklif
  üreticinin metnidir (`packaging/lisanslar/lisanslar.py::_yazili_teklif`), `BENIOKU.txt`'de
  "LGPL BİLEŞENLERİNİN KAYNAK KODU İÇİN YAZILI TEKLİF" başlığıyla LGPL bölümünün ardından
  durur: programın bu dizinle dağıtılan bir sürümünü edinmiş HERKESE, o sürümün paketine giren
  LGPL bileşenlerin tam ve karşılık gelen kaynağı (LGPL-2.1 madde 6(c); LGPL-3.0 bileşenleri
  fiziksel taşıyıcıyla dağıtılırsa GPL-3.0 madde 6(b) — **düzeltme turu DT-7 (29.09.2026):**
  ilk metin LGPL-3.0 için yalnız 6(b)'yi anıyordu; 6(b) fiziksel ürünle dağıtımı kapsar,
  program ağdan dağıtıldığı için LGPL-3.0 bileşenlerinde 6(d) geçerlidir: kaynağa aynı
  yerden ya da nesne kodunun yanındaki açık yönlendirmeyle erişim; teklif metni bunu söyler
  ve Release notu kaynağa yönlendirir). Kapsam `bilesenler.json`'dan türer — bugün pystray (Windows),
  PySide6, PySide6-Addons, PySide6-Essentials, shiboken6 ve PySide6 tekerleklerinin taşıdığı Qt
  kitaplıkları (Linux) — ve paketle gelen LGPL'li sistem kütüphaneleri (`paket-icerigi.txt`,
  `yerel-kutuphaneler/`); pakete yeni bir LGPL bileşen girerse teklife kendiliğinden girer.
  Nasıl istenir: GitHub deposunun Issues sayfası (kayıtta sürüm, platform, bileşen; "kayıtlar
  herkese açıktır: kişisel veri ve okul bilgisi yazmayın"). Kaynak ücretsizdir (ağ sunucusu, ör.
  Release); fiziksel taşıyıcıda ücret gönderim maliyetini aşmaz. Süre: her sürüm, beta dahil,
  yayım tarihinden EN AZ ÜÇ YIL ve o sürüm için destek sürdükçe. **Kişi adı, unvan ve kurum adı
  yazılmaz**; e-posta da ilk hâlinde yazılmıyordu, 29.09.2026 kullanıcı kararıyla Issues'un
  yanına ikinci yol olarak eklendi (aşağıda İA-2); depo adresi tek sabittir (`DEPO_ADRESI`) ve güncelleme denetiminin varsayılan deposuyla
  (`updates.py::GITHUB_REPOSITORY`) aynıdır — `.deb` `copyright`'ın
  `Upstream-Contact`'ı da aynı sabitten gelir ve teklife işaret eder. Kapı testleri
  (`test_lisans_kapisi.py`, üç yeni): depodaki `BENIOKU.txt` üreticinin `bilesenler.json`'dan
  ürettiği metinle BİREBİR (elle düzeltme ya da `uret.sh` koşulmadan değişen üretici metni
  kapıyı kırar); teklifin içeriği (süre, dayanak, ücret, adres, her LGPL bileşen sürümüyle) ve
  e-posta, telif sahibinin adı, unvan ve kurum sözcüklerinin yokluğu (e-posta denetimi İA-2'de
  "dizinde tek adres, o da teklifin içinde" oldu); depo adresinin güncelleme
  deposu ve `Upstream-Contact` ile eşitliği. `uret.sh` Docker'da ağla yeniden koşuldu (66
  bileşen, 100 lisans dosyası); öncekiyle farkı YALNIZ `BENIOKU.txt`'deki teklif bölümüdür
  (öbür 101 dosya bayt bayt aynı). Belgeler: `docs/kurulum.md` (§3.1 ve §4.1'deki lisans
  cümlesi teklife işaret eder), `packaging/README.md`, CLAUDE.md §2-10 (lisans halkası),
  protokol §2.2 ve §24.1. *Bilinen sınır:* depo adresi GitHub hesap adını taşır — kararın
  seçtiği iletişim yolu budur; program (güncelleme denetimi) ve `.github/ISSUE_TEMPLATE` aynı
  adresi zaten kullanır.
- **KT-2 — KB-2, KULLANICI KARARI: Pardus'un taşınabilir arşivinde Ağ Kataloğu açılamaz**
  (Windows'un taşınabilir sürümüyle aynı; yalnız `.deb`). §5.2 ve F5 ekleri 27 karara göre
  güncellendi; CLAUDE.md §2-1 değişmezlerine eklendi. Belgeler iki platforma genişletildi:
  `docs/kurulum.md` §3.3, §4.2, §8.1, §8.5; `docs/ag-kurulumu.md` §3 ve §9; kılavuzun Ağ
  Kataloğu bölümü (FE testi); sözlük (§1 "Kurulumsuz paketler" satırı); protokol §24.11 artık
  doğrulamadır (§26.2, §26.7). Kodun kendisi (taşınabilir arşivi tanıma ve açmayı reddetme,
  ekrandaki gerekçe) aynı turun kod kolundadır; belgeler genel ifadeyle "taşınabilir sürümde
  Ağ Kataloğu sunulmaz; katalog için program kurulur" der, ekran ve ileti metinleri sözlük
  §4.9'dadır (düzeltme turu).
  **Ölçüt ve kapı (kod kolunun kaydı; kasıtlı kararlar — kusur sanılmasın):** tespit
  `desktop/dagitim.py`: çalışan program dosyası (`sys.executable`) dpkg'nin
  `kutuphane-defteri` listesindeki (`/var/lib/dpkg/info/kutuphane-defteri.list`, çok
  mimarili `kutuphane-defteri:<mimari>.list` de) bir dosyayla AYNI DOSYA değilse
  (`os.path.samefile`: `/usr/bin` bağlantısı ve bağlantılı `/opt` da tutar) taşınabilir
  arşivdir. **Yol öneki** (arşiv `sudo` ile `/opt`'a açılabilir), **ufw/firewalld tanımı**
  (sistem genelidir; `.deb` kuruluyken ev dizinindeki kopya da kurulu sayılırdı) ve **dosya
  sahibi** (sudo ile açılan arşiv de köke aittir) ölçüt DEĞİLDİR. Liste okunamazsa `.deb`'in
  sabit program yolu karşılaştırılır (kurulu paket okuma aksaklığıyla taşınabilir sayılmasın).
  Paketsiz çalışma (testler, geliştirme, ağ provası) ve `--autotest` kapıdan etkilenmez.
  Kapı `desktop/katalog_kontrol.py`'dedir (T16): `ac()` ayarı YAZMAZ; açık kalmış ayarda
  katalog kalkmaz, durum "açılamadı"dır, ağ ve güvenlik duvarı okunmaz, kendiliğinden
  yeniden denenmez, günlük IP denetimi "afişi yeniden basın" demez; tepsi "aç"ı sunmaz,
  "kapat" serbesttir; Ağ Doktoru Linux komutu vermez; ayar ucu (PUT) kapalı ayarı açığa
  çevirmez (400, alan `acik`). Düzeltme turunun eklediği: belge uçları 409, `.deb` de
  kuruluysa ileti `./kaldir.sh` yolunu söyler (DT-1), derlemede `--dagitim-duman` (DT-6).
  Windows'ta bu katmanda tespit YOKTUR (`PAKET`).
  *Bilinen fark:* Windows'ta ayrımın tek dayanağı güvenlik duvarı denetiminin 2. maddesidir —
  Ağ Doktoru'ndaki "Kuralı ekle/güncelle" UAC onayıyla kuralı taşınabilir programın kendi
  yoluna yazarsa beş madde tutar ve katalog açılır; kural aynı adı taşıdığı için
  (`Kutuphane Defteri Katalog`, Inno ile aynı) aynı bilgisayardaki kurulu programın kuralının
  yerini alır ve kurulu programın katalogu 2. maddeden düşer. Pardus'ta ise taşınabilir
  arşivde katalog hiç açılmaz. Kararın "Windows'la aynı davranış" ifadesi varsayılan
  kullanımda doğrudur. **Düzeltme turu DT-3 (29.09.2026):** ilk kayıttaki "belgeler bu yolu
  önermez" gerekçesi eksikti — yolu belge değil programın kendi ekranı önerir (1. maddenin
  iletisi düğmeyi gösterir, düğme Windows'ta koşulsuz görünür). Belgeler artık gerçek
  davranışı yazar ("varsayılan olarak açılmaz; kural taşınabilir sürüme yazılırsa açılır ve
  kurulu programın kuralının yerini alır; önerilmez"). Windows'ta kesin kapı AÇIK KULLANICI
  KARARIDIR (DT-3).
- **KT-3 — KB-3 (a), KULLANICI KARARI:** beta'da Qt ve Chromium bildirimleri adresle kalır
  (`Qt-6.8.3-ucuncu-taraf-NOT.txt`, bugünkü hâl); kod değişmedi. (b) KT-5'te.
- **KT-4 — KB-4 (a), KULLANICI KARARI:** beta için belge yeterli (`docs/kurulum.md` §4.1 "önce
  Çık"); kod değişmedi. Kılavuzun Güncelleme bölümü Pardus için de "kurmadan önce Çık"
  der (önceden yalnız Windows için; FE testi). Protokol §24.12'deki "program açıkken yeniden
  kurma" gözlemi artık isteğe bağlı değildir: (b)'nin koşuludur. (b) KT-5'te ve
  `docs/teknik-borc.md` TB40'ta (yeni kalem; protokol §26.6'da eşlendi).
- **KT-5 — KARARLI SÜRÜMDEN ÖNCE YAPILACAKLAR** (bu turda YAPILMADI; kararlı sürüm etiketi
  bunlar kapanmadan atılmaz; 1-3 aynı: `docs/teknik-borc.md` TB28 kalanı ve TB40; 1-4 aynı:
  CLAUDE.md §7):
  1. **KB-1 (b) — Windows'un LGPL sistem kütüphanelerinin kaynak arşivleri Release'e.** Windows
     paketindeki LGPL lisanslı MSYS2 kütüphanelerinin (glib, pango, fribidi, libthai, libdatrie,
     libiconv, libintl …) kaynak arşivleri, derlemede `yerel-kutuphaneler/`'e yazılan
     `repo.msys2.org/mingw/sources/…src.tar.zst` adreslerinden alınıp Release'e ayrı bir
     "kaynak" paketi olarak konur (yayın işi `paketleme.yml`). Kapı: `paket-icerigi.txt`'deki
     her LGPL MSYS2 paketinin kaynağı arşivde; `BENIOKU.txt`'deki teklif metni kaynağın
     Release'te de bulunduğunu söyler (üretici, `uret.sh`).
  2. **KB-3 (b) — Qt ve Chromium bildirimlerinin tam metni.** Üretici Qt 6.8.3 kaynak
     arşivindeki (qtbase + qtwebengine) `qt_attribution.json` dosyalarından pakete giren
     modüllerin bildirim METNİNİ üretir; yalnız Linux paketine girer (tahminen birkaç MB);
     `Qt-6.8.3-ucuncu-taraf-NOT.txt` ona işaret eder; kapı testi.
  3. **KB-4 (b) — KOŞULLU: `.deb` `prerm` açık programı düzenli kapatır.** Yalnız saha
     kabulünde protokol §24.12'nin gözleminde (program açıkken yeniden kurma) sorun görülürse:
     `prerm` çalışan kopyaya tek kopya kanalı üzerinden kapanma isteği gönderip bekler (kök
     hakla koşar; masa hesabının oturumuna ulaşmak ek iş). Sorun görülmezse TB40 kabul edilmiş
     kalan risk olarak kapanır.
  4. **Saha kabulünde çıkacaklar.** Protokol §27 bulgu kaydındaki engelleyici ve önemli
     bulgular kararlı sürümden önce kapanır ya da gerekçeyle ertelenir (protokol sonucu en az
     "Koşullu kabul"); PR'ın ilk CI Windows koşusunda görülenler (NOTLAR W21-W26).
  5. **DT-3 (a) — Windows'un taşınabilir sürümünde kesin kapı** (KULLANICI KARARI 29.09.2026;
     aşağıda DT-3, `docs/teknik-borc.md` TB41). `desktop/dagitim.py`'ye Windows ölçütü: program
     klasöründe Inno kaldırıcısı (`unins000.exe`) VAR ve HKLM
     `…\Uninstall\{6EA9384D-3BC5-4D2F-9025-ADB60E01897C}_is1` `InstallLocation` program
     klasörüne eşit → kurulu; değilse taşınabilir. Taşınabilirde "Kuralı ekle/güncelle" ve
     güvenlik duvarı 1. maddesinin önerisi kalkar, `KatalogKontrol` Linux'taki gibi reddeder.
     Saha kabulünde gerçek kurulumla iki yönde sınanır (kurulu → açılır; zip → açılmaz).
  6. **TB42 (a) — Windows tepsisinde elle çizilmiş küçük simge** (ANA OTURUM KARARI 30.09.2026;
     `docs/teknik-borc.md` TB42). `PystrayTray`'de pystray'in Win32 alt sınıfında
     `_assert_icon_handle` ezilir, depodaki `.ico` `SM_CXSMICON` boyutunda yüklenir; gerçek
     Windows'ta DPI ölçekleriyle sınanmadan pakete girmez (NOTLAR W13'e saha satırı). Aynı işte
     48 px kesim de elle çizilir: ana çizimden küçültülen 48'de barkodlu etiket kahverengi-gri
     bir bloğa dönüşüyor (Windows 36/40/48'i bu kareden alır).

**F12 ekleri — karar turunun doğrulama ve düzeltme turu (29.09.2026).** Karar turunun iki
kolu (A: KB-2 kodu, B: KB-1 teklifi ve belgeler) denetlendi, denetimin 13 bulgusu kaynağında
yeniden doğrulandı; 13'ü de gerçek çıktı (3 ile 8; 5, 10 ile 11 aynı konunun yüzleridir).
Göç YOK, yeni Python ya da npm bağımlılığı
YOK, görevli izin listesi DEĞİŞMEDİ, yeni uç yok (dört belge ucuna kapı eklendi).

- **DT-1 — `.deb`'e geçişte döngü.** `kur.sh` menü kaydını `~/.local/share/applications/`'a,
  uçbirim bağlantısını `~/.local/bin/`'e yazar; ikisi `.deb`'inkiyle aynı adı taşır ve XDG ile
  PATH önceliğinde onu gölgeler. `.deb` sonradan kurulup `./kaldir.sh` koşulmazsa menü
  taşınabilir sürümü açmayı sürdürür, ileti ise "`.deb` ile kurun" demeyi. Düzeltme:
  `dagitim.deb_paketi_kurulu()` (listede program adı geçen ve diskte duran dosya; liste
  okunamazsa sabit yol) — taşınabilir sürüm açıkken `.deb` de kuruluysa son hata ve bant
  "programdan çıkın, `./kaldir.sh` ile kaldırın, menüden açın" der (`durum()["deb_kurulu"]`);
  genel ileti ve bant `.deb`'den önce `./kaldir.sh`'i söyler. Belgeler: `docs/kurulum.md` §4.2,
  `docs/ag-kurulumu.md` §3, kılavuz, arşivin `BENIOKU.txt`'si, sözlük §4.9. Testler:
  `test_dagitim.py`, `test_katalog_kontrol.py`, FE bant testleri.
- **DT-2 — Ağ Hizmeti Bilgi Notu yarım cümle.** Taşınabilir denetimde komut boş, araç dolu:
  şablon "BTR şu komutu çalıştırır:" deyip boş kalıyordu. Şablon `linux.tasinabilir` için
  "katalog bu bilgisayarda açılmaz; güvenlik duvarı kuralı gerekmez" der, komut cümlesi yalnız
  komut varken basılır (kurulu pakette komut boşsa da). Ayrıca DT-4'ün kapısı notu hiç
  üretmez. Testler: `test_ag_belgeleri.py` (iki yeni).
- **DT-3 — Windows'un taşınabilir sürümü (bulgu 3 ve 8).** Kararın "Windows'la aynı" öncülü
  yalnız varsayılan kullanımda doğru; programın kendi 1. madde iletisi "Kuralı
  ekle/güncelle"yi önerir, düğme kuralı taşınabilir exe'ye yazar ve aynı adlı kurulu program
  kuralını ezer. Kod DEĞİŞMEDİ (Windows davranışı kullanıcı kararı ister); belgeler gerçek
  davranışa çekildi: sözlük §1 "Kurulumsuz paketler", `docs/kurulum.md` §3.3, §4.2,
  `docs/ag-kurulumu.md` §9, kılavuz (FE testi), site indirme tablosu, protokol 23.1 ("Kuralı
  ekle/güncelle"yi kullanmayın) ve §26.7, KT-2 gerekçesi. Seçenekler: (a)
  Windows'a da kesin kapı — `dagitim.py`'ye Windows ölçütü (programın yanında Inno kaldırıcısı
  `unins000.exe` VAR ve HKLM `…\Uninstall\{6EA9384D-3BC5-4D2F-9025-ADB60E01897C}_is1`
  `InstallLocation` program klasörüne eşit → kurulu), taşınabilirde "Kuralı ekle/güncelle" ve
  1. maddenin önerisi kalkar; (b) fark kabul edilir, bugünkü dürüst metinler kalır.
  **KULLANICI KARARI (29.09.2026): beta bugünkü davranışla çıkar, kesin kapı (a) kararlı
  sürümden önce yapılır** — KT-5 madde 5, `docs/teknik-borc.md` TB41. Gerekçe: Windows ölçütü
  yalnız gerçek kurulumla (Inno kaldırıcısı ve kayıt defteri) sınanabilir; yanlış bir tespit
  kurulu programda da katalogu kapatırdı. Beta'da varsayılan kapalıdır ve belgeler
  "Kuralı ekle/güncelle"yi taşınabilir sürümde kullanmamayı söyler.
- **DT-4 — Ağ Doktoru taşınabilirde port sınama komutu ve katalog belgeleri sunuyordu.**
  Afiş `son_afis_ip`'i yazıyor, PYS metni tahta ağından erişim istiyordu. Düzeltme: Dinleyici
  Sınaması ve Belgeler kartları `sunulur: false` iken yalnız gerekçe yazar; `poster/`,
  `info-note/`, `bookmarks/`, `pys-text/` 409 `katalog_sunulmaz`
  (`ag_doktoru.belgeler_sunulur_mu`; karar denetçinin, denetçi yoksa kapı yok). Testler:
  `test_ag_doktoru.py` (iki yeni), `AgDoktoruPage.test.tsx`.
- **DT-5 — Sözlük, kılavuz ve arşivin notu (bulgu 5, 9, 10).** Sözlük: tepsi satırı "Ağ
  Kataloğu: taşınabilir sürümde sunulmaz", §4.9'a bantlar, kart metinleri, iki son hata ve ayar
  ucunun reddi birebir (rozet listesi değişmedi). Kılavuz: "Açılamadı" maddesi taşınabilir
  arşivde açık kalmış ayarı, Ağ Doktoru kartlarının taşınabilirdeki hâli. `packaging/linux/
  BENIOKU.txt`: katalog bu arşivde yok, `.deb`'den önce `./kaldir.sh`, yazılı teklif.
- **DT-6 — Paketli ikilide dağıtım tespiti otomatik kapıda sınanmıyordu.** Yeni teşhis kipi
  `--dagitim-duman [tür]` (`giris.py`; çıkış kodu 11 = `EXIT_DISTRIBUTION_SMOKE_FAILED`,
  `desktop/errors.py` ve `docs/kurulum.md` §11 ile ikiz): `build.sh` taşınabilir ağaçtaki
  ikilide `tasinabilir`, `kap-ici-test.sh` gerçek `dpkg -i`'den sonra `/usr/bin` bağlantısıyla
  ve `/opt` yoluyla `kurulu` bekler. Protokol 24.2 ve 24.11 de koşar. Sözleşme testi
  `test_spec_kapsami.py`. Kapının ilk gerçek koşusu PR'ın CI Linux işindedir.
- **DT-7 — Teklifteki madde atfı.** KT-1'de. Üretici metni (`_yazili_teklif`), kapı testi
  (`test_lisans_kapisi.py`: 6(b) fiziksel taşıyıcıda, 6(d) ağdan dağıtımda, "yalnız 6(b)"
  ifadesi yok), `uret.sh` yeniden koşuldu (öncekiyle farkı YALNIZ `BENIOKU.txt`'nin iki
  paragrafı); Release notu LGPL kaynağına yönlendirir (`paketleme.yml`; Qt/PySide6 sürümü
  lisans listesiyle `test_surum_yolu.py`'de eşitlenir); site indirme bölümüne aynı
  yönlendirme. Bu bir lisans metni okumasıdır, hukuki görüş değildir. *Not (doğrulanacak):*
  LGPL-2.1'in md. 4'ü, kütüphanenin nesne kodu dağıtılırken kaynağın birlikte ya da aynı
  yerden verilmesini ister (yazılı teklif LGPL-2.1 md. 6(c)'de, kütüphaneyi kullanan eser için
  geçer). LGPL-2.1 metni bu depoda yoktur (derlemede `yerel-kutuphaneler/`'e girer); madde
  KB-1 (b) işinde metinden doğrulanır — MSYS2 kaynak arşivlerinin Release'e konması Windows
  için bunu da karşılar, kararlı öncesi listede kalır.
- **DT-8 — Protokol 24.11** gerçek davranışa ve protokolün sırasına göre yeniden yazıldı:
  önce `.deb`'den Çık (ortak veri klasörü ve tek kopya kilidi), tam yolla açma, "aç"
  düğmesinin yokluğu hata değildir, 24.7'den açık kalan ayarda "Açılamadı" beklenir, sonunda
  `./kaldir.sh` ve menüden açılan `.deb` programının katalogu açması (A kolunun istediği saha
  kanıtı). 24.2'ye `--dagitim-duman kurulu`.
- **DT-9 — Ana referans ve CLAUDE.md** KB-2'nin nasıl uygulandığını kaydeder: §5.2, KT-2
  (ölçüt, seçilmeyen ölçütler, kapının yerleri), CLAUDE.md §2-1.
- **DT-10 — Kararlı öncesi liste** üç yerde eşitlendi: CLAUDE.md §7 (4) PR'ın ilk CI Windows
  koşusunu da anar; KT-5 başlığı hangi yerin hangi maddeleri taşıdığını söyler.

**F12 ekleri — ilk CI Windows koşusu (29.09.2026, PR #9).** Windows paket işi `lisanslar.py
paket` denetiminde dört bulgu sınıfıyla durdu; dördü de kaynağında doğrulandı ve kökten
giderildi. Göç YOK, yeni Python ya da npm bağımlılığı YOK, görevli izin listesi DEĞİŞMEDİ.
Ayrıntı: `packaging/README.md` "İlk CI Windows koşusunun bulguları" ve "Aynı günün doğrulama
turu", `packaging/windows/NOTLAR.md` W21-W26.

- **CI-1 — Universal CRT (43 dosya).** PyInstaller 6.11 `ucrtbase.dll` ve `api-ms-win-*.dll`'i
  `_win_includes`'ta tutar, PATH'te bulduğu ilk kopyayı alır (koşucuda Temurin JDK). UCRT
  Windows 10/11'in bileşenidir, uygulama klasöründeki kopya kullanılmaz (Microsoft Learn,
  "Universal CRT deployment"). Spec `lisanslar.ucrt_suz` (Analysis sonrası), `build.ps1`
  PyInstaller'ı yalın PATH'le koşar, DLL kapanışı UCRT almaz, denetim TOC'ta ve diskte durur,
  Inno `MinVersion=10.0`. Lisans listesindeki Microsoft bileşeni "Visual C++ çalışma zamanı"dır.
- **CI-2 — MSYS2 `etc/fonts` (25 dosya).** hooks-contrib `hook-weasyprint`'in topladığı
  fontconfig yapılandırması mingw-w64-x86_64-fontconfig'in %FILES% kaydındaydı; veritabanı
  yalnız DLL yollarını tutuyordu. Sahiplik artık %FILES%'teki TAM yoldur (önek ya da desen
  kuralı yok); DLL dışı dosyada pacman `mtree` sha256 özeti de tutmalıdır.
- **CI-3 — colorama ve `packaging`.** colorama hiçbir pinin kapanışında değildir: koşucunun
  varsayılan Python'una (setup-python'ın seçtiği aynı kurulum) imajda pipx kurulur, Django onu
  koşullu import eder. `build.ps1` yalıtılmış sanal ortamda derler; colorama listeye EKLENMEDİ.
  `packaging` setuptools'la girer (vendored bağımlılığın kurulu olanını tercih eder, PyInstaller
  onu her ortama kurar): üretici `KURULUYU_TERCIH_EDEN` kuralıyla iki platformu ayrı çözer,
  `uret.sh` farkı yalnız `packaging`'in Windows işareti ve Microsoft notudur. Paket denetimi
  artık Analysis değil SON aşama TOC'larını (COLLECT/PYZ/PKG/EXE) okur.
- **CI-4 — `pywebview-android.jar`.** pywebview'ın kendi kancası `webview/lib`'i Windows'ta
  Analysis sırasında toplar; `_webview_platform_disi` Analysis'ten sonra da uygulanır.
  `runtimes/win-arm64` ve `win-x86` kalır (`edgechromium.py` üçünü de arar).
- Yerel kanıt: Qt'siz Linux derlemesi (`KD_WITH_QT=0 docker-build.sh`) yeni TOC kuralıyla
  denetimden geçti (`packaging` qtpy olmadan da pakette, setuptools üzerinden); yeni sahiplik
  kuralı geliştirme makinesinin gerçek MSYS2 veritabanında 25 `etc/fonts` dosyasını özetiyle
  fontconfig'e bağladı. Windows'ta düzeltmeli hattın ilk koşusu PR'ın sonraki CI'ındadır.

*Doğrulama turu (aynı gün).* Bağımsız doğrulama dört düzeltmenin kök nedenini ve etkisini
kaynaktan yeniden doğruladı (UCRT: 88 PE dosyasının içe aktarma tablosu okundu, hiçbiri
`ucrtbase.dll`'i doğrudan içe aktarmıyor, MSYS2 DLL'leri yalnız `msvcrt.dll` kullanıyor;
colorama iki platformun `uv` çözümünde de yok; spec süzgeçleri Windows'ta gerekli bir pywebview
dosyasını çıkarmıyor) ve düzeltmelerin açtığı ya da açık bıraktığı beş noktayı buldu; hepsi
kökten giderildi, testle kilitlendi:

- **CI-5 — Sanal ortam depo içinde, kapı gevşemişti.** `dist\_venv-win` depo içindedir ve
  `paketi_denetle` depo kuralını site-packages'tan ÖNCE sınıyordu: sanal ortamın RECORD'suz
  dosyası hata yerine sessizce "proje dosyası" sayılırdı (sahibi olan dağıtım da liste
  denetiminden kaçardı). Artık dosyayı kapsayan EN DAR kök sınıfı belirler (`_en_dar_sinif`;
  eşitlikte katı olan kazanır); dizinler `python_dizinleri` ile hesaplanır ve test Windows
  düzenini ("nt" şeması, depo içindeki sanal ortam, depo dışındaki temel yorumlayıcı) kurar.
- **CI-6 — Paket içi fontconfig TOC'a taşındı.** build.ps1 fonts.conf'u lisans denetiminden
  SONRA eziyordu: `paket-icerigi.txt` pakette olmayan MSYS2 dosyasını fontconfig paketinin
  dosyası diye yazıyordu; conf.d'deki 25 dosya, projenin fonts.conf'u `<include>` taşımadığı
  için hiç yüklenmiyordu ("conf.d bilinçli olarak korunur" gerekçesi geçersizdi). spec
  `lisanslar.fontconfig_yerlestir` MSYS2 `etc/fonts` ağacını ayıklar ve `fonts.paket.conf`'u
  `etc/fonts/fonts.conf` hedefiyle ekler; eski adım 4b kalktı. Çalışma davranışı değişmez
  (aynı fonts.conf, conf.d zaten yüklenmiyordu); denetim diskte yalnız o dosyayı kabul eder
  (`fontconfig_paket_denetimi`), `--pdf-duman` PDF'in DejaVu ile dizildiğini sınar. Düzeltici
  bunu karar kalemi olarak bırakmıştı; davranış değişmediği için karar gerektirmez — **ANA
  OTURUM KARARI (29.09.2026): onaylandı.**
- **CI-7 — Duman testleri koşucunun PATH'iyle koşuyordu.** Dondurulmuş `find_library` PATH'e
  baktığından paketten eksik bir WeasyPrint DLL'i koşucunun mingw64\bin kopyasıyla gizlenebilirdi.
  `Invoke-Uygulama` artık Windows'un varsayılan sistem PATH'iyle (`Get-SistemPath`) koşar; yeni
  `packaging/windows/paket_kapanisi.py` (yalnız standart kitaplık) paketteki her `.exe/.dll/.pyd`'nin
  içe aktardığı (gecikmeli dahil) her DLL'in pakette ya da Windows 10/11'in bileşeni (API
  kümeleri, `WINDOWS_SISTEM_DLL`) olduğunu dosyalar üzerinden sınar. Liste 88 gerçek PE
  dosyasından (yerel CPython 3.12, paketin Windows tekerlekleri, 30 MSYS2 DLL'i) çıkarıldı;
  `ucrtbase.dll` Windows 10+ bileşeni olarak listededir, Visual C++ çalışma zamanı değildir (pakette
  olmalı). UCRT kararı böylece dosya düzeyinde kilitlenir (W26).
- **CI-8 — Windows Python kümesi yalnız kısmen pinliydi.** Mutasyon sondası: proxy_tools,
  typing_extensions ya da bottle'ın `windows` işareti düşünce, clr_loader `linux`'a çevrilince kapı
  testleri geçiyordu (derlemede yalnız uyarı olurdu). `BEKLENEN_PYTHON_KUMELERI` iki platformun
  kümesini `uv` ile bağımsız çözümden sabitler; yedi mutasyonun yedisi de artık yakalanır.
- **CI-9 — Belgeler.** NOTLAR W21 düzeltmeli koşuda beklenen zararsız çıktıları yazar
  (`api-ms-win-crt` "Library not found" uyarıları — Windows Server 2025'te PyInstaller'ın
  bastırması çalışmaz —, UCRT ayıklama satırının görünmeyebilmesi); W25'teki fontconfig lisansı
  bilgisi yerel veritabanından geldiği için öyle nitelendi; build.ps1 yorumu PyInstaller'ın
  `sys.base_prefix` adımını anar; `docs/kurulum.md` taşınabilir zip'i "Windows 10/11" diye yazar
  (MinVersion yalnız kurulum dosyasını korur).
- Doğrulama sonucu, bulgu olmayanlar: UCRT'nin paketten çıkması Windows 10/11'de programı
  bozmaz; spec süzgeçleri gerekli bir pywebview dosyasını çıkarmaz; Linux listesi değişmedi.
  Qt'li Linux derlemesi (`bash packaging/linux/docker-build.sh`, Qt=1) yeni TOC ve en dar kök
  kuralıyla yerelde uçtan uca geçti: Qt'nin yalnız GPL'li modüllerinden 768 dosya ayıklandı,
  lisans denetimi 39 Python dağıtımı / 85 sistem kütüphanesi paketi / 296 proje dosyası,
  duman testleri (`--dagitim-duman` dahil), `.deb`, taşınabilir arşiv ve son veri sızıntısı
  denetimi tamam. PR'ın CI Linux işinde "Lisans denetimi başarılı" satırı yine izlenir.

**F12 ekleri — kullanıcı kararları (29.09.2026): iletişim, aydınlatma ve logo.** Kullanıcı: "iletişim
için diğer projelerde olduğu gibi benim bilgilerimi verebilirsin … aydınlatma metninde de
gerekli güncellemeyi yap"; site alt bilgisi olduğu gibi kalır. Aynı gün verilen dört KULLANICI
KARARI: (1) logo — üç taslaktan **A "Raf ve etiket"** seçildi (L-1); (2) iletişim — kullanıcının
adı ve e-postası kardeş projelerdeki gibi kullanılır, **unvan ve kurum adı YOK** (İA-1; LGPL
yazılı teklifine e-posta eklenmesi bu kararın uygulamasıdır — İA-2); (3) site alt bilgisi
olduğu gibi kalır; (4) E13'te okuma ödülü aday listesinin hukuki sebebi ve yöntemi **ONAYLANDI**
(İA-3). Göç YOK, yeni Python ya da npm bağımlılığı YOK, görevli izin listesi DEĞİŞMEDİ.
okulapp.org sayfaları bu kaydın dışındadır (ayrı iş kolu, okulapp.org deposu).

- **İA-1 — İletişim kardeş programlardaki biçimdedir: ad + e-posta; unvan ve kurum adı YOK.**
  Hakkında → Geliştirici kartı Kelebek Sınav'ınkiyle zaten aynıydı (ad, `mailto:` bağlantısı,
  "talep, öneri, hata bildirimi ve şikâyet" cümlesi); karta KVKK cümlesi eklendi (iletiye
  öğrenci, veli ya da personel bilgisi, gerçek veri içeren ekran görüntüsü, yedek ya da
  veritabanı dosyası eklenmez; programdaki kişisel verilere ilişkin başvuru okul müdürlüğünedir
  — E13 §8). README "Lisans ve iletişim" (Disiplin Defteri README'siyle aynı telif + e-posta
  satırı; Okul Zili README'sinde aynı ad ve e-posta "Geliştirici:" satırındadır). `docs/site-icerigi.md` §0 ve §6: sitede iletişim kardeş
  sayfalardaki gibi e-posta düğmesiyle, ad sitenin Hakkımda sayfasında. Test:
  `HakkindaPage.test.tsx` (ad, `mailto:`, KVKK cümlesi; kartta unvan ya da kurum sözcüğü yok).
- **İA-2 — LGPL yazılı teklifine e-posta yolu — KULLANICI KARARI (2)'nin uygulaması (KB-1 ve
  KT-1'in "e-posta yazılmaz" kuralı bu kararla değişti; iki kayıt da buna göre düzeltildi).**
  Teklif artık "Issues kaydı açın … ya da geliştiriciye e-postayla yazın" der;
  adres tek sabittir (`lisanslar.py::ILETISIM_EPOSTA`), `TELIF` ve `.deb` `copyright` aynı
  sabitten gelir, e-postaya da kişi verisi konmayacağı yazılır, kaynağın adresi "kayda ya da
  e-posta yanıtına" yazılır. Teklifte kişi adı, unvan ve kurum adı YİNE yoktur (kullanıcının
  kararı iletişim yolunu genişletir; teklif metnine ad eklenmesi istenmedi). `uret.sh` Docker'da
  ağla yeniden koşuldu (66 bileşen, 100 lisans dosyası): öncekiyle fark YALNIZ `BENIOKU.txt`'nin
  teklif bölümüdür. Kapı testleri (`test_lisans_kapisi.py`): dizinde tek e-posta adresi ve o da
  teklifin içinde; adres Hakkında ekranının `mailto:`'su ve `LICENSE`'ın telif bildirimiyle
  aynı. Belgeler: `docs/kurulum.md` §3.1, `docs/saha-kabulu.md` 2.2, `docs/site-icerigi.md` §6,
  `packaging/README.md`, `docs/teknik-borc.md` TB28. *Açık:* CLAUDE.md'nin iki yerindeki (§2-10
  "LGPL kaynağı için yazılı teklif" ve §7 F12 paragrafı) "iletişim yolu GitHub deposunun Issues
  sayfası — e-posta … YAZILMAZ" cümlesi "GitHub Issues ya da geliştiricinin e-postası; unvan ve
  kurum adı yazılmaz" olur; ajan brifingini ana oturum kullanıcı onayıyla düzeltir (bu iş kolları
  CLAUDE.md'ye yazmadı).
- **İA-3 — E13 okuma ödülü iç çıktısını (E20) anlatır.** Programda ödünç kaydından adlı
  sıralamanın çıktığı tek yer aydınlatma metninde yoktu; Aydınlatma Tebliği md. 5/1-b (amaç ayrıca
  aydınlatılır), 5/1-g (belirli amaç) ve 5/1-h (hukuki sebep açıkça) gereği üç yere yazıldı:
  **amaç** — okul isterse Uygulama Kılavuzu'nun 7. bölümündeki okuma ödülü önerisi için
  adayların belirlenmesi; ölçüt seçilen dönemde ödünç alınıp iade edilmiş farklı eser; sayı,
  okul no ve kitap adı basılmaz; öneri bağlayıcı değildir, ödüle okul karar verir ·
  **hukuki sebep** — aynı KVKK md. 5/2-ç; yükümlülük Yön. md. 8/1-c ("Okuma kültürünü
  oluşturmaya yönelik etkinlikler düzenler.") · **kimler görür** — yalnız yönetici kipinde
  basılır, "İç kullanım" ibarelidir, okul içinde ödül kararı için kullanılır; asılmaz,
  çoğaltılmaz; Ağ Kataloğuna, panoya, yıl sonu raporuna ve velilerle paylaşılan çıktılara
  girmez. Kılavuz 7'nin cümlesi E13'te alıntılanmaz ("okuyan" kalıbı programın kendi metninde
  yoktur — sözlük §1). okulapp.org gizlilik sayfasının `#okuma-odulu` paragrafı bu olguları
  aynı dille yazar (site iş kolu onu E13'e uydurdu: hukuki sebep, "farklı eserlerin", basılan
  ve basılmayan alanlar, "asılmaz, çoğaltılmaz"); ilk kayıtta `docs/site-icerigi.md` §3'e
  eklenen kısa paragraf bunların bir kısmını taşımıyordu ve "farklı kitapların" diyordu —
  doğrulama turunda (aşağıda LD-5) site paragrafına eşitlendi. Kılavuzun Okuma ödülü bölümü
  aydınlatma metnine gönderir. Sayfa bütçesi (en uzun okul adı, başvuru
  adresi ve müdür adıyla en çok iki sayfa) şöyle korundu: bölümler sayfa sınırında
  bölünebilir (başlık içeriğinden, madde ve tablo satırı kendi içinde ayrılmaz — bölünmez
  bölümler sayfa sonunda 130 pt'ye varan boşluk bırakıyordu); §8 okul adını yinelemez
  ("okul müdürlüğüne"; veri sorumlusu §1'de); gövde 8,5 pt, maddeler 8,4 pt, satır aralığı
  1,28/1,27. Ölçülen bir kusur da giderildi: başvuru tablosunda boşluksuz uzun değer (en uzun
  "E-posta ya da telefon") kırılmıyor, sütunu genişletip etiketi üç satıra eziyor ve sayfadan
  taşıyordu — hücre artık `overflow-wrap: anywhere` ile kırılır, etiket sütunu %27. En uzun
  veride ikinci sayfada 13 pt, olağan veride 173 pt boş kalır (önce 11 pt / 101 pt). Testler
  (`test_dolasim_belgeleri.py`): yeni satırlar PDF metninde, "okuyan" yok; atıf
  `docs/mevzuat`'tan (Yön. Md. 8/1-c bendi, Kılavuz 7'nin öneri cümlesi); en uzun veride iki sayfa,
  etiket tek satırda ve okuma ödülü satırı belgede. **KULLANICI KARARI (29.09.2026): ONAYLANDI**
  — hukuki sebep KVKK md. 5/2-ç + Okul Kütüphaneleri Yönetmeliği md. 8/1-c (görev bağlayıcı),
  yöntem Uygulama Kılavuzu 7'nin bağlayıcı olmayan önerisi (ödül yöntemi okulun tercihi); metin
  olduğu gibi kalır. Seçilmeyen seçenek KVKK md. 5/2-f (meşru menfaat) idi: kamu kurumunun
  yönetmelikle verilmiş görevinde metnin geri kalanıyla tutarsız olurdu.
- **L-1 — Logo: taslak A "Raf ve etiket" (KULLANICI KARARI 1; TB4 kapandı).** Cilt laciverti
  (#1c3259), köşeleri yuvarlatılmış karo; safran (#eea23f) raf üzerinde üç kitap sırtı (kâğıt
  #f1f3f8 ve gök mavisi #8fb4ee), en uzun sırtta barkodlu safran sırt etiketi, ona yaslanan
  dördüncü kitap; metin, gölge ve degrade yok. Üretim iki betiktir ve çıktılar depodadır
  (paket derlemesi ikon üretmez): `packaging/ikonlar/logo_uret.py` ana çizimi
  (`kutuphane-defteri-logo.png`, 1024) ve **16, 24, 32 px'in elle çizilmiş piksel kesimlerini**
  (ölçeklenmez; 16'da iki sırt + etiket bandı + merdiven biçiminde yaslanan kitap, 24'te üç
  sırt, 32'de etikette iki barkod çizgisi) yazar; `ikon_uret.py` 48, 64, 128, 256, 512'yi ve ön
  yüzün `app-logo.png`'sini (192) ana çizimden türetir, `.ico`'ya yedi boyutu KENDİ kareleriyle
  koyar (Pillow `append_images`; Pillow hiçbir boyutu kendisi küçültmez) ve dosyayı yeniden
  açıp her karenin PNG ile piksel piksel aynı olduğunu denetler. **Kenar boşluğu tek kuraldır:**
  karo tuval kenarına ⌈boyut/32⌉ px boşluk bırakır (24 ve 32'de 1, 48 ve 64'te 2, 256'da 8,
  1024'te 32; doluluk ~%94, 24 ve 48'de %91,7), 16 boşluksuzdur. Gerekçe: Windows eksik boyutu
  bir üstünden küçültür (Microsoft Learn, "Construct your Windows app's icon" → Icon scaling):
  görev çubuğu %125'te 30 px'i elle çizilmiş 32'den, %150'de 36 px'i ana çizimden (48) alır,
  Başlat sabitlemesi %100'de 32'yi, %125'te 48'i kullanır; Pardus'un hicolor temasında menü
  24/32'yi, uygulama ızgarası 48+'yı seçer. Değerlendirmede elle çizilmiş karolar tuvali kenara
  dek dolduruyor, ana çizim %8 boşlukla ~%86 kalıyordu: 32 → 48 geçişinde karo gözle görülür
  biçimde küçülürdü. 16'da 1 px boşluk çizim alanının %23'ünü götürür ve onaylı 16 kesimi rafı
  karonun iki kenarına dek yayar; komşusu 20 px (%125 başlık çubuğu) 24'ten küçültülür, fark
  ~1,7 px. Kesimlerin içeriği taslakla aynıdır: 16 birebir; 24 ve 32'de yalnız dıştaki 1 px
  halka (artık boşluk) ve karonun yuvarlak köşe pikselleri değişti, raf, sırtlar, etiket ve
  yaslanan kitap piksel piksel aynı. Ana çizimde (1024) aynı kural karonun payını taslaktaki
  24 px'ten 32 px'e, köşe yarıçapını 200'den 197 px'e getirdi; kitaplar aynı mutlak boyutta
  kaldı, karoya göre ~%1,7 büyük durur (doğrulama turunda kayda geçti — LD-4). **Simgenin göründüğü yüzeyler ve doğrulama:** exe'nin kaynağı (spec
  `ICON` → `.ico`), kurulum dosyası (Inno `SetupIconFile`), kısayollar (Inno `[Icons]`
  `IconFilename`, sürüm adlı `.ico` kopyası), Programlar ve Özellikler (`UninstallDisplayIcon`
  → exe'nin kaynağı), pencere (`desktop/window.py` WinForms `Icon`, `.ico` paket kökünde),
  Windows tepsisi (`desktop/tray.py`: Pillow `.ico`'nun en büyük karesini açar → 256), Linux
  tepsisi (Qt `QIcon.fromTheme("kutuphane-defteri")`, yoksa aynı 256), Linux penceresi (aynı
  simge `QApplication.setWindowIcon` ile — doğrulama turunda eklendi, LD-2), `.deb` ve taşınabilir
  arşiv (`build.sh`, `kur.sh`: hicolor 16…256; `.desktop` `Icon=kutuphane-defteri`), yönetim
  arayüzü (`frontend/public/app-logo.png`: favicon + kenar çubuğu ve üst çubuk; Kelebek Sınav'da
  da yalnız bu yerlerde, Hakkında'da logo YOK — eklenmedi). Test:
  `packaging/tests/test_ikonlar.py` (`.ico`'nun yedi karesi ve PNG eşitliği, 16/24/32'nin
  üreticinin elle çizdiği kesimle eşitliği ve ana çizimin küçültmesinden farkı, 16'nın yalnız
  palet renklerinden oluşması, 48+ ve `app-logo.png`'nin ana çizimden güncelliği, kenar boşluğu
  kuralı, piksel sondası — baskın renk cilt laciverti, safran var, geçici logonun üç rengi hiçbir
  simgede yok —, yüzeylerin bu dosyaları kullandığı), `desktop/tests/test_tray.py` (tepsi
  256 px kareyi alır). Kimlik kalıntısı taramasındaki `logo_uret.py` muafiyeti kalktı
  (`TEKNIK_BORC_MUAFIYETLERI` boş). **Ağ Kataloğu'na simge KONMADI:** sayfalar simge isteğini
  `<link rel="icon" href="data:,">` ile bilinçli kapatır (§5.4; `test_koruma.py`); yeni uç
  açılmaz, veri URI'si her sayfanın gövdesine eklenirdi ve katalog programın değil okulun
  adını taşır. **Sınır:** pystray Windows'ta yalnız tek bir görüntü alır ve onu kendisi `.ico`'ya
  çevirip varsayılan boyutta yükler; tepsideki 16 px simge 256 px karenin küçültmesidir, elle
  çizilmiş 16 oraya ulaşmaz (başlık çubuğu, görev çubuğu, Başlat ve Gezgin `.ico`'nun kendi
  karelerini kullanır). Değiştirmek pystray'in iç yöntemini ezmeyi gerektirir; beta'da
  yapılmadı — açık kalem **TB42** (LD-3). okulapp.org'daki proje görseli depodaki ana çizimden
  `ikon_uret.py --site` ile türer (`docs/site-icerigi.md` §7; site adımı ayrı; LD-4).

**F12 ekleri — logo ve metin kararlarının doğrulama ve düzeltme turu (29.09.2026).** Bağımsız
doğrulama logo iş kolunu (L-1), site iş kolunu ve İA-1…İA-3'ü yeniden ölçtü: `.ico`'nun yedi
karesi, kesimlerin kaynağı, saydamlık, kenar boşluğu, üreticilerin bayt bayt tekrarlanabilirliği,
yüzeylerin yolları ve E13/site/E20 olgularının örtüşmesi doğru bulundu. Gerçek çıkan bulgular
kökünden düzeltildi; kullanıcı kararı gerektirenler açık bırakıldı. Göç YOK, yeni bağımlılık
YOK, görevli izin listesi DEĞİŞMEDİ.

- **LD-1 — Doğrulanan (bulgu değil).** `.ico` yapısı (7 kare, PNG sıkıştırmalı 32 bit — eski
  `.ico` ile aynı yapı), karelerin PNG'lerle eşitliği, alfa kutuları, 32 → 48 geçişinde karo
  sıçramasının olmaması, eski logonun renklerinin hiçbir simgede bulunmaması, spec/Inno/
  `window.py`/`tray.py`/`.desktop`/`build.sh`/`kur.sh`/`kaldir.sh` yolları.
- **LD-2 — Linux penceresine simge atanmıyordu (gerileme değil; önceki logoda da böyleydi).**
  pywebview'a `icon=` verilmiyor, `desktop/` hiçbir yerde `setWindowIcon` çağırmıyordu: Qt
  penceresinin simgesi boş kalır, X11'de `_NET_WM_ICON` yazılmaz ve simgeyi pencereden okuyan
  masaüstlerinde (XFCE görev listesi, Alt+Tab) genel simge görünürdü. Düzeltme:
  `tray.py::prepare_qt_application` uygulama örneği kurulduktan sonra
  `app.setWindowIcon(_qt_icon(…))` atar (tema simgesi hicolor 16…256'yı, yani elle çizilmiş
  16/24/32'yi de verir; tema yoksa `.ico`'nun 256'lık karesi); atanamazsa program sürer ve
  günlüğe yazar. Tepsi kurulamasa da atanır (`QtTray.start` Qt'yi yükleyince önce bunu
  yapar). pywebview'ın `icon=` yolu seçilmedi: `.ico` için Qt'nin ico eklentisini ister.
  Test: `test_tray.py` (tepsili ve tepsisiz masaüstünde uygulama simgesi, tema simgesinin
  önceliği, atanamazsa sürme), `test_ikonlar.py` (yüzeyin kaynakta bulunması). Protokol 24.3
  görev listesi ve Alt+Tab gözlemini ister.
- **LD-3 — Windows tepsisi elle çizilmiş 16'yı kullanmıyor: açık kalem TB42.** Sınır L-1'de ve
  kapanan TB4'ün içinde duruyordu; kütüğün "Açık" bölümünde izlenmesi için TB42 olarak ayrıldı,
  protokol 3.1'e gözlem ve §26.6'ya satır eklendi. Düzeltme yolu (a) — pystray'in Win32
  `_assert_icon_handle`'ını ezip depodaki `.ico`'yu `SM_CXSMICON` boyutunda yüklemek — gerçek
  Windows'ta sınanmadan pakete girmez; **karar ana oturumda/kullanıcıda** (kararlı sürümden önce).
- **LD-4 — Site görseli taslaktan türetilmişti.** okulapp.org'un `public/kutuphane-defteri.png`'si
  taslak A'nın `logo-1024.png`'sinden üretilmişti; depodaki ana çizim taslaktan kenar boşluğu
  kuralıyla ayrıldığı için (pay 24 → 32, yarıçap 200 → 197) sitede kitaplar karoya göre ~%1,7
  küçük kalıyordu (226 px karoda 2.344 pikselde 32'den büyük fark). Düzeltme: `ikon_uret.py`'ye
  `--site DOSYA` seçeneği eklendi (varsayılan koşu siteye yazmaz); ölçü Kelebek Sınav'ın
  görseliyle aynıdır (256 px, 15 px saydam pay, görünür kutu 15..241) ve kaynak depodaki ana
  çizimdir. Site görseli bu komutla yeniden üretildi (doğrulayıcının depodan türettiği adayla
  piksel piksel aynı). `docs/site-icerigi.md` §7 reçeteyi ve komutu yazar; hazır `-256.png`
  kesiminin bu ölçüde olmadığını söyler. Test: `test_ikonlar.py` (256 px, kutu 15..241, ana
  çizimden türeme, baskın renk).
- **LD-5 — `docs/site-icerigi.md` §3'ün "Okuma ödülü" paragrafı siteyle ve E13 ile aynı
  değildi.** Site iş kolu gizlilik sayfasını E13'e uydurmuştu (hukuki sebep 5/2-ç + Yönetmelik
  8/1-c, "farklı eserlerin", basılan ve basılmayan alanlar, "asılmaz, çoğaltılmaz"); kaynak
  belge eski kısa metinde kalmıştı ("farklı kitapların", hukuki sebep yok) — site bir gün
  kaynaktan yeniden yazılsa onaylı hukuki sebep kaybolurdu. §3 site paragrafına eşitlendi
  (yalnız son cümle ek: aydınlatma metnine gönderme; sayfada o konu kendi bölümündedir), İA-3'ün
  kaydı düzeltildi.
- **LD-6 — İA-1'in README kaydı.** Okul Zili README'sinde aynı telif satırı yoktur; ad ve e-posta
  "Geliştirici:" satırındadır. Kayıt düzeltildi.
- **LD-7 — Yerel `frontend/dist` eski logoyu taşıyordu.** Derleme betikleri yalnız
  `frontend/dist/index.html`'in varlığına bakıyordu; `npm run build` koşulmadan yapılan yerel
  paket yeni `.ico` ile eski arayüz logosunu birlikte taşıyabilirdi (CI her seferinde derler,
  etkilenmez). Düzeltme: `build.sh` ve `build.ps1` `frontend/public`'teki her dosyayı
  `frontend/dist`'teki karşılığıyla bayt bayt karşılaştırır (Vite `public/`i aynen kopyalar;
  `.gitattributes` metin dosyalarını her platformda LF tutar); farklı ya da eksikse derleme
  durur. İki parça da ayrı ayrı sınandı (eski, eksik, alt dizinde boşluklu ad; güncel dist
  geçer). Yerel `frontend/dist` yeniden derlendi. Test: `test_ikonlar.py` (iki betikte
  karşılaştırmanın varlığı ve yeri). Yerel `dist/paket-linux` eski derlemedir; bir sonraki
  paket derlemesi onu yeniden kurar.
- **LD-8 — E13 sayfa bütçesi testi il ve ilçeyi kısa tutuyordu.** Test "Örnek İlçe"/"Örnek İl"
  ile koşuyordu (CLAUDE.md §3: kısa fixture yanlış yeşil verir). İl ve ilçe hem antette hem
  veri sorumlusu satırında basılır. Test artık gerçek en uzun adlarla (ilçe
  "Mustafakemalpaşa", il "Afyonkarahisar") ve alana kurum adı yazılmış hâliyle ("… İlçe Millî
  Eğitim Müdürlüğü" / "… Valiliği"), saklama süreleri üst sınırda (10 yıl) koşar; ikisinde de
  en çok iki sayfa. **Bilinen sınır:** alanların üst sınırında (64 + 64 karakter, gerçek bir
  yer adı değil) imza bloğu üçüncü sayfaya geçer; sınırı daraltmak göç ister, F12'de göç
  yoktur — değiştirilmedi.
- **Açık (kullanıcı kararı):** (1) 48 px'te barkodlu etiket içi kahverengi-gri harmanlanır
  (elle çizilmiş 32'de parlak safran + iki çizgi; Windows 36/40/48 px bu kareden alır) —
  seçenekler: 48'i de elle çizmek (`logo_uret.py::KUCUK` + `ikon_uret.py::HAND_DRAWN_SIZES`),
  ana çizimde barkodu daha az ve kalın çizmek, olduğu gibi kabul; (2) TB42'nin (a)/(b)'si;
  (3) E13 ve sitede "velilerle paylaşılan" ifadesi CLAUDE.md §2-5 ve sözlükteki "paylaşılabilecek"
  ifadesinden dardır (olgu çelişmez; onaylı metne dokunulmadı); (4) CLAUDE.md §2-10 ve §7 F12'deki
  "e-posta … YAZILMAZ" cümleleri ile §7'ye logo/İA-3 cümlesi (ajan brifingini ana oturum
  kullanıcı onayıyla düzeltir).

**F12 ekleri — R2'ye sonradan yükleme (30.09.2026).** `v2026.10.0-beta.1` Release'i
yayımlandı; depoda Cloudflare secret'ları tanımlı olmadığı için R2 adımı tasarlandığı gibi
uyarıyla atlandı. Kullanıcı isteğiyle (30.09.2026) DD'nin emsali uyarlandı. Göç YOK, yeni
bağımlılık YOK, program kodu değişmedi.

- **Tek yükleme yeri:** `packaging/r2-yukle.sh` (kova `okulapp-indirme`, önek
  `kutuphane-defteri`, kovadaki adlar ve içerik türleri yalnız burada). `paketleme.yml`
  yayın işindeki satır içi döngü kaldırıldı; adım betiği çağırır.
- **`.github/workflows/r2-yukle.yml`** (yalnız `workflow_dispatch`, girdi `etiket`, izin
  `contents: read`): var olan Release'in dosyalarını `gh release download` ile indirir ve
  aynı betikle yükler; paketler yeniden üretilmez. Bu işte kimlik **zorunludur**
  (`R2_KIMLIK_ZORUNLU=1`): secret yoksa iş kırmızı biter. Yayın işinde eski davranış
  sürer (uyarıyla atlanır).
- **DD'den sapma:** betik yüklemeden önce `SHA256SUMS.txt`'yi `sha256sum --check` ile
  doğrular; özet tutmazsa, özette olmayan ya da türü bilinmeyen dosya varsa HİÇBİR dosya
  yüklenmez (DD türü bilinmeyeni uyarıyla atlar); özet en son yüklenir; sürüm argümanı
  CalVer biçiminde denetlenir (başında `v` kalırsa özet `SHA256SUMS-v….txt` adını alırdı).
  wrangler tek parçada en çok 300 MiB yükler (Cloudflare: "up to 315 MB"); sınırı aşan
  paket varken de hiçbir dosya yüklenmez. Bugünkü en büyük paket Linux arşividir (~236
  MiB, sınırın %79'u): Qt büyürse yükleme çok parçalı S3 yoluna taşınmalıdır (bugün yok).
- **İzin metni düzeltildi:** token R2 **Admin Read & Write** ister; *Object Read & Write*
  wrangler'ın REST çağrısında 403 (kod 10000) alır — DD hattında 28.09.2026'da yaşandı.
  `paketleme.yml` yorumu ve `packaging/README.md` (yeni "R2 secret'ları" — `gh secret set`
  değer yazılmadan — ve "R2 adımı atlandıysa ya da kırıldıysa" bölümleri) düzeltildi.
  `docs/kesif/` o günün kanıtıdır, değiştirilmedi.
- **Test:** `packaging/tests/test_surum_yolu.py` iki iş akışını betiğin gerçek kopyası ve
  sahte `gh`/`npx` ile koşturur: aynı Release için iki yolun aynı kova yollarını ve
  içerik türlerini üretmesi, beta `.deb`'inin `.`li adı, `SHA256SUMS-<sürüm>.txt`, özetin
  en son yüklenmesi, secret yokken yayın işinde uyarı / `r2-yukle.yml`'de hata, beş
  denetim hatasında ve 300 MiB'ı aşan pakette hiçbir dosyanın yüklenmemesi (sınırın
  kendisi geçer), etiket ve sürüm biçimi, iş akışının
  yalnız elle ve salt okur izinle koşması, izin metni.
- **Denetim sırası (düzeltme turu, 30.09.2026):** betik kimliği İLK denetler. Kimlik
  yokken yayın işi, satır içi eski adım gibi hiçbir girdiye bakmadan uyarıyla sürer; sürüm
  biçimi ve dizin yalnız yükleme yolunda denetlenir (önceki sırada secret'sız yayın işi
  tanınmayan bir ekte — `paketleme.yml`'nin ön sürüm saydığı `-dev` gibi — atlamak yerine
  kırılıyordu). Testle sabit.
- **Secret'lar:** `CLOUDFLARE_API_TOKEN` ve `CLOUDFLARE_ACCOUNT_ID` depoya 30.09.2026
  18:25Z'de eklendi (Release 18:02Z'de, secret'sız çıkmıştı; `gh secret list` yalnız
  adları ve tarihleri gösterir, token'ın izni oradan doğrulanamaz). İlk koşu 403 (kod
  10000) verirse token Object düzeyindedir; `packaging/README.md` "R2 secret'ları"
  bölümündeki yolla Admin Read & Write token'la değiştirilir.
- **Açık (yayın işi, kullanıcı onaylı — ana oturum):** dal `main`'e birleştikten sonra
  `r2-yukle.yml`'nin `v2026.10.0-beta.1` için koşturulması (elle tetiklenen iş akışı
  Actions'ta yalnız varsayılan dalda görünür) ve beş indirme adresinin 200 + boyut
  denetimi. okulapp.org'daki `kd-release.json` o denetim geçene dek `"available": false`
  kalır (aşağıda "site ekran görüntüleri").

**F12 ekleri — site ekran görüntüleri ve ilk ekleme (30.09.2026).** Kullanıcı isteğiyle
("siteye de gerekli eklemeleri yap. ekran görüntüleri de ekle"). Göç YOK, yeni bağımlılık
YOK, program kodu değişmedi.

- **Üretim:** `bash scripts/ekran_goruntuleri/ekran_goruntuleri.sh` — yalnız Docker'da,
  uydurma veriyle (`scripts/deneme_verisi.py` + programın gerçek içe aktarıcıları,
  sabit tohum); program gerçek masaüstü yolundan kalkar (oturum belirteci, 127.0.0.1),
  görüntüleri geçici bir Playwright kabı alır (depo bağımlılığı DEĞİL; `BENIOKU.md`).
  1280×800 WebP; Genel Bakış'ta alt kenar kart arasındaki boşluğa alınır (16:10 korunur).
- **Sitede altı kare** (`okulapp.org/public/kutuphane-defteri/`): Genel Bakış · Dolaşım
  Masası · Katalog · Etiketler · Ağ Kataloğu (tahta kipinde ana sayfa) · Raporlar; metinleri
  `docs/site-icerigi.md` §8. Görünen adlar uydurmadır (bir üye adı, "Örnek Anadolu
  Lisesi"); sayfa bunu bir notla söyler (KS emsali). §8'in "kişi adı, okul adı … taşıyan
  kare yayımlanmaz" cümlesi CLAUDE.md §2-12 ("Ekran görüntüleri yalnız uydurma veriyle
  alınır") ile hizalanarak **gerçek** ad diye netleştirildi.
- **Siteye konmayan iki kare:** Eser Ayrıntısı (on haneli kayıt no ön yüzde binlik ayraçlı,
  üç noktalı basılıyor; evrak ayraçsız basar; ayrı iş) ve Ağ Kataloğu arama sayfası (vitrin aynı
  yüzeyi daha çok özellikle gösterir).
- **Alan:** sitenin CLAUDE.md alan tablosunda KD satırına `public/kutuphane-defteri/**`
  eklendi (ilk eklemenin tek seferlik dokunuşu, §17).
- **Sürüm kartı:** `kd-release.json` gerçek Release'ten dolduruldu (sürüm, tarih, beş boyut;
  SHA-256 satırları Release `digest` değerleriyle aynı). `"available"` R2 yüklemesi ve beş
  adresin denetimi geçene dek **false** kalır (sayfa "hazırlanıyor" der, İndir düğmesi
  basılmaz; önce birleşse bile canlıda kırık bağlantı çıkmaz); rozet o güne dek
  "Hazırlanıyor". Sıra: bu deponun R2 dalı `main`'e → `r2-yukle.yml` → beş adreste 200 ve
  boyut → `available: true` + rozet "Beta 2026.10.0" → site dalı güncel `origin/main`
  üzerine birleşir.

### 14.2 Saha hazırlık hattı (kod dışı — F0 ile başlar)

| # | İş | Kim |
|---|---|---|
| S1 | **Ağ keşfi:** kütüphane bilgisayarının VLAN'ı, tahtada `ip route`, tahta proxy ayarı, ağ profili, **Liderahenk ile dosya ya da politika gönderme yetkisi** | BTR + kullanıcı |
| S2 | Gerekirse **PYS talebi**: OYS dilekçe şablonundan elle, F0'da; port gerekçesiyle | BTR → müdür → PYS |
| S3 | **DHCP rezervasyonu** (MAC değişiminde yenilenir) | BTR |
| S4 | **Okuyucu** (USB 2D önerilir) + **etiket tabakası** (QR kararından sonra; 38,1 × 21,2 varsayılan) + sırt etiketi tabakası (sırt ölçümüyle) | Kullanıcı |
| S5 | İlçe MEM / DHGM'ye sorular: Bakanlık otomasyon sisteminin adresi, geçiş takvimi, aktarım biçimi; **Bakanlıkça belirlenen sınıflama sistemi**; Z-Kütüphane ile ilişkisi. Önce **DYS'deki resmî yazılar** taranır. e-Okul "Okuduğu Kitaplar" durumu | Kullanıcı |
| S6 | **BTR bilgi notu** (U10): BTR ve müdür imzası, okulda saklanır | Kullanıcı + BTR |
| S7 | Aydınlatma metninin **e-Okul aktarımından önce** duyurulması · görevli öğrencilerin müdürlükçe **yazılı görevlendirilmesi ve gizlilik bilgilendirmesi** · komisyon ve yönetim bilgilendirmesi | Kullanıcı |
| S8 | Kitap sayısı, mevcut listeler (Excel var mı, sütunlar) · kitaplarda **eski kayıt/demirbaş no** var mı · TKYS nüsha bazında mı — **CEVAPLANDI (23.09.2026):** TKYS'de nüsha bazında kayıt fiilen tutulmuyor (alan isteğe bağlı kalır, §6.2) · okulda **hazır Excel listesi yok** (yöntem B asıl yol olur, §8.1) · ölçek **1.000-10.000 kitap**, fazlası nadir (F3 ölçüm kapısı 10.000 satır) | Kullanıcı |
| S9 | **Geriye dönük dönüşüm planı:** kim, hangi takvim (yarıyıl ya da yaz), raf sırası, etiket stoğu, doğrulama okutması | Kullanıcı + komisyon |
| S10 | **Kütüphane masası Windows hesabı** (yönetici yetkisi olmayan) + BitLocker | BTR |
| S11 | Yönetici parolasının **en az iki görevlendirilmiş kişide** olması · kurtarma anahtarının müdürlükte zarfta saklanması | Kullanıcı + müdür |
| S12 | Kütüphane bilgisayarının demirbaş kaydı | Kullanıcı |
| S13 | UPS önerisi (elektrik kesintisi) | Okul yönetimi |
| S14 *(23.09.2026)* | **Bakanlık kataloğu ucunun kullanım izni ve atıf kuralı** için Kültür ve Turizm Bakanlığı Kütüphaneler ve Yayımlar Genel Müdürlüğü'ne yazılı soru: (a) 210 portundaki SRU ucu okul kütüphanelerince kullanılabilir mi, (b) belgeli ve kalıcı bir uç ile atıf/lisans koşulu var mı. Uç bugün belgesizdir (§8.5, TB20); yanıt gelene kadar yalnız tek tek sorgu yapılır, toplu indirme ve yeniden dağıtım yapılmaz | Kullanıcı |
| S15 *(23.09.2026)* | **İki adresin okul ağından erişilebilirliğini BTR ile sınama** (§8.5 künye getirme buna bağlıdır): `Test-NetConnection koha.ekutuphane.gov.tr -Port 210` ve `Test-NetConnection openlibrary.org -Port 443`. Geçmezse erişim talebi Yardım Masası'ndan açılır (BSG Yönergesi 11/12); hiç açılmazsa yalnız çevrimdışı dosya yolu kalır. Komutlar BTR bilgi notunda ve kurulum kılavuzunda verilir | Kullanıcı + BTR |

---

## 15. Açık kararlar (varsayılanla ilerlenir)

| # | Konu | Varsayılan |
|---|---|---|
| A1 | Ağda iade tarihi | Gösterilmez (katalog `Loan`'a dokunmaz) |
| A2 | Diğer personele ödünç | Kapalı. Açmak için müdürlük kararının tarih ve sayısı gerekir |
| A3 | Aktif üyenin iade edilmiş ödünçleri | Ders yılı sonu + 1 yıl sonra kişi bağı koparılır |
| A4 | Kartta fotoğraf | Yok |
| A5 | Katalog portu | 8765 (gerekçesi BTR notunda) |
| A6 | Pardus | KS gibi `.deb` (bullseye tabanı, KS TB13 riski) |
| A7 | Kütüphane nöbeti | Alınmaz |
| A8 | Taşınır Sayım ve Döküm Cetveli (32/9) · bağış kabul tutanağı | **KARAR (25.09.2026, öneri kabul — §14.1 F8 ekleri 13):** cetvel üretilmez (TKYS'nindir); F9'da E10'un ekinde TMY 34/1 büyüklükleri verilir. "Bağış kabul tutanağı" TMY'de yoktur; kararın ardından "Bağış değerlendirme sonucu" hazırlık çıktısı basılır (F8'de uygulandı) |
| A9 | Depo | GitHub `aalidemirci/kutuphane-defteri` (herkese açık, kardeşler gibi). Yerel klasör `apps/kutuphane`. Açmadan önce keşif ve denetim belgeleri yayın denetiminden geçer |
| A10 | Kip süreleri | Boşta 3 dk, mutlak 30 dk |
| A11 | Gecikme listesi | Yalnız yönetici kipinde, dipnotlu |
| A12 | Çok okunanlar eşiği | En az 5 farklı üye (3-10 arası ayarlanır) |
| A13 | OYS'den veri aktarımı | Yok; Excel'le sıfırdan (U6/U7) |
| A14 | Ağdan sayım okutması | v1'de yok |
| A15 | Katalog veri kaynağı | Canlı DB + görünüm + authorizer. Ayrı anlık dosya reddedildi: eşitleme kodu ve Windows dosya değişimi sorunu, görünüm + authorizer + test üçlüsü yeterli |
| A16 | Ayırtma, kendi ödüncünü görme | Kapsam dışı (kimlik doğrulama ve TLS gerektirir; R9 §7) |
| A17 | Kilitliyken iade · ikinci parola yuvası | v1'de yok (bütünlük ve kriptografi bedeli) |
| A18 | `synchronous=FULL` maliyeti | F0'da ölçülür, teknik borca yazılır |
| A19 | Sınıflama | DOS fiilî standart, kod serbest alan (S5 cevabına kadar) |
| A20 | Barkod etiketinde QR | Kapalı |
| A21 | "Bakanlık sistemi kullanımda" ayarı | Kapalı; S5 cevabına göre açılır |
| A22 | Yerel kişisel ödünç kaydının kapatıldığı kip (§3 çıkış planı) | S5 cevabına kadar tasarlanmaz |
| A23 | Ara tatil ve yarıyılda iade tarihi kaydırması (§9-5) | Açık (okulun tercihi, mevzuat dayanağı yok), ayarla kapatılabilir |

---

## 16. Riskler

| # | Risk | Etki | Azaltma |
|---|---|---|---|
| 1 | Tahta VLAN erişimi okulun kontrolünde değil | Tahtalar aylarca bekleyebilir | S1/S2 erken yapılır · okul bilgisayarlarından erişim bağımsız · saha kapısı F12'ye ertelenir |
| 2 | Bakanlık sistemi zorunlu hâle gelir | Yerel ödünç çift iş olur | Çıkış planı (§3) · dışa aktarım · katalog/etiket/sayım/komisyon çıktılarının bağımsız değeri |
| 3 | **U10:** ilçe ya da Bakanlık, port açmayı BSG Yönergesi 11/22 kapsamında izne bağlı sayar | Ağ kataloğu kapatılır | Program ağ kataloğu olmadan tam çalışır · BTR notu ilçe yazısına ek olarak hazır |
| 4 | Tepsi + pywebview uyumu (özellikle Qt) | Açılış ya da kapanış sorunu | F0 spike'ı · Linux'ta küçültme yedeği |
| 5 | hiddenimports körlüğü (segno, pystray) | Paket sahada çöker | Dört halka + masaüstü zinciri + `--bagimlilik-duman` |
| 6 | Güvenlik duvarında kalıntı kural ya da üçüncü parti güvenlik duvarı | Katalog erişilmez | Beş madde denetimi · kurulumda temizlik · belge |
| 7 | Kip atlatma (yeni uç izin listesine yanlışlıkla girer) | Görevli kişisel veri görür | Fail-closed + URL ve parametre testleri |
| 8 | Masadaki öğrencinin Windows oturumu üzerinden dosyaya erişmesi | Okuma verisi sızar | U9 şifreleme + masa hesabı + BitLocker · kalan sızıntı belgelenir |
| 9 | Parola unutulması ya da görevden ayrılan kişi | Veri kaybı ya da yetkisiz erişim | Saklanan kurtarma anahtarı · iki parola sahibi · görev devri akışı (F11 uygulandı: §14.1 F11 ekleri B-4) · masa hesabının parolası değişir (D-5). Kalan risk: DEK değişmediği için eski parola eski bir başlıkla devirden SONRAKİ yedekleri de açar — koruma, görevi devredenin bilgisayara ve yedeklere erişiminin kesilmesidir (TB17, TB23; kalan risk KULLANICI KARARI 27.09.2026 ile kabul — §14.1 F11 ekleri KT-2) |
| 10 | Geriye dönük giriş iş yükü, yanlış kitaba yapışan etiket | Aylar süren iş, bozuk kayıt | Yöntem A/B · basım sırası · doğrulama okutması · S9 |
| 11 | Türkçe arama kalitesi | Katalog kullanılmaz | T7 + F2 test seti |
| 12 | **Elektrik kesintisi** | Son işlemler kaybolur | `synchronous=FULL` · temiz kapanış işareti · UPS önerisi |
| 13 | **Tek disk, bilgisayar değişimi, yeniden kurulum** | Veri kaybı | Dış yedek hatırlatması · taşıma kontrol listesi · temiz makinede geri yükleme provası (F11 uygulandı: §14.1 F11 ekleri B-1, B-2) |
| 14 | **Her güncelleme yönetici (BTR) ister** (U4) | Güncelleme gecikir | Kurulum belgesi · güncelleme kipinde kural korunur |
| 15 | İmzasız exe + dinleyen port | SmartScreen ve antivirüs uyarısı | SHA256 belgesi · imzalama v2 işi |

---

## 17. okulapp.org yayını (ortak alan — bağlayıcı kurallar)

*F12 eki (27.09.2026, KULLANICI KARARI 1):* site işi F12 dalının işi DEĞİLDİR; okulapp.org
deposunda ayrı dal + PR ile yapılır, kullanıcı birleştirir. Sayfaların metin içeriği (tanıtım,
özellik listesi, gizlilik özeti, indirme ve doğrulama tablosu, beta metni, `kd-release.json`
alanları) bu depoda `docs/site-icerigi.md`'dedir; o adımda aşağıdaki kurallar aynen geçerlidir.

**İlk ekleme** tek seferlik bir commit'le yapılır (KS öncülü `44de4d2`). Eklenenler:

- `src/content/projects/kutuphane-defteri.md`
- `src/data/kd-release.json`
- `src/layouts/KDLayout.astro`
- `src/pages/kutuphane-defteri/{index,kilavuz,gizlilik}.astro`
- `public/kutuphane-defteri.png`
- `public/kutuphane-defteri/**` — ekran görüntüleri (30.09.2026; üretimi
  `scripts/ekran_goruntuleri/`, metinleri `docs/site-icerigi.md` §8)
- `BaseLayout.astro` palet tipine `'kd'`
- `global.css` içinde üç palet bloğu
- sitenin CLAUDE.md alan sahipliği tablosuna satır, kardeş depo listesi ve commit öneki
  "Kütüphane Defteri: …"

**Paketler** sitede değil R2'dedir: `indir.okulapp.org/kutuphane-defteri/` (elle indirme
alanı; `paketleme.yml`'in yayın adımı `packaging/r2-yukle.sh` ile yükler; secret'lar
tanımlı değilken çıkan sürüm sonradan `r2-yukle.yml` ile, paketler yeniden üretilmeden
yüklenir — EK-6, F12 ekleri 30.09.2026). *27.09.2026 kullanıcı kararı (T11 v4):* program güncellemeyi
GitHub Release'ten denetler, R2'de bir manifest OKUMAZ; önceki "uygulamanın okuduğu
manifest" satırı kaldırıldı. GitHub'a ulaşılamazsa program bu alanı yalnız iletide anar.

**Sonraki sürümlerde:**
- yalnız kendi alana yazılır;
- işe `git fetch` ve güncel `origin/main` ile başlanır;
- canlıya yalnız `main` push'u gider (`wrangler versions upload`, `deploy` yok).

**Gizlilik sayfası** ağ kataloğunu dürüstçe anlatır (§5.1).

**Ekran görüntüleri** yalnız sentetik veriyle alınır. Unvan, kurum adı ve IP blokları
yazılmaz.

**Kullanıcıya öneri** (dosyasına dokunulmaz): genel `~/.claude/CLAUDE.md` içindeki
"siteye yazan projeler" listesine kelebek-sinav ve kutuphane-defteri eklenmeli.

---

## 18. Depoya girecek belgeler

| Dosya | İçerik |
|---|---|
| `CLAUDE.md` | Altın kurallar: iki yüzey değişmezleri (§4.1), katalog alanları şifrelenmez, kör indeks, kip fail-closed, profil yasağı kuralları (§3), Yön. Md. 18 süre sabit, sayım durdurma isteğe bağlı, TR arama, tarih ve büyük harf tuzakları, dört halka + masaüstü bağımlılık zinciri · "bulgu DEĞİL" tablosu |
| `AGENTS.md` | CLAUDE.md'ye işaret |
| `docs/tasarim/2026-09-21-genel-tasarim.md` | Bu belge |
| `docs/kesif/2026-09-21-kesif-raporlari.md` · `2026-09-21-tasarim-denetimi.md` | Kanıt ve denetim |
| `docs/mevzuat/` | Tam metinler (§3) + atıf haritası |
| `docs/sozluk.md` | Kullanıcı sözlüğü: eser/nüsha, kayıt no, yer numarası, bölüm, üye, ödünç/iade, **teslim**, ilişik, ayıklama, kayıttan düşme, **Ağ Kataloğu** ("OPAC" kullanıcı metninde geçmez), görevli/yönetici kipi, kütüphane yöneticisi, **ödünç ≠ okuduğu kitap** |
| `docs/ag-kurulumu.md` | BTR kılavuzu: güvenlik duvarı, DHCP, proxy istisnası, tahta keşfi, PYS metni, yer imi politikaları, Pardus ufw, yedek yollar (uygun görüşle) |
| `docs/disa-aktarim.md` | Sürümlü şema |
| `docs/kurulum.md` | Kurulum (masa hesabı, UAC'de BTR kimliği), yeni bilgisayara taşıma, güncelleme, kaldırma |
| `docs/saha-kabulu.md` *(F12)* | İşaretlenebilir saha kabul protokolü (Windows 11 uçtan uca + Pardus kısaltılmış zincir) ve "kaynak madde → protokol adımı" eşleme tablosu; uydurma deneme verisi `scripts/deneme_verisi.py` ile üretilir |
| `docs/site-icerigi.md` *(F12)* | okulapp.org program sayfasının metin içeriği (site adımı ayrı — §17) |
| `THIRD_PARTY_LICENSES/` *(F12)* | Pakete giren üçüncü taraf bileşenlerin lisans metinleri (`BENIOKU.txt`, `bilesenler.json`); `packaging/lisanslar/uret.sh` ile üretilir, elle düzenlenmez |
| `docs/teknik-borc.md` | Kalan riskler (şube ve zaman damgası sızıntısı, slowloris, `synchronous` maliyeti) |
| Uygulama içi kılavuz | Faz faz: geriye dönük giriş (F3/F4), masa ve görevli (F6), yıl akışları ve teslim (F7), ayıklama (F8), sayım günü (F9) |
| Masa kartı (E19) | Görevli öğrenci için tek sayfa |

---

## 19. Denetim kaydı (21.09.2026)

v1 taslağı beş mercekten bağımsız eleştirildi: güvenlik/ağ, KVKK/mevzuat,
uygulanabilirlik, saha/UX, eksiklik. Her bulgu ayrı bir doğrulayıcıyla kaynağa karşı
sınandı. Sonuç: **124 bulgu, hiçbiri çürütülmedi.** Ayrıntı:
`docs/kesif/2026-09-21-tasarim-denetimi.md`.

**v2'ye işlenen başlıca düzeltmeler:**

- **Mevzuat okuması.**
  - "Bakanlıkça belirlenen" ifadesinin iki ayrı konusu ayrıldı (9/2 ile 8/1-a ve 11/1).
  - Yön. Md. 18'deki süre sabit (15 gün) kabul edildi.
  - TMY 32/3 isteğe bağlı durdurma olarak yazıldı; iade hiçbir zaman kilitlenmiyor.
  - Ödünç TMY'de giriş-çıkış değil (13/1, 23/4).
  - Ayıklama gerekçeleri TMY yollarına bağlandı (27/28/24/31).
  - BSG Yönergesi 11/7'nin lafzı ("aktif ağ cihazı") düzeltildi; 5/11, 11/16, 11/22,
    11/8 ve 11/23 eklendi.
  - Kılavuz ve TMY atıf hataları düzeltildi.
- **Güvenlik.**
  - Windows oturumu üzerinden dosya erişimi tehdit modeline girdi (U9).
  - `guvenlik.json` silinerek kilidin aşılması kapatıldı.
  - Authorizer eylem koduyla ve 5. argümanla yeniden tanımlandı.
  - Kart no rastgele yapıldı.
  - Boşta dönüş sunucuda tembel ve etkinlik başlıklı oldu.
  - Tepsi ve kanal için `KipDurumu`/`katalog_kontrol` getirildi.
  - Geri yükleme için bakım kapısı eklendi.
  - Güvenlik duvarı `remoteip` kapsamı daraltıldı; kural denetimi yapılandırılmış
    veriyle yapılıyor.
  - Öz sınamanın loopback olduğu yazıldı.
- **KVKK.**
  - Şifreleme kapsamı genişletildi (U9, T14).
  - Saklama tablosu tamamlandı.
  - Aydınlatma metninin içeriği tanımlandı.
  - Çok okunanlar k farklı üye eşiğine bağlandı.
  - Pusula ve gecikme listesi kuralları yazıldı.
  - Profil yasağı teste bağlandı.
  - Kartta sınıf kaldırıldı.
- **Uygulanabilirlik.**
  - §12 haritası dosya dosya düzeltildi.
  - Parolasız dal sökümü F1 iş kalemi oldu.
  - Görünüm yaşam döngüsü ve test veritabanı ele alındı.
  - Qt tepsisi ana iş parçacığına alındı.
  - pystray için ayrı zincir kuruldu.
  - Code128 hesabı düzeltildi, üreteç bağımlılıksız.
  - Ortam değişkeni listesi temizlendi.
- **Saha.**
  - Dolaşım masası durum tablosu yazıldı.
  - Kartsız ödünç (U12) ve kartı yenile akışı eklendi.
  - Toplu teslim (U11) v1'e alındı.
  - Geriye dönük giriş yöntemleri, basım sırası ve doğrulama okutması tanımlandı.
  - Bağış ön kaydı, "öğrenciye kapalı gün" kavramı ve yıl sonu akışı eklendi.
  - Gün değişimi kapısı, `synchronous=FULL` ve dış yedek hatırlatması getirildi.
  - Görev devri akışı ve masa kartı eklendi.
  - Saha kapıları fazları kilitlemiyor.

**v2 kontrol turu** (aynı gün, 2 bağımsız ajan): işleniş ve tutarlılık kontrolünden
13, atıf doğrulamadan 8 bulgu çıktı. Hepsi bu sürüme işlendi:
- personelin unvanı ve branşı alınmıyor;
- yedeklerdeki kalıntı süresi doğru yazıldı;
- gün değişimi kapısı F5'e alındı;
- §12'ye `okul/models.py` ve `selectors.py` eklendi;
- verilmiş kartlar için kalıcı `IssuedCard` tablosu kuruldu;
- `app/quit/` izin listesine girdi;
- TMY 32/3 durdurması ile "hizmet arası" ayrıldı;
- teslimin sayımdaki yeri kıyas diliyle yazıldı;
- iade tarihi kaydırmasının iki ayrı dayanağı yazıldı (TBK 93'e kıyas / okul tercihi);
- Yön. Md. 13/1 ifadesi düzeltildi;
- E7 eşlemesi düzeltildi (TMY 10/1-e, Yön. 10/1-b devri);
- E10 atfı (TMY 10/1-g) ve E11 süreli yayın kuralı eklendi;
- BSG Yönergesi 4/1-s tanımı ve 11/9 notu yazıldı;
- Inno'da tek kapatma yolu seçildi;
- bind/connect terimleri tutarlı hâle getirildi.
