# Teknik borç kütüğü

Buraya giren her kalem **biliniyor ve kabul edilmiş** demektir; denetimlerde
yeniden raporlanmaz (gerekçenin kendisi çürütülmedikçe). Kaynak: genel
tasarım §4.3 (tehdit modeli), §15 (açık kararlar), §16 (riskler). Kalem
kapanınca silinmez, "Kapanan" bölümüne tarihle taşınır.

## Açık

- **TB1 — Şube, üye türü ve zaman damgası düz metinde (U9'un kalan riski;
  tasarım §4.3, §6.3):** adlar, okul no, kart no ve kişi metinleri Fernet'le
  şifreli, eşleştirme kör indeksle yapılır. Ama şube, üye türü, barkod, eser
  adları ve ödünç/iade tarihleri **düz** kalır: katalog araması, sıralama ve
  sayım bunlara DB'de erişmek zorundadır. Veri dizinini kopyalayan biri ad,
  okul no ve kart no olmadan kişiye doğrudan ulaşamaz; ama **küçük şubede**
  "9/C'den bir öğrenci şu tarihte şu kitabı aldı" bilgisi kişiyi tahmin
  ettirebilir. Öğretmenin branşı ve unvanı hiç alınmadığı için öğretmen branş
  üzerinden tanınmaz (V2-01). Azaltma: ayrı kütüphane masası Windows hesabı +
  BitLocker önerisi (`docs/kurulum.md`), aktif üyenin iade edilmiş ödünçlerinde
  kişi bağının ders yılı sonu + 1 yıl sonra koparılması (§6.4). **Aydınlatma
  metnine (E13) yazılır.**

- **TB2 — Ağ kataloğunda bağlantı tüketme (slowloris; tasarım §4.3 GA-12,
  §5.2):** waitress'in `connection_limit` değeri sunucu geneline uygulanır, IP
  başına sınır tanımaz; `channel_timeout` yalnız hiç veri gelmeyen bağlantıyı
  keser. Yavaş gönderen bir istemci havuzu doldurabilir. Karşılık (F5,
  **uygulandı 24.09.2026**): katalog için ayrı havuz (`threads=4`),
  `connection_limit=300`, `channel_timeout=30`, kabul anında IP başına
  eşzamanlı bağlantı sınırı 20 (`desktop/katalog_server.py::katalog_sunucu_sinifi`,
  waitress `TcpWSGIServer` alt sınıfı; tavanı aşan bağlantı yanıt yazılmadan
  RST ile kapanır, yalnız kişisiz sayaç tutulur), `REMOTE_ADDR` başına
  token-bucket (katalog uygulaması). Ölçüm (Docker, 24.09.2026): tek adresten
  60 boşta bağlantıda 40'ı sınırda kesildi, başka adresten istek hizmet aldı;
  50 farklı istemcide hepsi 200, yönetim API'si p95 ~2 ms
  (`desktop/tests/test_katalog_yuk.py`). İki kaplı prova gerçek katalog
  uygulaması ve 10.000 eserle koştu (`scripts/ag_katalogu_provasi.sh`, tasarım
  §14.1 F5 ekleri 18). 50 ayrı adresten düşünme süresiz yükte 4.462 isteğin
  hepsi 200 döndü; hız sınırına takılan ve reddedilen bağlantı olmadı, yönetim
  API'si p95 158 ms kaldı. **Kalan risk yalnız katalogun
  erişilemez olmasıdır**: çok sayıda adresten gelen dağıtık yük ya da aynı
  NAT adresini paylaşan 3'ten fazla tarayıcı sınıra takılabilir (okul
  VLAN'ları arasında NAT beklenmez); veri riski yoktur, yönetim sunucusu ayrı
  dinleyicidedir.

- **TB3 — `PRAGMA synchronous=FULL` maliyeti (T15, A18):** WAL + `NORMAL`
  elektrik kesintisinde son işlemleri geri alabilir; dolaşımda bu sessiz
  kayıptır (SU-18). Bu yüzden `FULL` seçildi; her commit fsync bekler.
  **F0 ölçümü (21.09.2026, Docker/WSL2 ext4, 500 tek-satırlı işlem, her biri
  ayrı `BEGIN IMMEDIATE…COMMIT`):** NORMAL 0,009 ms/işlem, FULL 1,215 ms/işlem.
  Okutma başına ~1 ms insan hızındaki dolaşımda hissedilmez; toplu içe aktarım
  tek transaction'da olduğu için tek fsync öder. **Açık:** HDD'li eski
  Windows masaüstünde (NTFS fsync 5-20 ms beklenir) F12 saha provasında
  yeniden ölçülecek; yavaşlık çıkarsa `synchronous` gevşetilmez, yazma
  işlemleri toplanır.

- **TB5 — Linux derleme tabanı Debian 11 destek dışı (kardeş projeden devralındı;
  A6):** `.deb` Pardus 21 uyumu için `python:3.12-bullseye` kabında derlenir;
  Debian 11 LTS 31.08.2026'da bitti. Güvenlik deposu tarihli arşive
  sabitlendi (`packaging/linux/apt_dene.sh`). Sıradaki kırılma: `bullseye` ANA
  deposunun da `archive.debian.org`'a taşınması; belirtisi derleme kabında
  404'tür, çözümü aynı sabitlemenin ana depo satırlarına uygulanmasıdır.
  Kalıcı çözüm Pardus 21 desteğinin ne zaman bırakılacağı kararıdır (taban
  bookworm'a çıkarsa glibc yükselir, Pardus 21'de paket açılmaz). **Karar
  kullanıcıdadır**, saha kurulumlarına bakılarak verilir.

- **TB6 — İmzasız exe + dinleyen port (tasarım §16-15):** kurulum dosyası
  imzasızdır; tarayıcıyla indirilince SmartScreen "tanınmayan uygulama"
  uyarısı çıkar. Ağ kataloğu açıkken dinleyen port bazı antivirüslerde ek
  uyarıya yol açabilir. Azaltma: SHA-256 doğrulaması (`docs/kurulum.md`),
  onedir paket (yanlış pozitifi azaltır). İmzalama v2 işidir.

