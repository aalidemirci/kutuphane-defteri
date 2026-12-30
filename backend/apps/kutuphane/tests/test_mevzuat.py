"""Mevzuat adları ve kural sayıları (`apps/kutuphane/mevzuat.py`) metne ve koda bağlıdır.

Atıfların kendisini (madde var mı, mevzuatın adı yazılmış mı) bütün depoda
`packaging/tests/test_mevzuat_atiflari.py` sınar.
"""

import re
from pathlib import Path

import pytest
from django.core.validators import MaxValueValidator
from django.db.models import PositiveSmallIntegerField

from apps.kutuphane import mevzuat as kaynak
from apps.kutuphane import models, selectors_istatistik
from apps.kutuphane.kunye import offline
from apps.kutuphane.services import policy
from apps.kutuphane.tests.disa_aktarim_ortak import madde, mevzuat

_SAYI_YAZISI = {3: "üç", 5: "beş", 15: "on beş", 10_000: "10.000"}


@pytest.mark.parametrize("kural", kaynak.KURALLAR, ids=lambda k: f"md{k.madde}-{k.deger}")
def test_kural_alintisi_dayandigi_fikrada_birebir_gecer(kural: kaynak.Kural) -> None:
    metin = madde(kaynak.DOSYALAR[kural.mevzuat], kural.madde)
    fikra = re.search(rf"\({kural.fikra}\)(.*?)(?=\({kural.fikra + 1}\)|\Z)", metin)
    assert fikra is not None
    assert kural.alinti in fikra.group(1)
    assert _SAYI_YAZISI[kural.deger] in kural.alinti


def test_kod_sayilari_kuraldan_ayrilmaz() -> None:
    assert policy.LOAN_PERIOD_DAYS == kaynak.ODUNC_SURESI_GUN.deger
    assert selectors_istatistik.MD7_ESIGI == kaynak.KUTUPHANECI_ESIGI.deger
    assert selectors_istatistik.MD7_1_METNI == kaynak.KUTUPHANECI_ESIGI.alinti
    assert models.TMY_COMMISSION_MIN_MEMBERS == kaynak.HURDA_KOMISYONU_EN_AZ.deger
    assert models.STOCKTAKE_COMMITTEE_MIN_MEMBERS == kaynak.SAYIM_KURULU_EN_AZ.deger
    for alan, kural in (
        ("max_loans_student", kaynak.OGRENCI_ODUNC_SINIRI),
        ("max_loans_teacher", kaynak.OGRETMEN_ODUNC_SINIRI),
    ):
        model_alani = models.LibraryPolicy._meta.get_field(alan)
        assert isinstance(model_alani, PositiveSmallIntegerField)
        sinirlar = [
            d.limit_value for d in model_alani.validators if isinstance(d, MaxValueValidator)
        ]
        assert kural.deger in sinirlar, alan


def test_adlar_metnin_adiyla_ve_on_yuzle_birebir() -> None:
    for ad, dosya in kaynak.DOSYALAR.items():
        assert f'mevzuat-adi: "{ad}"' in mevzuat(dosya)
    assert offline.YONERGE_ADI == kaynak.YONERGE

    yerel = Path(__file__).resolve().parents[4]
    for kok in (yerel, Path("/repo")):
        yol = kok / "frontend" / "src" / "lib" / "mevzuat.ts"
        if yol.is_file():
            break
    else:
        raise AssertionError("frontend/src/lib/mevzuat.ts bulunamadı.")
    on_yuz = dict(re.findall(r'export const (\w+) = "([^"]+)";', yol.read_text(encoding="utf-8")))
    assert on_yuz == {"YONERGE": kaynak.YONERGE, "YONETMELIK": kaynak.YONETMELIK}
