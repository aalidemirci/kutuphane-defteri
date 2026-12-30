"""Mevzuat adlarının ve kural sayılarının TEK KAYNAĞI (CLAUDE.md §2-13).

Kural sayısı (süre, sınır, eşik) burada hükmün **birebir alıntısı** ve atfıyla birlikte
durur; kullanan modüller sayıyı buradan alır. `tests/test_mevzuat.py` her alıntının
`docs/mevzuat/`'taki o maddede geçtiğini, sayının alıntıyla ve model sınırlarıyla aynı
olduğunu ve adların metnin `mevzuat-adi`'siyle ve ön yüzün `lib/mevzuat.ts`'iyle birebir
olduğunu sınar. Hüküm değişince önce metin yenilenir, sonra burası.

Bu modül Django'ya ve başka modüle bağlı değildir. Metinlerdeki bütün atıfları (madde var
mı, adı yazılmış mı) `scripts/mevzuat/` denetler; adların yazımı `docs/sozluk.md` §3'tedir.
"""

from __future__ import annotations

from typing import Final, NamedTuple

YONETMELIK: Final = "Millî Eğitim Bakanlığı Okul Kütüphaneleri Yönetmeliği"
YONERGE: Final = "Millî Eğitim Bakanlığı Bilgi ve Sistem Güvenliği Yönergesi"
TASINIR_MAL_YONETMELIGI: Final = "Taşınır Mal Yönetmeliği"

#: Ad → `docs/mevzuat/` dosyası.
DOSYALAR: Final[dict[str, str]] = {
    YONETMELIK: "meb-okul-kutuphaneleri-yonetmeligi.md",
    YONERGE: "meb-bilgi-ve-sistem-guvenligi-yonergesi.md",
    TASINIR_MAL_YONETMELIGI: "tasinir-mal-yonetmeligi.md",
}


class Kural(NamedTuple):
    """Mevzuattan gelen bir sayı, dayanağı ve hükmün sayıyı söyleyen parçası (birebir)."""

    deger: int
    mevzuat: str
    madde: int
    fikra: int
    alinti: str


ODUNC_SURESI_GUN: Final = Kural(
    15, YONETMELIK, 18, 1, "Bir kitabı ödünç alma süresi on beş gündür."
)
OGRENCI_ODUNC_SINIRI: Final = Kural(3, YONETMELIK, 18, 1, "Öğrencilere bir defasında en fazla üç")
OGRETMEN_ODUNC_SINIRI: Final = Kural(
    5, YONETMELIK, 18, 1, "öğretmenlere en fazla beş kitap ödünç verilebilir."
)
KUTUPHANECI_ESIGI: Final = Kural(
    10_000,
    YONETMELIK,
    7,
    1,
    "Kitap sayısı 10.000’i aşan okul kütüphanelerine bir kütüphaneci atanır.",
)
HURDA_KOMISYONU_EN_AZ: Final = Kural(
    3,
    TASINIR_MAL_YONETMELIGI,
    28,
    1,
    "harcama yetkilisinin belirleyeceği en az üç kişiden oluşan komisyon",
)
SAYIM_KURULU_EN_AZ: Final = Kural(
    3, TASINIR_MAL_YONETMELIGI, 32, 2, "en az üç kişiden oluşturulan sayım kurulu"
)

KURALLAR: Final[tuple[Kural, ...]] = (
    ODUNC_SURESI_GUN,
    OGRENCI_ODUNC_SINIRI,
    OGRETMEN_ODUNC_SINIRI,
    KUTUPHANECI_ESIGI,
    HURDA_KOMISYONU_EN_AZ,
    SAYIM_KURULU_EN_AZ,
)