- **TB7 — Her güncelleme yönetici (BTR) ister (U4, tasarım §16-14):** kurulum
  Program Files'a yapılır ve güvenlik duvarı kuralı kurucuda eklenir; bu
  yüzden her sürüm geçişinde UAC'ye yönetici kimliği girilir. Güncelleme BTR'nin
  takvimine bağlı kalabilir. Azaltma: güncelleme kipinde güvenlik duvarı
  kuralına dokunulmaz (değiştirilmiş port ve BTR'nin eklediği bloklar korunur);
  güncelleme denetimi yalnız düğmeyle yapılır, program kendisi indirmeye
  zorlamaz.

- **TB8 — Anonimleştirilen bağlar yedeklerde bir süre kalır (V2-02, §6.4):**
  günlük ve `pre-anonim` yedeklerde en çok 14 gün; `pre-migrate` yedeklerinde
  son 5 güncellemeye kadar (tetik anında eski `pre-migrate`ler silinir).
  Kullanıcının indirdiği şifreli yedekler ve USB kopyaları okulun elindedir;
  imha kuralı kılavuzda yazılır. Aydınlatma metni bu kapsamı aynen söyler.

- **TB9 — Kişisel Verilerin Silinmesi… Yönetmeliği depoda yok (§6.4):**
  anonimleştirme onayının azami bekleme süresi (6 ay) bu Yönetmeliğin
  periyodik imha hükmüne göre ayarlanacak. Metin resmî kaynaktan birebir
  alınana kadar bu Yönetmeliğe madde atfı yazılmaz
  (`docs/mevzuat/BENIOKU.md` §2).

- **TB17 — Kurtarma anahtarı yenileme ele geçmiş anahtarı geçersiz kılmaz (F1 eki 8,
  §6.3):** "Kurtarma anahtarını yenile" aynı DEK'i yeni anahtarla sarmalar; veri
  yeniden şifrelenmez (yeniden şifreleme bütün kayıtları yeniden yazmak, eski yedekleri
  okunamaz kılmak ve yedek anahtarını değiştirmek demekti). Bedeli: yenilemeden önce
  alınmış yedekler ve veri klasöründe saklanan `guvenlik-arsiv-<damga>.json` ESKİ
  anahtarla açılmaya devam eder. Yani yenileme "kaybolan/kaydedilemeyen kâğıdın yerine
  yenisini koymak" içindir, **ele geçmiş anahtara karşı koruma değildir**. Azaltma:
  arayüz, kılavuz ve `docs/kurulum.md` bunu açıkça söyler ve böyle bir durumda yönetici
  parolasının da değiştirilmesini, eski yedeklerin gözden geçirilmesini önerir. Gerçek
  çözüm (DEK döndürme + bütün kayıtların yeniden şifrelenmesi + yedeklerin yeniden
  mühürlenmesi) F11 bakım fazına bırakıldı.
  **F11 değerlendirmesi (27.09.2026) — v1 dışında kalır, kalem açık kalır.** DEK
  döndürme bir "yeniden şifrele" geçişinden fazlasıdır: (1) bütün şifreli alanlar
  (kişi adları, okul no, kart no, gerekçe ve not metinleri, komisyon/kurul/onaylayan
  adları, bağışçı) TEK işlemde yeniden yazılmalı; (2) kör indeks anahtarı DEK'ten
  türediği için okul no ve kart no indeksleri, `IssuedCard` ve `CardRevocation`
  satırları ve veri dizinindeki verilmiş kart defteri (`verilmis-kartlar.txt`, TB33)
  yeniden hesaplanmalı — defter geri yüklemeden bağımsız olsun diye yedeğe girmez,
  yani eski DEK'le yazılmış bir defter yeni DEK'le eşleşmez ve "kart no asla yeniden
  kullanılmaz" güvencesi sessizce düşerdi; (3) yedek açık anahtarı (`yedekleme.json`)
  değişir, bu bilgisayardaki eski yedekler ya yeniden mühürlenir ya silinir; (4) USB
  bellekteki yedekler programın erişiminde değildir — döndürme onları zaten geçersiz
  KILAMAZ. Yarıda kesilen bir döndürme (elektrik kesintisi) iki DEK'in karıştığı bir
  veritabanı bırakabileceği için bu, F1'in şifreleme geçişi kadar dikkatli bir geçiş
  ve kendi geri yükleme provasını ister; v1 bütçesini aşar. Karşılık olarak görev
  devri (§4.4, F11) parola ve kurtarma anahtarını birlikte yeniler ve Görev devri notu
  (E18) sınırı sayılarıyla yazar: devirden önce alınmış yedeklerin ve arşivlenmiş
  güvenlik dosyalarının sayısı, günlük yedeklerin 14 gün içinde kendiliğinden silindiği,
  USB yedeklerinin ve eski kâğıdın akıbeti. Kılavuzun "Görev Devri" bölümü ve
  `docs/kurulum.md` §1.6 aynı dili kullanır.
  **F11 düzeltme turu (27.09.2026, tasarım §14.1 D-5) — sınır ilk yazılandan geniştir:**
  eski anahtar (ya da eski parola) eski bir güvenlik başlığıyla (yenilemeden/devirden
  önceki yedeğin içindeki, `guvenlik-arsiv-*`, `pre-parola-*`) DEK'i verir; yedek anahtar
  çifti DEK'ten türediği için (`backup_crypto.private_key_from_data_key`) yenilemeden ya da
  devirden SONRA alınan yedekler de açılır, arşiv `guvenlik.json` yerine konursa güncel
  veritabanının kilidi de. Önceki metinlerdeki "eski ikili bu bilgisayarda kilidi artık
  açmaz" iddiası kaldırıldı (E18, kart, kurtarma anahtarı yenileme penceresi, kılavuz,
  kurulum, tasarım §4.4); sınır testle sabitlendi
  (`test_gorev_devri.py::test_sinir_eski_parola_eski_baslikla_devirden_sonraki_yedegi_ve_kilidi_acar`).
  Azaltma: masa hesabının parolasının değiştirilmesi E18'in teslim listesine ve kılavuza
  girdi; ele geçmiş anahtar için yönetici parolasını değiştirmek tek başına yetmez (kılavuz
  bunu söyler). Arşiv kopyasının üretilmemesi ya da DEK'ten bağımsız yedek anahtarı
  seçenekleri kullanıcı kararına sunuldu (§14.1 F11 ekleri KB-2). **Karar:** kalan risk olarak
  KABUL EDİLDİ (27.09.2026 kullanıcı kararı, tasarım §14.1 F11 ekleri KB-2 — seçenek (a), karar
  turu KT-2): görev devrinde DEK değişmez; bugünkü hâl, dürüst metin ve masa hesabının
  parolasının değiştirilmesi kalır; DEK döndürme ya da DEK'ten bağımsız yedek anahtarı v1
  sonrasına bırakıldı. Kod değişmedi; kalem açık kalır.

- **TB18 — "Olası aynı kişi" adayı ad benzerliğiyle bulunur; adaşı eleyemez (F1 eki 7,
  §8.3)** *(daraltıldı: 22.09.2026 — gerekçe gösterimi + ikinci doğrulama)*: kural
  (`name_match.match_reason` / `probably_same_person`) adın aynı olmasını TEK BAŞINA yeterli
  sayar, çünkü kuralın asıl işi **soyadı değişimidir** ve orada soyadlar tamamen farklıdır
  ("AYŞE YILMAZ" → "AYŞE KARA"); soyad yakınlığı aramak kuralı işlevsiz bırakırdı. Bedeli:
  aynı aktarımda okula yeni gelen bir adaş (Ayşe, Fatma, Mehmet gibi yaygın adlarda) havuzda
  bekleyen kişinin aday sütununda görünebilir; `selectors.leave_pool_similar_personnel`in
  tarih süzgeci yalnız ESKİ kayıtları eler, aynı aktarımda açılan adaşı elemez (elemesi de
  istenmez: soyadı değişimi tam olarak o kayıttır). Yanlış birleştirme geri alınamaz
  (`persons.merge_personnel` kaynağı katı siler). Azaltma: aday yalnız ÖNERİDİR, hiçbir şey
  kendiliğinden olmaz; havuz ekranı adayların yalnız ad benzerliğiyle bulunduğunu ve adaş
  olabileceğini söyler. Kullanıcı kararıyla (22.09.2026) iki önlem eklendi: **(1)** kural
  gerekçeyi de döndürür (`MatchReason`: ad ve soyadı birebir aynı / adı aynı, soyadı farklı /
  yazım farkı); selector ve serializer taşır, aday satırı "Neden aday: …" diye yazar ve
  adayın üye türü ile sicile eklendiği günü gösterir (aktarım önizlemesinde de aynı gerekçe
  yazılır). **(2)** Birleştirme onayı ikinci bir doğrulama ister: diyalog (başlık "Bu iki
  kayıt aynı kişi mi?") iki kaydı ayırt eden bilgiyi ve işlemin geri alınamadığını yazar,
  "Birleştir" düğmesi "Bu iki kaydın aynı kişi olduğunu doğruladım" kutusu işaretlenmeden
  açılmaz (`ConfirmProvider.acknowledgeLabel`; kutu bir sonraki onaya devredilmez).
  **Kalan risk:** önlemler kullanıcının dikkatine dayanır — program hâlâ iki adaşı
  ayırt edemez, yanlış birleştirme hâlâ geri alınamaz. Gerçek çözüm (e-Okul'da kişiyi ada
  bağlamayan bir anahtar) veride yoktur; F6'da üyelik bağları gelince yeniden değerlendirilir.

- **TB19 — Kurulum bitmeden yönetici kipi süreyle kapanmaz (F1 eki 8, §4.4)**
  *(daraltıldı: 22.09.2026 — anahtar gözetimsiz ekranda gizleniyor)*: kullanıcı
  kararı 2-1 gereği `setup_completed` yanlışken boşta (3 dk) ve mutlak (30 dk) süreler kipi
  düşürmez ve süre dolduğunda sayaçlar yeniden başlar — zaman üst sınırı yoktur. Bedeli:
  sihirbazın 1. adımında "Sakladım, doğrula"ya basılmadan bırakılan ekranda kurtarma anahtarı
  düz metin olarak durur; program kendiliğinden ne görevli kipine iner ne kilitlenir ve
  tasarım §4.5'e göre tepside günlerce açık kalabilir. Karar bilinçlidir (süre dolup kipin
  düşmesi kullanıcıyı anahtarı saklamadan ekrandan atıyordu). Azaltma: "Kilitle" ve "Görevli
  kipine geç" kurulum sırasında da elle çalışır; kılavuz kurulumun tek oturumda bitirilmesini
  ve anahtar saklanmadan masadan kalkılmamasını söyler. Kullanıcı kararıyla (22.09.2026)
  **kip askısı aynen korunarak** panelin kendisi önlem alır: 5 dakika hiç etkileşim olmazsa
  kurtarma anahtarı ekranda gizlenir ("Anahtar güvenlik için gizlendi" + "Anahtarı göster"),
  gösterince sayaç sıfırlanır. Gizliyken anahtar DOM'da değildir, yazdırma alanı da onu
  taşımaz; PDF yolu etkilenmez. Sayaç YALNIZ GÖRSELDİR ve istemcide durur (`lib/api.ts`in
  kip için zaten tuttuğu etkileşim saati okunur, yeni küresel dinleyici eklenmez): kipi
  düşürmez, anahtarı bellekten silmez — ekrana bakan üçüncü kişiye karşı kaza önleyicidir,
  makineye erişen birine karşı değil. **Kalan risk:** program kurulum bitene kadar hâlâ
  kendiliğinden kilitlenmez ve anahtar bellekte durur; askıyı yalnız bekleyen anahtar varken
  uygulamak ölçüyü daraltırdı ama kullanıcı kararını değiştirir, ertelendi.

