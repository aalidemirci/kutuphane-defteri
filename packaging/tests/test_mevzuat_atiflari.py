"""Depodaki mevzuat atıfları `docs/mevzuat/` metinleriyle tutar (CLAUDE.md §2-13).

Denetçi `scripts/mevzuat/`'tadır (çekirdek evrakmotoru'dan aynen alınır; projeye özel
ayar yalnız `mevzuat_proje.py`). Bu test ona üç şey ekler:

* **git gerekmez:** dosyalar diskten gezilir (kapı kabında git yoktur);
* **kısa yazım da sınanır:** çekirdek "TMY 32/3" yazımını atıf saymaz, araya "md."
  konarak okutulur;
* **satır ortasından bölünen ad birleştirilir:** biçimleyici "Taşınır Mal⏎Yönetmeliği"
  diye bölünce çekirdek adı göremez.

Hata verirse atıf düzeltilir; susturmak için `VARSAYILAN` ya da `ISTISNA` eklenmez.
"""

from __future__ import annotations

import os
import re
import sys
from collections.abc import Iterator
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
from typing import Any

import pytest

KOK = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(KOK / "scripts" / "mevzuat"))

import mevzuat_atif as MA  # noqa: E402
import mevzuat_kutugu as KT  # noqa: E402
import mevzuat_proje as MP  # noqa: E402

#: Adın ikinci yarısı satır başına düşmüşse önceki satıra bağlanır.
_BOLUNEN_AD = re.compile(
    r"(?<=\w)(\.?)[ \t]*\r?\n[ \t]*(?:#:?|//|\*)?[ \t]*"
    r"(?=(?:Mal Yönetmeliği|Yönetmeliği|Yönergesi|Kanunu|Tebliği|Yön\. [Mm]d\.|[Mm]d\.) )"
)
#: "TMY 32/3", "Yönergesi 11/18": mevzuat adı + madde/fıkra, "md." yazılmamış.
_KISA_YAZIM = re.compile(
    r"(?<!\w)(TMY|KVKK|TBK|Yön\.|Yönergesi|Yönetmeliği|\{YONERGE_ADI\}) (?=\d{1,3}/\d)"
)
#: Metni depoda olmayan mevzuat: UYARI kalır (docs/mevzuat/BENIOKU.md).
_METNI_OLMAYAN = {"5846-fikir-ve-sanat-eserleri-kanunu.md"}


def _metni_hazirla(metin: str) -> str:
    metin = _BOLUNEN_AD.sub(r"\1 ", metin)
    metin = metin.replace("{YONERGE_ADI}", "Bilgi ve Sistem Güvenliği Yönergesi")
    return _KISA_YAZIM.sub(r"\1 md. ", metin)


def _belge_metni(yol: str) -> list[str]:
    metin = Path(yol).read_text(encoding="utf-8", errors="replace")
    paragraflar: list[str] = MA.kod_metni(_metni_hazirla(metin))
    return paragraflar


def _denetle(yol: str) -> dict[str, Any]:
    MA.belge_metni = _belge_metni
    sonuc: dict[str, Any] = MA.denetle(yol)
    return sonuc


def _belgeler() -> Iterator[str]:
    for klasor, altlar, dosyalar in os.walk(KOK):
        goreli = Path(klasor).relative_to(KOK).as_posix()
        altlar[:] = [
            a
            for a in altlar
            if a not in MA.ATLA and not a.startswith(".") and not a.endswith("_cache")
        ]
        for dosya in dosyalar:
            yol = dosya if goreli == "." else f"{goreli}/{dosya}"
            if MA._kapsamda(yol):
                yield str(KOK / yol)


def _test_mi(yol: str) -> bool:
    return bool(re.search(r"(^|/)tests/|\.test\.tsx?$|/testVerileri\.ts$", yol))


def _adsiz_kalabilir(bulgu: dict[str, Any]) -> bool:
    """Hükmün birebir alıntısı ve göç durumuna yazılı seçenek etiketi değiştirilemez."""
    no = re.escape(bulgu["atif"].split("/")[0])
    alinti = re.search(rf"\b{no} ?(?:uncu|üncü|nci|ncı|inci|ıncı) madde", bulgu["baglam"])
    # models.WeedingCriterion.PROHIBITED: etiket değişirse yeni göç doğar.
    etiket = "bulundurulamaz (Md. 10/4)" in bulgu["baglam"]
    return bool(alinti or etiket)


@pytest.fixture(scope="module")
def sonuclar() -> list[dict[str, Any]]:
    with ProcessPoolExecutor(max_workers=2) as havuz:
        return list(havuz.map(_denetle, sorted(_belgeler()), chunksize=40))


def _bulgular(sonuclar: list[dict[str, Any]], *duzeyler: str) -> list[tuple[str, dict[str, Any]]]:
    return [
        (s["yol"], b)
        for s in sonuclar
        for b in s["bulgu"]
        if b["duzey"] in duzeyler and b["kaynak"] not in {f"?{d}" for d in _METNI_OLMAYAN}
    ]


def _dok(bulgular: list[tuple[str, dict[str, Any]]]) -> str:
    return "\n".join(
        f"{yol}: [{b['duzey']}] {b['atif']} — {b['ileti']} · …{b['baglam'][-160:]}"
        for yol, b in bulgular
    )


def test_depoda_hatali_atif_yok(sonuclar: list[dict[str, Any]]) -> None:
    assert sum(s["tamam"] for s in sonuclar) > 1000, "Denetçi belgeleri görmüyor."
    hatali = _bulgular(sonuclar, "HATA")
    assert not hatali, _dok(hatali)


def test_atifta_mevzuatin_adi_yazilidir(sonuclar: list[dict[str, Any]]) -> None:
    """Test dosyaları dışında adsız ya da şüpheli atıf kalmaz (iki istisna `_adsiz_kalabilir`)."""
    adsiz = [
        (yol, b)
        for yol, b in _bulgular(sonuclar, "ADSIZ", "UYARI")
        if not _test_mi(yol) and not _adsiz_kalabilir(b)
    ]
    assert not adsiz, _dok(adsiz)


@pytest.mark.parametrize(
    ("kalip", "no", "duzey"),
    [
        ("Süre sınırı (Okul Kütüphaneleri Yönetmeliği Md. {}).", "99", "HATA"),
        ("Durdurma (TMY {}) seçilir.", "32/19", "HATA"),
        ("Sayım (Taşınır Mal\n        Yönetmeliği md. {}) yapılır.", "32/19", "HATA"),
        ("Durdurma (Md. {}) seçilir.", "32/3", "ADSIZ"),
        ("Durdurma (TMY {}) seçilir.", "32/3", ""),
    ],
)
def test_denetci_kasitli_hatayi_yakalar(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, kalip: str, no: str, duzey: str
) -> None:
    yol = tmp_path / "ornek.md"
    yol.write_text(kalip.format(no), encoding="utf-8")
    monkeypatch.setattr(MA, "belge_metni", _belge_metni)
    monkeypatch.setattr(MA, "PROJE", str(tmp_path))
    bulgular = MA.denetle(str(yol))["bulgu"]
    assert {b["duzey"] for b in bulgular} == ({duzey} if duzey else set())


def test_korpus_okunur() -> None:
    adlar = {p.name for p in Path(KT.MEVZUAT).glob("*.md")} - {"BENIOKU.md"}
    assert len(adlar) >= 8
    yerel = set(MP.YEREL)
    assert yerel <= adlar
    for dosya in adlar - yerel:
        assert MA.yukle(dosya).maddeler, f"{dosya}: madde okunamadı."
    assert {d for _, d in MP.VARSAYILAN} <= adlar
