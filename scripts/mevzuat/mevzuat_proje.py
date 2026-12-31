"""Mevzuat denetçisinin PROJEYE ÖZEL ayarları (Kütüphane Defteri).

Aynı klasördeki `mevzuat_atif.py`, `mevzuat_kutugu.py`, `mevzuat_esitle.py` ve
`mevzuat_adlari.json` ÇEKİRDEKTİR: evrakmotoru deposundan aynen alınır, burada
değiştirilmez. Projeye özel her şey yalnız bu dosyadadır.
"""

import os

KOK = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
MEVZUAT = os.path.join(KOK, "docs", "mevzuat")
UZANTI = (".py", ".ts", ".tsx", ".html", ".md", ".txt")

ATLA = {
    ".git",
    ".claude",
    "node_modules",
    "dist",
    "THIRD_PARTY_LICENSES",
    # Göç dosyaları models.py'nin donmuş kopyasıdır; geriye dönük yazılmaz.
    "migrations",
    # Keşif ve denetim raporları tarihî kayıttır.
    "docs/kesif/",
    # Çekirdeğin kendi açıklamaları örnek atıf taşır.
    "scripts/mevzuat/",
}

KUTUPHANE = "meb-okul-kutuphaneleri-yonetmeligi.md"
YONERGE = "meb-bilgi-ve-sistem-guvenligi-yonergesi.md"

# Yorum ve iç belgelerin kısa adı (docs/mevzuat/BENIOKU.md §3) + ön yüzün ad sabitleri
# (`frontend/src/lib/mevzuat.ts`; JSX'te `${YONETMELIK}, md. 18/1` diye geçer).
KISALTMA = {
    "Yön.": KUTUPHANE,
    "BSG Yönergesi": YONERGE,
    "BSG Yönergesindeki": YONERGE,
    "FSEK": "5846-fikir-ve-sanat-eserleri-kanunu.md",  # metni yok: denetçi UYARI verir
    "YONETMELIK}": KUTUPHANE,
    "YONERGE}": YONERGE,
}

# Adsız atfın tek mevzuata ait olduğu dosyalar. Başka mevzuatı da anan dosya buraya girmez.
VARSAYILAN = [
    # Bütün maddeleri tek başlığın ("… Yönergesi") altında sayan belge ve testi.
    ("backend/templates/documents/ag_hizmeti_bilgi_notu.html", YONERGE),
    ("backend/apps/kutuphane/tests/test_ag_belgeleri.py", YONERGE),
    # Alan açıklamaları göç durumunun parçasıdır (metin değişirse yeni göç doğar); kalan
    # adsızların hepsi Kütüphaneler Yönetmeliğidir, TMY atıfları adıyla yazılıdır.
    ("backend/apps/kutuphane/models.py", KUTUPHANE),
]

# Kanonikte (evrakmotoru/mevzuat) bulunmayan metinler: {dosya: gerekçe ve kaynak}.
YEREL = {
    "meb-okul-kutuphaneleri-yonetmeligi-uygulama-kilavuzu.md": (
        "MEB, Ankara 2025; bağlayıcı olmayan kılavuz, kaynak PDF künyesinde"
    ),
}

# Mevzuat olmayan metinler: yazılım lisanslarının maddeleri mevzuat atfı sayılmaz.
IC = ["LGPL-2.1", "LGPL-3.0", "LGPL-3.0 bileşenlerinde", "GPL-3.0"]