- **TB20 — Bakanlık kataloğu ucu belgesiz ve şartsız (U13, tasarım §8.5; 23.09.2026):**
  ISBN künye getirmenin birincil kaynağı olan KYGM halk kütüphaneleri Koha kataloğunun
  SRU ucu (`koha.ekutuphane.gov.tr:210`) 23.09.2026'da çalışır durumdaydı ve Türkçe
  veriyi kusursuz verdi, ama **yayımlanmış bir kullanım şartı, API belgesi, lisansı,
  atıf kuralı ya da hizmet taahhüdü yoktur**; arandı, bulunamadı. Aynı sunucunun web
  yüzeyi WAF ile korunuyor (OAI-PMH "Request Rejected", OPAC bot denetimine
  yönlendiriyor), yani açık portun bilinçli bir hizmet değil gözden kaçmış bir
  yapılandırma olma ihtimali gerçektir: **uç her an kapanabilir.** Üç ayrı bedel: (1)
  uç yalnız **düz HTTP** konuşuyor, TLS yok — yol üzerindeki bir aktör sorgulanan
  ISBN'i görebilir ve dönen künyeyi değiştirebilir (künye zehirlenmesi); (2) tek ISBN
  için **yüzlerce mükerrer kayıt** dönebiliyor (ölçülen en yüksek değer 123), kayıt
  seçimi programın sorumluluğundadır; (3) MEB ağında standart dışı 210 portunun ve düz
  HTTP'nin açık olup olmadığı **doğrulanamadı** (BSG Yönergesi 11/22 önceliği 21/80/443'e
  verir). Azaltma: özellik varsayılan KAPALI ve fail-open · gelen künye ön izleme +
  onay olmadan hiçbir alana yazılmaz · yerel önbellek · bulunamayan ISBN için Open
  Library yedeği · toplu indirme ve yeniden dağıtım YAPILMAZ, yalnız tek tek sorgu ·
  yazılı izin ve atıf koşulu kuruma sorulur (S14) · erişim BTR ile sınanır (S15).
  **Kalan risk:** uç kapanırsa özellik sessizce yalnız Open Library'ye düşer ve onun
  Türkçe verisi kusurludur (TB21); künye zehirlenmesine karşı tek katman kullanıcının
  onay ekranındaki dikkatidir.

- **TB21 — Open Library'nin Türkçe veri kusurları (U13, tasarım §8.5; 23.09.2026):**
  yedek kaynağın Türkçe kayıtlarında ölçülmüş beş kusur var: (1) **Türkçe harf
  düşmesi** — "Yap Kredi Yaynlar", "Destek Yaynlar"; (2) **ham HTML varlığı** —
  `Do&#x11F;an Kitap` (aynı kayıtta üç varyant); (3) **ayrışık (NFD) kod noktaları** —
  "İletişim" ayrık birleştirici işaretlerle geliyor ve `apps/okul/normalize.py`
  katlaması bu biçimi kullanıcının yazdığı biçimle **eşleştiremiyor**; (4) **çevirmen
  yazar sayılmış** — Orhan Pamuk kitaplarına Kazak ve İspanyol çevirmenler yazar
  alanında eklenmiş, yazar iki kez yinelenmiş; (5) **uydurma tarihler** — Amazon
  kaynaklı kayıtlarda "13 Nisan"/"28 Ekim" günleri anormal sıklıkta. Bu veri onaysız
  kataloğa girerse deponun TR katlama disiplinini (T7: `search_key`, `sort_key`,
  `author_sort_key`) ve `docs/sozluk.md` yazım kurallarını **sessizce** bozar: kullanıcı
  "İletişim" yazıp arar, kendi kataloğundaki kitabı bulamaz. Azaltma: Open Library
  **yalnız yedek kaynaktır** · içe alma sınırında **NFC normalleştirmesi zorunludur** ve
  koruma testi vardır (§5.10-19) · HTML varlıkları çözülür · **çevirmen alanı dışarıdan
  doldurulmaz**, kullanıcıya sorulur · tarihten yalnız yıl alınır · hiçbir alan onaysız
  yazılmaz, gelen metinde Türkçe harf yoksa kullanıcıya uyarı çıkar. **Kalan risk:**
  düzeltme kullanıcının gözüne dayanır; program "Kurk Mantolu Madonna"nın yanlış
  olduğunu kendi başına bilemez.

- **TB22 — Elle yazılan ISBN-10 ile nüsha barkodu tam ayrılamıyor (F2 düzelticisinden
  devreden; `apps/kutuphane/barcode.py::classify_scan`):** iki şema da salt rakam ve 10
  hanedir, ayrım yalnız yıl ön ekiyledir (`SCAN_YEAR_MIN`…`SCAN_YEAR_MAX` = 2000-2999).
  Bedeli iki kalem: (1) ilk dört hanesi 2000-2999 aralığına düşen ISBN-10'lar (ör.
  Fransızca "20…" grubu) **nüsha barkodu sanılır**; (2) üst duvar `SCAN_YEAR_MAX = 2999`
  keyfîdir — barkod yılı `localdate().year`'dan gelir, yani 3000 yılına kadar sorun
  çıkmaz ama duvarın kendisi bir varsayımdır ve sınama dışıdır. Ayrım yalnız ELLE
  yazımda gerekir: okutulan ISBN barkodu 13 hanedir ve 978/979 ön ekiyle kesin ayrılır.
  Azaltma: okul U7 gereği **yeniden etiketleniyor**, elindeki numaralar 13 hanelidir;
  ISBN-10 zaten 2007'den beri basılmıyor; yıl gibi görünmeyen 10 haneli numara
  sağlaması tutuyorsa ISBN-10 sayılır ve kullanıcı "nüsha bulunamadı" yerine doğru
  iletiyi görür. **Kalan risk:** salt rakamdan oluşan iki 10 haneli şema arasında bu
  belirsizlik kaçınılmazdır; kapatmanın tek yolu barkod şemasını değiştirmektir (U7 ve
  T8 kararı, açılmaz).

- **TB23 — Yedekler kendi dönemlerinin parola ve kurtarma anahtarıyla açılabilir kalır
  (görev devri; §4.4, §6.3):** parola değişimi ve kurtarma anahtarının yenilenmesi DEK'i
  yeniden üretmez, yalnız sarmalı yeniler. Her `.kdbak` alındığı anın güvenlik dosyasını
  başlığında taşıdığı için, **devirden önce alınmış yedekler eski parola ve eski kurtarma
  anahtarıyla açılabilir**. Bütün alanların yeniden şifrelenmesi (DEK döndürme) v1
  bütçesi dışındadır. Azaltma: görev devri notu (E18) eski anahtarın imhasını ve eski
  yedeklerin akıbetini yazar; kılavuz bunu açıkça söyler. Kapatma yolu F11'de
  değerlendirilir.
  **F11 değerlendirmesi (27.09.2026) — açık kalır; azaltma uygulandı.** Kapatmanın tek
  yolu DEK döndürmedir ve TB17'deki gerekçelerle v1 dışındadır; USB bellekteki eski
  yedekleri zaten hiçbir döndürme geçersiz kılamaz. Uygulanan azaltma: görev devri tek
  akıştır (`app_password.start_handover`: parola + kurtarma anahtarı aynı atomik
  yazımla), yeni anahtar saklanıp doğrulanmadan Görev devri notu basılmaz; not devirden
  önce alınmış yedeklerin (bu bilgisayarda, sayısı ve en eskisinin tarihiyle) ve
  arşivlenmiş güvenlik dosyalarının ESKİ parola ve ESKİ anahtarla açılabildiğini, günlük
  yedeklerin 14 gün içinde kendiliğinden silindiğini, güncelleme öncesi yedeklerin son
  beş güncellemeye kadar kaldığını ve eski kâğıdın "Eski anahtar — <tarih> öncesi
  yedekler için" diye ayrı zarfta saklanıp o yedekler kalmayınca yırtılarak yok
  edileceğini yazar (kullanıcı metninde "imha" sözcüğü sözlük gereği yalnız imha
  tutanağındadır). **Kalan risk (F11 düzeltme turu ile düzeltildi — önceki cümle
  "o yedeğin anındaki veriyi açar" diyordu ve eksikti):** devirden önceki bir yedeği (ya da
  arşiv dosyasını) ve eski parolayı ya da eski anahtarı birlikte ele geçiren kişi DEK'i
  elde eder; bununla devirden SONRA alınan yedekleri de açar, bu bilgisayarın veri
  klasörüne erişebiliyorsa güncel veriyi de. Görev devri bu yüzden görevi devredenin bu
  bilgisayara (masa hesabının parolası değişir — E18 teslim listesi; BSG Yönergesi 6/4 "erişim
  hakları kaldırılır") ve yedeklere erişimi kesildiğinde anlam taşır. Kapatma yolu DEK
  döndürme ya da DEK'ten bağımsız yedek anahtarıdır (TB17). **Karar:** kalan risk olarak
  KABUL EDİLDİ (27.09.2026 kullanıcı kararı, tasarım §14.1 F11 ekleri KB-2 — seçenek (a), karar
  turu KT-2): bugünkü hâl + dürüst metin + masa hesabının parolası; kapatma v1 sonrasına.

- **TB24 — Şifrelemeye geçişten önceki düz metin veritabanı dosyasında kalabilir
  (§6.3)** *(F11'de değerlendirildi, 27.09.2026 — daraltıldı, kalır)*: `PRAGMA
  secure_delete=ON` yeni silmeleri kapsar, ama daha önce yazılmış sayfalar için `VACUUM`
  çalıştırılmaz. Pratikte parola sihirbazın ilk adımıdır ve `enable()` yalnız kişi
  tabloları boşken çalışır, yani geçişte düz kişi verisi bulunmaz; kalan risk
  kuramsaldır. **F11 değerlendirmesi:** onaylı saklama tetiği (§6.4) sildiği ve
  güncellediği kayıtların eski değerlerini `secure_delete` ile sayfada ezer ve işlem
  bittikten sonra `PRAGMA wal_checkpoint(TRUNCATE)` ile WAL'i dosyaya işleyip sıfıra
  indirir (`services.saklama.wal_bosalt`; test `test_tetikten_sonra_wal_bosaltilir`) —
  anonimleştirmenin kendi artığı WAL'de kalmaz. `VACUUM` tetiğe EKLENMEDİ: bütün dosyayı
  yeniden yazar, dosya boyu kadar boş yer ister ve Ağ Kataloğu'nun salt okur bağlantısı
  açıkken özel kilit alamaz; kazancı yalnız bu kuramsal geçiş artığıdır. Ağ Kataloğu o
  an okuyorsa checkpoint "meşgul" döner (yanıttaki `wal_truncated`); olağan checkpoint
  aynı işi sonra yapar. Dosya sisteminin eski blokları (serbest disk alanı) programın
  denetiminde değildir. Tam koruma disk şifrelemesidir (BitLocker / LUKS —
  `docs/kurulum.md`).

- **TB25 — Okul ağı bilgisi depoya girmez (yayın kuralı; 23.09.2026):** keşif ve ağ
  belgelerinde gerçek IP blokları, alt ağ maskeleri, host numaraları, VLAN, SSID, proxy
  ve sunucu adları **yazılmaz**; yerlerine `<idari-ağ>`, `<tahta-ağı>`, `<ek-alt-ağ>`,
  `<bilgisayar-adı>` yer tutucuları kullanılır. Depo herkese açıktır ve sahibi gerçek
  adıyla görünür; bu bilgiler tek başına zararsız görünse de kurumu daraltır. F5'te
  yazılacak `docs/ag-kurulumu.md` bu kurala uyar. **Kalan risk:** kural elle denetlenir;
  `packaging/depo_sizintisi.py` ağ bilgisine bakmaz.

- **TB26 — Denetim belgesinin yayın sürümü (23.09.2026):** `docs/kesif/…-tasarim-
  denetimi.md` yayına açılırken üç bulgunun (GA-2, UY-1, SU-25) sömürü ayrıntısı
  çıkarıldı; bulgular ve kararları yerinde kaldı. Bu üçü kardeş projede (kelebek-sinav,
  herkese açık) **hâlâ açıktır**; bu projede karşılıkları F1'de kapatıldı (§4.3, §4.4,
  §6.3). Kalan iş kod dışıdır: kardeş projenin yamalanması.

- **TB27 — Linux paketinde PySide6 sürüm tavanı ve boyut (23.09.2026):** Pardus 21
  (Debian bullseye) Mesa 20.3.5 taşıdığı için PySide6 **6.9.1 ve üstü açılmaz**
  (`libQt6WebEngineCore` `gbm_bo_get_fd_for_plane` sembolünü ister); sürüm `6.8.3`'e
  sabitlendi. Bedeli: Pardus 21 desteklendiği sürece Qt ve Chromium güvenlik yamaları
  alınamaz. İkinci bedel boyuttur: PySide6 kurulumu ~645 MB (PyQt5 ~150 MB idi).
  *Ölçüm (F12 eki, 27.09.2026 — F11 PR'ının CI paket koşusu):* `.deb` **189 MB**,
  taşınabilir `.tar.gz` **261 MB** (ikisi de sıkıştırılmış; kurulu boyut daha büyük);
  karşılaştırma için Windows (Qt'siz, WebView2) `setup.exe` 46 MB, `.zip` 60 MB. Qt'siz
  Linux doğrulama derlemesi (`KD_WITH_QT=0`, yerel) `.deb` 53 MB'dir: farkın ~136 MB'ı Qt
  kitaplıklarıdır (çoğu WebEngine). F12'de boyutu düşüren değişiklikler lisans kaynaklıdır
  (GPL'li `readline`, PyInstaller derleme kodu ve pyphen sözlükleri çıktı): Qt'li yerel
  derlemede (27.09.2026) `.deb` 187,9 MB, `.tar.gz` 258,6 MB — etkisi ~1-2 MB. *F12 düzeltme
  turu (28.09.2026):* Qt'nin yalnız GPL'li modülleri (Charts, Data Visualization, Graphs,
  Quick 3D, Quick Timeline, Virtual Keyboard, Wayland Compositor; 22 kitaplık, QML modülleri
  ve eklentileri — 768 dosya, açık hâlde ~29 MB) lisans gereği ayıklandı; WebView2 SDK DLL'leri
  de Linux paketinden çıktı. Yeniden ölçüm (yerel Qt'li derleme): `.deb` 180,1 MB (187,9'dan), `.tar.gz` 247,4 MB (258,6'dan). Kalan QML ağacı
  (LGPL modüller, 19 MB) pencere Widgets tabanlı olduğu için büyük olasılıkla gereksizdir ama
  çıkarılması Pardus'ta pencere kanıtı ister; uygulanmadı. Azaltma seçenekleri (henüz
  uygulanmadı): QML ağacının dışlanması (saha kanıtıyla), Qt çevirilerinin Türkçe ve
  İngilizceyle sınırlanması, kullanılmayan Qt eklentilerinin ve `qtwebengine_devtools`
  kaynaklarının dışlanması. **Karar kullanıcıdadır:** Pardus 21 desteği bırakılırsa
  tavan kalkar (TB5 ile aynı karar).

- **TB28 — Üçüncü taraf lisans metinleri pakete girmedi — KAPANDI (F12, 27.09.2026);
  kararlar verildi (28.09.2026); kalan: KARARLI SÜRÜMDEN ÖNCE iki lisans işi.** Depo kökündeki `THIRD_PARTY_LICENSES/`
  (`BENIOKU.txt`, `bilesenler.json`, 66 bileşenin (düzeltme turuyla) lisans metinleri: Python kapanışı iki
  platform için, Vite çıktısına giren npm paketleri, Python çalışma zamanı, DejaVu,
  WebView2 SDK ve önyükleyicisi) betikle üretilir (`packaging/lisanslar/uret.sh`) ve
  kapı testiyle sınanır (`packaging/tests/test_lisans_kapisi.py`: her pin aynı sürümle,
  çalışma zamanı kapanışı, npm bağımlılıkları, yalnız GPL'li bileşen yok). Derlemede
  `lisanslar.py paket` paketin GERÇEKTEN içerdiği her dosyanın sahibini bulur,
  sistem kütüphanelerinin lisans/telif dosyalarını (MSYS2, Debian) pakete koyar ve
  listede olmayan dağıtımda ya da GPL'li bileşende derlemeyi durdurur. pystray'in
  kaynağı pakete `.py` olarak girer. Inno `LicenseFile=`, `.deb`
  `/usr/share/doc/kutuphane-defteri/copyright` (DEP-5) eklendi. material-symbols'ün
  NOTICE dosyası yoktur (paket yalnız Apache-2.0 LICENSE taşır). Yerel derlemede
  bulunup giderilen üç GPL sızıntısı: `libreadline.so.8`, PyInstaller'ın derleme kodu
  (pywebview'ın kancası üzerinden), GPL'li pyphen sözlükleri (`packaging/README.md`
  "Lisanslar"). *Düzeltme turu (28.09.2026 — tasarım §14.1 F12 ekleri D-1…D-9):* kapı Qt'yi
  dağıtım etiketiyle LGPL sayıyordu, Linux paketi Qt'nin yalnız GPL'li modüllerini taşıyordu —
  spec ayıklar, derleme ve kurulum provası dosya düzeyinde (ad + DT_NEEDED) denetler; Qt ile
  gelen ICU'nun lisans metni ve Qt/Chromium bildirim notu dizine eklendi (66 bileşen); Hakkında
  ekranı LGPL kitaplıkların telif bildirimini ve lisans dosyalarını gösterir (LGPLv3 §4(c));
  MSYS2 paketlerinin SPDX lisansı değerlendirilir, Debian'da bilinen yalnız-GPL ad listesi;
  ön yüz çıktısı `gates.sh`'te listeyle karşılaştırılır; paket ortamı pip kısıt dosyasıyla
  listedeki sürümlere bağlıdır; DEP-5 çalıştırılabilir dosyayı ve lisans dizinini ayrı
  paragrafla verir. **Kalan (iki KARAR — 28.09.2026'da verildi):** Qt ve Chromium
  bildirimlerinin tam METNİ pakete girsin mi (bugün adresle; tasarım F12 ekleri KB-3) ve LGPL
  kütüphanelerin tam kaynağına erişim (KB-1). pystray'inki pakettedir. Qt 6.8.3/PySide6
  (Linux) için tam sürüm kaynak
  adresleri (download.qt.io) `BENIOKU.txt`'de, paketle gelen LGPL-2.1'li sistem
  kütüphanelerinin (Windows'ta MSYS2: glib, pango, fribidi, libiconv, libintl,
  libthai, libdatrie; Linux'ta Debian: glib, pango, fribidi, libthai, libdatrie,
  libmount/libblkid) kaynak paketi adresleri derlemede `yerel-kutuphaneler/`'e
  yazılır. GPLv3 §6(d) üçüncü taraf sunucuya izin verir ama erişilebilirliği
  dağıtana yükler; LGPL-2.1 §6 ise kaynağın "aynı yerden" sunulmasını ya da en az
  üç yıl geçerli yazılı teklif ister. Seçenekler: (a) yazılı teklif (`BENIOKU.txt`'ye
  üç yıllık teklif cümlesi + iletişim adresi — maliyetsiz), (b) bu kaynak
  arşivlerinin Release'e ve `indir.okulapp.org`'a ayrı "kaynak" paketi olarak
  konması (Windows için MSYS2 kaynakları tahminen onlarca MB; Qt kaynağı ~1 GB — ayna), (c) ikisi.
  **KULLANICI KARARI (28.09.2026, tasarım §14.1 F12 ekleri karar turu KT-1, KT-3):** beta için
  KB-1 (a) — `BENIOKU.txt`'de üreticinin metni olarak **yazılı teklif** (uygulandı: her sürüm,
  beta dahil, yayımdan itibaren en az üç yıl; iletişim yolu GitHub deposunun Issues sayfası
  ve — 29.09.2026 kullanıcı kararıyla, tasarım F12 ekleri İA-2 — geliştiricinin e-posta
  adresi; kişi adı, unvan ve kurum adı yok; kaynak ücretsiz ağ sunucusundan, fiziksel
  taşıyıcıda en çok gönderim maliyetine; kapı testli) ve KB-3 (a) — Qt/Chromium bildirimleri
  beta'da adresle (bugünkü hâl). **Düzeltme turu (29.09.2026, tasarım F12 ekleri DT-7):**
  teklif metni LGPL-3.0 bileşenleri için yalnız GPLv3 §6(b)'yi anıyordu; 6(b) fiziksel
  taşıyıcıyla dağıtımı kapsar, program ağdan dağıtıldığı için §6(d) geçerlidir — metin bunu
  söyler ve Release notu (`paketleme.yml`) nesne kodunun yanında kaynağa yönlendirir; site
  indirme bölümüne de aynı yönlendirme konur (`docs/site-icerigi.md` §5). **Kalan — KARARLI
  SÜRÜMDEN ÖNCE yapılır (bu turda yapılmadı):** (1) KB-1 (b): Windows paketindeki LGPL'li MSYS2 kütüphanelerinin kaynak
  arşivleri Release'e ayrı bir "kaynak" paketi olarak konur (derlemede `yerel-kutuphaneler/`'e
  yazılan `repo.msys2.org/mingw/sources/…` adreslerinden; kapı: `paket-icerigi.txt`'deki her
  LGPL MSYS2 paketinin kaynağı arşivde; teklif metni kaynağın Release'te olduğunu söyler).
  (2) KB-3 (b): üretici Qt 6.8.3 kaynak arşivindeki `qt_attribution.json` dosyalarından pakete
  giren modüllerin bildirim METNİNİ üretir (yalnız Linux paketi, tahminen birkaç MB; kapı
  testli). İkisi kapanınca TB28 "Kapanan"a taşınır.

- **TB29 — İki hazır etiket tabakasının ölçüsü doğrulanmadı (F4, tasarım §7.2; 24.09.2026):**
  48,5 × 25,4 mm 44'lü tabakanın kenar boşlukları yayımlanmış bir kaynaktan
  doğrulanamadı. Yerleşim simetrik kabulle hesaplandı (yan 8,0 mm, üst ve alt 8,8 mm)
  ve şablon adına "yaklaşık ölçü" yazıldı. Ölçü ve adet örneği Tanex TW-2044'tür
  (44'lü). **Avery Zweckform 3657 aynı etiket ölçüsündedir ama 40'lıdır (4 × 10)**; o
  tabakayı alan okul 10 satırlı yeni şablon tanımlar, hazır 44'lü şablon ona uymaz.
  52,5 × 29,7 mm 40'lı tabaka aritmetik olarak kenarsızdır (4 × 52,5 = 210,
  10 × 29,7 = 297); yazıcının basamadığı kenar payı (yaygın lazerde 4,23 mm, bazılarında
  5 mm) dış sütun ve satırlara düşer. İlk sürümde bu pay yalnız "kenara yakın yazı ya da
  sessiz bölge kesilebilir, kalibrasyon sayfasında görürsünüz" diye anlatılıyordu;
  ölçülen gerçek bundan kötüydü (denetim, 24.09.2026): 4. sütunda QR'ın konum deseni
  0,47 mm kesiliyor, 5 mm paylı yazıcıda 1. sütunun START barları da kesiliyor,
  kalibrasyon cetvellerinin hiçbiri basılmıyordu. **Azaltma (uygulandı):** etiket düzeni
  bar, QR modülü ve yazıyı sayfa kenarından en az 5 mm içeride tutar
  (`labels/geometry.py::PRINT_SAFE_MARGIN_MM`, `layout.ink_insets`; sessiz bölge paya
  taşabilir) ve kalibrasyon sayfası cetveli basılamayan dış kenar yerine etiketin iç
  kenarına koyar (`calibration.measured_edges`); ikisi PDF'in kendisinden ölçülerek
  sınanır (`test_etiket_pdf.py`). **Kalan risk:** basamadığı kenarı 5 mm'den geniş bir
  yazıcıda 40'lı tabakanın dış hücreleri yine kesilebilir (kılavuz kenar boşluklu tabaka
  önerir); kalibrasyon kayması bir hücreyi sayfadan taşıracak kadar büyükse o hücrede
  olağan düzen basılır. Okul tabakayı S4'te satın alıp ölçene dek 44'lü şablon tahminidir;
  gerçek basım F12 saha kanıtıdır.
- **TB30 — Ağ Doktoru'nun UAC adımı yönetim isteğini bekletir (F5, tasarım §5.7;
  24.09.2026):** "Kuralı ekle/güncelle" ve Windows'ta port değişikliği
  (`library/network-catalog/firewall-rule/`, `port/`) UAC yardımcısının bitmesini
  **eşzamanlı** bekler (`guvenlik_duvari.kural_guncelle_uac`, en çok 120 sn). Bu sürede
  o HTTP isteği bir yönetim iş parçacığını tutar ve arayüzün düğmeleri kapalıdır;
  öbür ekranlar çalışır. Kural yazıldıktan sonra denetçi katalogu önce ESKİ port ayarıyla
  yeniden kurar (port maddesi o an tutmaz), port kaydedilince hemen yeniden kurar:
  arada saniyelerce "Güvenlik duvarı izni yok" görünebilir. Gerekçe: UAC penceresi
  kullanıcının önündeyken ayrı bir iş kuyruğu ve yoklama eklemek, tek kullanıcılı
  programda kazanç getirmez; sıra "önce kural, sonra ayar" UAC reddedilince portun
  değişmemesini sağlar (§14.1 F5 ekleri 13).
- **TB31 — Katalog authorizer'ı görünümü aynı adlı CTE'den ayıramaz (F5, tasarım §5.3;
  24.09.2026):** SQLite, görünüm üzerinden okumada görünümün adını 5. argümanda
  verir; FROM'daki adlı bir CTE'nin adını da aynı yerde verir. Görünümle aynı adı
  taşıyan bir CTE (`WITH kd_katalog_eser AS (SELECT title AS baslik FROM
  kutuphane_work) …`) izin listesindeki (tablo, sütun) çiftlerini görünüm
  TANIMINDAKİ süzgeçler (yumuşak silme, nüsha durumu) olmadan okuyabilir. Barkod,
  kişi, ödünç ve üyelik tabloları yine reddedilir (izin listesinde yoklar); PRAGMA,
  yazma ve izin listesi dışı fonksiyon yine yasaktır. **Sömürülemez**: katalogda
  keyfi SQL çalışmaz; değerler parametredir, sütun ve sıralama sabit kümeden seçilir,
  `LIKE … ESCAPE` doğrudur. Güvencenin dayanağı katalog SQL'inin SABİT olmasıdır;
  `katalog/tests/test_veri_erisimi.py` kaynak taramasıyla katalog paketinde `WITH`
  olmadığını ve okunan adların `UST_DUZEY_OKUNABILIR` kümesinde olduğunu sınar.
  Önekli ama kümede olmayan ad (CTE, ileride eklenecek tablo) authorizer'da
  reddedilir (§14.1 F5 ekleri 20). Katalog kullanıcı girdisinden SQL üreten bir yol
  kazanırsa bu kalem yeniden açılır.
- **TB32 — Son sınıflara ayrı son ödünç tarihi görevliye sınıf düzeyini sezdirir (F6,
  tasarım §8.3; 24.09.2026):** `last_loan_date_graduating` tanımlıysa iki tarih
  arasındaki günlerde son sınıf öğrencisinin ödüncü reddedilir, öbür sınıflarınki
  verilir. Görevli iletisi tarihsizdir ve iki ret aynı metindir ("Yıl sonu son ödünç
  tarihi geçti — …"; §14.1 F6 ekleri 15), ama masadaki görevli retin o günlerde
  yalnız bazı öğrencilere geldiğini görerek kartın sahibinin son sınıfta olduğunu
  sezebilir. Kişi masadadır ve bilgi yaşından da çoğu zaman bellidir; kapatmanın tek
  yolu son sınıf tarihini kaldırmaktır. Azaltma: ayar isteğe bağlıdır, masa kartı
  görevliye ekranda görülenin paylaşılmayacağını söyler.
- **TB33 — Veri dizini de kaybolursa yedekten sonra verilen kart numaraları yeniden
  çekilebilir (F6, tasarım §7.1, D21; 24.09.2026):** geri yükleme `IssuedCard`'ı geri
  sarar; güvenceyi veri dizinindeki yalnız-eklenen verilmiş kart defteri
  (`verilmis-kartlar.txt`, kişisiz kör indeksler) taşır (§14.1 F6 ekleri 18). Defter
  yedeğe girmez (geri yüklemeden etkilenmemesi için). Bilgisayar değişip program yeni
  veri dizinine yalnız yedekten kurulursa defter yoktur; yedekten sonra basılmış
  kartların numarası 10⁶'lık uzaydan yeniden çekilebilir (her yeni kartta yaklaşık
  "kayıp kart sayısı / 10⁶" olasılıkla). Azaltma: taşıma kontrol listesinde yedek
  eski bilgisayarda taşımadan hemen önce alınır (`docs/kurulum.md` §7), yani
  `IssuedCard` güncel gelir; risk yalnız eski bir yedeğin boş veri dizinine geri
  yüklendiği arıza yolundadır. Geri yüklemeden sonra tanınmayan kartlar toplanır ve
  üyelik yeniden açılır (kılavuz). DEK değişirse (güvenlik dosyasını
  sıfırlayıp kuruluma dönmek) defterdeki indeksler eşleşmez; o yol yalnız boş
  veritabanında açıktır.
  *F11 eki (27.09.2026):* taşıma kontrol listesi (`docs/kurulum.md` §7, kılavuz "Yedek ve
  Güvenlik Dosyası") artık `data/verilmis-kartlar.txt`'yi de USB'ye alıp yeni
  bilgisayarın `data` klasörüne koymayı söyler. Temiz makinede geri yükleme provası
  (`desktop/tests/test_geri_yukleme_provasi.py`) iki yönü de sabitler: defter taşınınca
  yedekten sonra verilmiş kartın numarası yeni bilgisayarda verilmez; taşınmazsa verilir
  (bu kalemin kalan riski).
- **TB34 — Görevli, kartını bildiği üyenin elindeki kitapları barkod deneyerek
  çıkarabilir (F6, tasarım §7.3, §4.4; 25.09.2026):** görevli kipinde ödünçteki bir
  kitap okutulunca masa "Bu kitap zaten bu üyede." ile "Bu kitap başka bir üyede."
  arasında ayrım yapar (§7.3 tablosu aynen; §14.1 F6 ekleri 6, 26). Bir üyenin kartını
  ya da kart numarasını bilen görevli o kartı okutup kitapların barkodlarını tek tek
  denerse, "bu üyede" iletisinden o üyenin elindeki kitapları çıkarabilir. Ret yazma
  yapmaz ve kart geçerli olduğu için hiçbir sayaç artmaz. Kitap adları durum
  sorgusundan zaten açıktır; açığa çıkan, kitabın o üyede olduğudur. **Azaltma:**
  görevli ayrımı yalnız engeli olmayan üyede görür: görevli kipinde üyeye bağlı
  engeller (üyelik, yıl sonu, gecikme, sayı sınırı) nüshanın kimde olduğundan ÖNCE
  koşar, gecikmesi olan ya da sınırı dolu üyede her kitap aynı reddi alır; gecikmiş
  kitap bu yoldan çıkarılamaz (F6 ekleri 14) · GA-7 kart denetimi: kart numarası
  rastgele ve sağlamalıdır, iki kilit kuralı numara denemeyi durdurur; görevli
  başkasının kartını tahminle bulamaz, kartın kendisine ya da numarasına sahip olması
  gerekir (§4.3, F6 ekleri 19) · görevli öğrencilerin müdürlükçe yazılı
  görevlendirilmesi ve gizlilik bilgilendirmesi (S7) · masa kartındaki gizlilik
  uyarısı ("kimin hangi kitabı aldığını söylemeyin", E19). Aydınlatma metni
  görevlinin okuttuğu kitabın o üyede olup olmadığını gördüğünü söyler (F6 ekleri
  24). Tam kapanış görevli kipinde tek ret kodu olurdu ("Bu kitap ödünçte. Önce iade
  alınsın mı?" + yalnız "İade al"); bu, §7.3'ün görevliye verdiği "başka üyede →
  iade + uyarı" akışını değiştirirdi. **Karar kullanıcınındır (25.09.2026):** ayrım
  korunur, kalem kabul edilmiş kalan risktir.
- **TB35 — Dışa aktarım dosyasından geri yüklenen kayıtların bilinen kayıpları (F10 — D;
  tasarım §8.4; 26.09.2026):** dışa aktarım kataloğun kendisidir, programın bütün
  kayıtları değildir. Geri yüklemede (a) "Ödünçte" ve "Sınıf kitaplığında" nüsha
  "Rafta" açılır — ödünç ve teslim kaydı kişisel veri taşıdığı için dosyada yoktur;
  kayıtsız "Ödünçte" nüsha masada iade alınamazdı; (b) "Kayıp" ve "Onarımda" nüsha
  durumunu korur ama kayıp dosyası ve onarım kaydı gelmez (sayım ve "Onarımdan dön"
  kayıtsız nüshayı zaten karşılar — F7 bilinen sınır, F9 LOST uzlaştırma); (c) edinimin
  komisyon kararı tarih ve sayısıyla yeniden kurulur (bağışta "Bağış değerlendirme", öbür
  yollarda "Kaynak seçimi" — F10 düzeltme turu), başkan adı boş kalır ve notu bunu söyler;
  kararın türü dosyada yoktur, bağış dışı yola bağlanmış bir "Bağış değerlendirme" kararı
  "Kaynak seçimi" olarak döner; (d) bağlanmamış boş barkod aralıkları gelmez: numaraları sayaçla korunur (bir
  daha verilmez) ama o etiketler yeni kurulumda bir kitaba bağlanamaz; (e) kayıttan
  çıkmış nüshanın çıkış tarihi, onay kaydı (ayıklama ya da sayım) dosyada olmadığı için
  nüshanın son güncelleme zamanına yazılır — `selectors_sayim.tmy_34_1`'in "eski veri"
  kuralı onu buradan okur; o nüsha sonradan düzenlenirse çıkış günü kayar (terminal
  nüshada düzenleme yolu yoktur). **Azaltma:** belge ve ekran bunları söyler
  (`docs/disa-aktarim.md` "Dosyada olmayanlar"); tam taşıma şifreli yedektir. **Kalan
  risk kabul edilir.**
- **TB36 — Büyük koleksiyonda E11 ve E17 PDF'lerinin üretim süresi (F10 — D;
  26.09.2026):** Taşınır Kütüphane Defteri dökümü nüsha başına, alfabetik katalog dökümü
  eser (konu ekseninde eser × konu) başına bir satırdır; 10.000 eserlik okulda PDF yüzlerce
  sayfadır ve WeasyPrint'in tek kapısında (`shared.pdf`) dakikalar sürebilir. XLSX yazma
  kipindedir ve hızlıdır. **Azaltma:** dökümde bölüm (E17) ve giriş yılı (E11) süzgeci;
  Excel dosyası asıl çalışma biçimidir. Gerçek süre saha denemesinde ölçülür (F12).
- **TB37 — Profil yasağının kaynak taraması tek ifadeyi görür (F10 — R; CLAUDE.md §2-5;
  26.09.2026):** `tests/test_profil_yasagi.py::TestKaynakTaramasi` kişi ya da şube
  eksenini konu ekseniyle birleştiren gruplamayı (`values`/`values_list`) AYNI ifade
  içinde arar. Sorgu önce bir değişkene atanıp gruplama başka bir deyimde yapılırsa
  sezgisel tarama bunu kaçırır. **Azaltma:** aynı dosyanın davranış testleri
  istatistiğin, çok okunanların, E9 ve E12'nin bütün çıktısını sentetik adlarla tarar
  ve istatistikte konu ekseninin hiç olmadığını sınar; yeni bir kırılım bu testlere
  takılır. Ekran tarafı (Raporlar → İstatistik) kırılımı sunucudan olduğu gibi yazar,
  kendisi gruplama yapmaz. Veri akışı çözümlemesi (tam doğruluk) bu projenin test
  bütçesini aşar. **Önerilen karar:** kalan risk olarak kabul (bütünleştirmede onaylanır).
- **TB38 — İstatistikte örtüşen dönemlerin farkı (F10 düzeltme turu; 27.09.2026):**
  Raporlar → İstatistik serbest tarih aralığı alır. Tamamlayıcı gizleme TEK sorgunun
  içindedir; örtüşen iki dönemin (1-19 Eylül ile 1-20 Eylül) farkı, ikinci sorguda gizlenen
  bir sınıf düzeyi hücresini geri hesaplatabilir ("11. sınıftan bir öğrenci 20 Eylül'de 2
  ödünç aldı"); kısa dönemde "Verilen ödünç" ve "Ödünç alan farklı üye" toplamları eşiksizdir.
  **Neden kabul edilebilir:** ekran yalnız yönetici kipindedir ve dışa çıktısı (PDF, Excel)
  yoktur; aynı kişi yönetici kipinde adlı ödünç kayıtlarının kendisini zaten görür (Dolaşım
  Masası, üye ayrıntısı, gecikmiş listesi) — eşik, yönetici karşısında bir gizlilik sınırı
  değil, çıktının kişisiz kalma kuralıdır; konu ekseni hiç yoktur (profil üretilmez).
  Çıktıya giden yıl sonu raporu (E9) ders yılı dönemine bağlıdır, serbest aralık almaz.
  **Seçenek:** dönemi ay/dönem hizasına bağlamak ve farklı üye sayısı k'dan azken toplamları
  da gizlemek — ekran değişikliği gerektirir. **Karar:** kalan risk olarak KABUL EDİLDİ
  (27.09.2026 kullanıcı kararı, tasarım §14.1 F10 ekleri K2 — seçenek (a)); serbest tarih
  aralığı kalır, kod değişmedi.

- **TB39 — Kişiyle bağı koparılan kayıt arşivdeki ıslak imzalı asılla eşleşebilir (F11
  düzeltme turu; tasarım §6.4, §14.1 D-12; 27.09.2026):** saklama süresi sonunda öğretmen
  teslimi ve kayıp/hasar dosyası satırından kişi bağı ve not metni silinir, ama belge no,
  dosya numarası, barkod, kayıt no, tarihler ve bedel kalır. Okul arşivindeki ıslak imzalı E15
  teslim listesi ve E6 tutanağı aynı numarayla kişinin adını taşır; veri sorumlusu satırı
  kendi elindeki bu belgeyle yeniden kişiye bağlayabilir — KVKK 3/1-b'nin "başka verilerle
  eşleştirilerek dahi" ölçütü tam karşılanmaz. **Azaltma (uygulandı):** program satırı artık
  kimseye bağlamaz (kişi dökümü, ilişik, E6/E15 yeniden basımı "Anonimleştirildi" der); aynı
  belge no'nun satırları birlikte koparılır, dosya ile teslim ve ödünç birbirini bekler
  (D-1, D-3); aydınlatma metni, Saklama ekranı ve kılavuz "kişisel veri içermeyen" demez,
  sınırı ve asılların arşiv kuralına tabi olduğunu yazar. **Kapatma seçeneği:** bağ koparılırken
  belge no ve dosya numarası da kişisiz bir sayıyla değiştirilir (göç; E15/E6'nın yeniden
  basımı arşivdeki asılla eşleşmez, `BelgeIzi`'nin arşiv bağı zayıflar). **Karar:** kalan risk
  olarak KABUL EDİLDİ (27.09.2026 kullanıcı kararı, tasarım §14.1 F11 ekleri KB-1 — seçenek (a),
  karar turu KT-1): belge no ve dosya numarası anonimleştirmede kalır; E15/E6'nın yeniden basımı
  ve `BelgeIzi` arşivdeki asılla eşleşmeyi sürdürür, metinler sınırı dürüstçe yazar. Kod
  değişmedi.

- **TB40 — Pardus paketi açık programı kapatmaz (F12 düzeltme turu D-13; tasarım §4.2, §14.1
  F12 ekleri KB-4; 28.09.2026):** Windows kurulumu açık programa kapanma isteği gönderir ve
  program düzenli kapanır (§4.2); `.deb`'in `prerm`'i hiçbir şey yapmaz — program açıkken
  kurulum, güncelleme ya da kaldırma dosyaları çalışan programın altında değiştirir (veritabanı
  `~/.local/share/kutuphane-defteri` altındadır, pakete girmez; risk yarım kalan bir yazma ve
  çalışan programın bozulan dosyalarla sürmesidir). **Azaltma (uygulandı):** `docs/kurulum.md`
  §4.1 "önce **Çık**", kılavuzun Güncelleme bölümü ve protokol §24.12. **KULLANICI KARARI
  (28.09.2026, karar turu KT-4):** beta için belge yeterlidir — seçenek (a). **Kalan —
  KOŞULLU, KARARLI SÜRÜMDEN ÖNCE:** saha kabulünde protokol §24.12'nin gözleminde (program
  AÇIKKEN yeniden kurma) sorun görülürse (b) yapılır: `prerm` çalışan kopyaya tek kopya kanalı
  üzerinden düzenli kapanma isteği gönderip bekler (kök hakla koşar; masa hesabının oturumuna
  ulaşmak ek iştir). Sorun görülmezse bu kalem kabul edilmiş kalan risk olarak kapanır.

- **TB41 — Windows'un taşınabilir sürümünde Ağ Kataloğu kesin kapıyla kapalı değil (F12
  düzeltme turu DT-3; tasarım §5.2, §14.1 F12 ekleri KT-5 madde 5; 29.09.2026):** Pardus'un
  taşınabilir arşivinde katalog `desktop/dagitim.py` ölçütüyle hiçbir yoldan açılmaz (KB-2).
  Windows'ta ayrımı yalnız güvenlik duvarı denetiminin 2. maddesi yapar: varsayılan olarak
  açılmaz, ama Ağ Doktoru'nun "Kuralı ekle/güncelle" düğmesi UAC onayıyla kuralı taşınabilir
  programa yazarsa katalog açılır ve aynı bilgisayardaki kurulu programın aynı adlı kuralını
  ezer. **Azaltma (uygulandı):** belgeler (sözlük, `docs/kurulum.md` §3.3, `docs/ag-kurulumu.md`
  §9, kılavuz, protokol 23.1) bu düğmenin taşınabilir sürümde kullanılmamasını söyler.
  **KULLANICI KARARI (29.09.2026):** beta bu hâlle çıkar; **kararlı sürümden önce** Windows
  ölçütü eklenir (Inno kaldırıcısı `unins000.exe` + HKLM `…_is1` `InstallLocation` eşitliği →
  kurulu) ve saha kabulünde gerçek kurulumla iki yönde sınanır. Beta'ya konmadı, çünkü ölçüt
  yalnız gerçek kurulumla sınanabilir ve yanlış bir tespit kurulu programda da katalogu
  kapatırdı.

- **TB42 — Windows tepsisindeki simge elle çizilmiş 16 px kesimi kullanmıyor (tasarım §14.1
  F12 ekleri L-1 "Sınır" ve LD-3; 29.09.2026):** pystray 0.19.5 Win32'de tek bir PIL
  görüntüsü alır, onu kendisi Pillow'un varsayılan boyutlarıyla geçici bir `.ico`'ya yazar
  ve `LoadImage(…, 0, 0, LR_DEFAULTSIZE | LR_LOADFROMFILE)` ile yükler (`_win32.py::
  _assert_icon_handle`, kaynaktan doğrulandı). `tray.py` ona `.ico`'nun en büyük karesini
  (256) verir; %100 ölçekte yüklenen 32 px kare 256'nın küçültmesidir ve kabuk onu 16'ya
  indirir: tepsideki simge bulanıktır, etiket ve raf kahverengi lekeye döner. Program
  günlerce tepside açık kaldığı için (T9) en sürekli görünen 16 px yüzey budur. Başlık
  çubuğu, görev çubuğu, Başlat ve Gezgin `.ico`'nun kendi karelerini (elle çizilmiş
  16/24/32) kullanır; Linux tepsisi ve penceresi hicolor temasından doğru boyutu alır.
  **Durum:** beta bu hâliyle çıkar (uygulayıcı turu: "beta'da yapılmadı"). **ANA OTURUM
  KARARI (30.09.2026): kararlı sürümden önce (a) yapılır** (tasarım F12 ekleri KT-5 madde 6;
  aynı işte 48 px kesim de elle çizilir — ana çizimden küçültülen 48'de etiket
  kahverengi-gri kalıyor). Seçenekler: (a) `PystrayTray`'de
  `pystray.Icon`'un Win32 alt sınıfında `_assert_icon_handle` ezilir ve depodaki `.ico`
  doğrudan `LoadImage(path, IMAGE_ICON, GetSystemMetrics(SM_CXSMICON),
  GetSystemMetrics(SM_CYSMICON), LR_LOADFROMFILE)` ile yüklenir — elle çizilmiş 16 ve %150'de
  24 kullanılır; pystray sürümü sabit olduğu için iç yöntem de sabittir, ama gerçek Windows'ta
  (DPI farkındalığı dahil) sınanmadan pakete girmez; NOTLAR W13'e saha satırı eklenir; ya da
  (b) kabul edilmiş kalan risk olarak kalır. Gözlem noktası: protokol 3.1 (tepsi simgesi).

## Kapanan

- **TB4 — Logo geçiciydi: kardeş projenin kelebek çizimi (F0 kopyası)** *(kapandı:
  29.09.2026 — KULLANICI KARARI, tasarım §14.1 F12 ekleri L-1)*. Açıkken:
  `packaging/ikonlar/logo_uret.py` kardeş projenin koltuk-karesi kelebeğini üretiyor,
  açıklaması o projenin salon krokisini anlatıyordu; ikon ve logo yer tutucuydu, dosya
  kimlik kalıntısı taramasından muaftı. Kapanış: kullanıcı üç taslaktan A'yı ("Raf ve
  etiket": lacivert karo, rafta kitap sırtları, barkodlu safran sırt etiketi, yaslanan
  kitap) seçti. `logo_uret.py` ana çizimi (1024) ve 16/24/32 px'in elle çizilmiş piksel
  kesimlerini yazar; `ikon_uret.py` 48 ve üstünü ana çizimden türetir, `.ico`'ya her
  boyutu kendi karesiyle koyar (16/24/32 elle çizilmiş) ve dosyayı yeniden açıp denetler.
  Kenar boşluğu bütün boyutlarda tek kuraldır (⌈boyut/32⌉ px, 16 boşluksuz): elle
  çizilmiş kesimler ile ana çizim Windows'un ölçek adımlarında yan yana geçer, eski
  düzende 32 → 48 geçişinde karo küçülüyordu. Kimlik taramasındaki muafiyet kalktı
  (`TEKNIK_BORC_MUAFIYETLERI` boş). Kanıt: `packaging/tests/test_ikonlar.py` (`.ico`
  boyutları ve kareleri, kesimlerin üreticiyle eşitliği, kenar boşluğu, piksel sondası,
  simgenin göründüğü yüzeyler), `test_kimlik_kalintisi.py`. okulapp.org'daki proje görseli
  (`public/kutuphane-defteri.png`) depodaki ana çizimden ikon üreticisiyle türer
  (`ikon_uret.py --site`; site adımı, `docs/site-icerigi.md` §7). Kalan ayrıntı açık kalem
  olarak ayrıca izlenir: Windows tepsisi elle çizilmiş 16'yı kullanmıyor — **TB42**.

- **TB16 — Ayrılmış kişi kayıtları F11'e kadar süresiz duruyordu (F1 eki 7, §6.4)**
  *(kapandı: 27.09.2026 — F11, KULLANICI KARARI 2)*. Açıkken: ayrılış hiçbir kaydı
  silmiyordu (22.09.2026 kararı — ayrılanın iade etmediği kitap olabilir); okuldan
  ayrılmış kişilerin ad, okul no (şifreli) ve sınıf/şube (düz) kayıtları saklama
  taraması gelene dek süresiz kalıyordu. Kapanış: saklama taraması (gün değişimi
  kapısı, `saklama-taramasi`) ayrılmış kişiyi **ayrılıştan 2 yıl sonra** silme adayı
  gösterir (`LibraryPolicy.retention_years_left_person`, 1-10 yıl, varsayılan 2);
  silme Ayarlar → Saklama'dan **yönetici parolasıyla** onaylanan, geri dönüşsüz ve tek
  işlemlik tetikle yapılır, öncesinde `pre-anonim` yedeği alınır. İade edilmemiş
  kaynağı, geri alınmamış teslimi ya da kapanmamış kayıp/hasar dosyası (bedel adımında
  bekleyen dahil) olan kişi aday OLMAZ; tetik her kişi için açık yükümlülüğü yeniden
  sorar. Aydınlatma metni (E13) §6.4 kapsamını aynen yazar. Kanıt:
  `apps/kutuphane/tests/test_saklama.py` (`TestAyrilmisKisi`, `TestAcikYukumluluk`),
  `test_dolasim_belgeleri.py::test_aydinlatma_metni_asgari_unsurlari_tasir`.

- **TB11 — waitress'in kendi hata yanıtları Türkçe değil** *(kapandı:
  24.09.2026 — F5)*. Açıkken: istek uygulamaya hiç ulaşmadan reddedildiğinde
  (bozuk istek satırı 400, büyük başlık 431, büyük gövde 413, uygulama
  istisnası 500) yanıtı waitress üretiyordu: İngilizce düz metin, gövdede
  "(generated by waitress)", CSP yok. Kapanış: `backend/katalog/waitress_hatalari.py`
  waitress'in bu yanıtları ürettiği TEK yolu (`HTTPChannel.error_task_class`)
  alt sınıfla değiştirir; gövde katalogun sabit Türkçe hata sayfasıdır
  (`katalog.hatalar`), başlıklar uygulamanın güvenlik başlıklarıdır. Kanal
  sınıfı SUNUCU ÖRNEĞİNDE değiştirilir (`uygula`) ya da görev sınıfı masaüstü
  sunucusuna verilir (`katalog.app.WAITRESS_HATA_GOREVI`); yönetim sunucusu
  özgün sınıflarla çalışır, küresel yama yoktur. Kanıt:
  `katalog/tests/test_waitress_hatalari.py` (gerçek waitress, ham soket). Kalan
  ayrıntı: başlığı `max_request_header_size`'ı (8 KB) çok aşan bir istekte
  waitress bağlantıyı okunmamış veriyle kapatır; istemci TCP sıfırlaması
  alabilir ve Türkçe sayfayı hiç görmeyebilir — bu bir tarayıcının üretmediği,
  elle kurulmuş bir istektir.
- **TB10 — Linux'ta katalog soketinde `SO_REUSEADDR` yok** *(kapandı: 24.09.2026 —
  F5 kararı)*. Açıkken: Windows'taki `SO_EXCLUSIVEADDRUSE` karşılığı olarak
  Linux'ta seçenek konmamıştı; bağlantıyı sunucu önce kapatınca port ~60 sn
  TIME_WAIT'te kalıyor, katalog hızlı yeniden açılışta "port kullanımda"
  diyebiliyordu. Karar: Linux'ta `SO_REUSEADDR` KONUR. Linux'ta bu seçenek
  Windows'taki gibi port paylaşımı değildir: dinleyen bir soketin adresine
  ikinci bir soket seçenekle de bağlanamaz (çekirdek dinleyen soketle çakışmayı
  her durumda reddeder). Ağ istemcileri gelince sunucunun kapattığı bağlantı
  (`channel_timeout`, `Connection: close`) olağandır; port, IP ya da aç/kapa
  değişikliğinde katalog program kapanmadan yeniden kurulur. Kanıt:
  `desktop/tests/test_katalog_server.py` (sunucunun kapattığı bağlantıdan sonra
  aynı porta yeniden bağlanılır; `SO_REUSEADDR`'lı korsan soket dinleyen porta
  bağlanamaz). Windows'ta TIME_WAIT beklemesi için denetçi portu 5 dakika boyunca
  10 sn arayla kendiliğinden yeniden dener (`katalog_kontrol`, durum
  "bekliyor").
- **TB12 — Windows'ta `0.0.0.0:8765`'e başka süreç bağlanabilir** *(kapandı:
  24.09.2026 — F5)*. Açıkken: katalog 127.0.0.1'de `SO_EXCLUSIVEADDRUSE` ile
  dinlerken aynı porta 0.0.0.0 üzerinden bağlanma başarılı oluyordu; LAN'dan
  gelen trafik o sürece gidebilirdi. Kapanış: katalog artık okul ağı adresinde
  dinler — tüm arayüz kipinde özel kullanımlı joker soket portun bütün
  adreslerini tutar; seçili IP kipinde o IP'ye gelen trafik en belirgin bağa,
  yani kataloğa gider (başka bir sürecin joker bağı yalnız katalogun hizmet
  vermediği adresleri alabilir). Güvenlik duvarı denetimi geçmezse katalog
  hiç dinlemez (loopback'e düşmez). Kanıt: Windows'ta
  `test_windows_tum_arayuzde_ozel_kullanim_tb12_acigini_kapatir`; kalan saha
  kanıtı `packaging/windows/NOTLAR.md` W15.
- **TB13 — Tepsisiz Linux'ta arayüzden çıkış yolu yok** *(kapandı: 24.09.2026 —
  F5)*. Açıkken: tepsi yoksa çarpı pencereyi küçültüyordu; program yalnız
  kanalın `kapat` komutu ve oturum kapanışındaki SIGTERM ile kapanıyordu.
  Kapanış: üst çubukta her durumda görünen "Çık" (`POST app/quit/`; görevli
  kipinde yönetici parolası ister, kilitli ve "yeniden başlat" durumunda
  parolasız) ve "Programı kapatıp yeniden açın" ekranındaki "Programdan çık"
  düğmesi. Kanıt: `backend/apps/okul/tests/test_cikis_ucu.py` (§5.10-18),
  `frontend/src/modules/cikis/CikisDugmesi.test.tsx`.
- **TB14 — Çıkışta açık WAL checkpoint yok** *(kapandı: 24.09.2026 — F5)*.
  Açıkken: düzenli kapanışta `PRAGMA wal_checkpoint(TRUNCATE)` çağrılmıyordu.
  Kapanış: iki sunucu durduktan sonra `desktop/django_bootstrap.py::wal_checkpoint`
  WAL'i ana dosyaya aktarır ve kırpar; okuyucu kalmışsa kısmi kalır ve
  çıkışı durdurmaz (`desktop/tests/test_main_f5.py`). Kurucunun kapatma
  olayında dosyaların tutarlı kaldığının saha kanıtı F12'dedir
  (`packaging/windows/NOTLAR.md` çek-listesi 9-10).
- **TB15 — F1'e devreden F0 kalıntıları** *(kapandı: 22.09.2026 — F1 dalga
  2/3)*. Açıkken: `Personnel.title/branch` modelde ve arayüzde duruyordu
  (tasarım §6.1 V2-01: alınmaz); sihirbazda parola ilk adım değildi;
  `SchoolConfig.app_password_hash`'in `verbose_name`'i "uygulama parolası
  özeti" idi. Kapanış: unvan ve branş modelden, serializer'dan, içe aktarımdan,
  şablondan ve ön yüzden kalktı (göç 0003; `test_models.py`
  `test_unvan_ve_brans_alani_yoktur`); `verbose_name` "yönetici parolası parmak
  izi" oldu (göç 0003); sihirbazın ilk, atlanamaz adımı yönetici parolası ve
  kurtarma anahtarıdır (tasarım §14.1 F1; `KurulumPage`, `setup/complete/`
  kapısı). "Uygulama parolası" metni, "Parolayı kaldır" akışı ve parolasız dal
  F1 dalga 1'de söküldü (§6.3-6).
