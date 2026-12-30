"""Windows fontconfig ayarı (`rthook_kd.setup_fontconfig`) — ASCII yol sözleşmesi.

30.12.2026: UCRT64 fontconfig'i Türkçe harfli yolu açamaz; yazı tipi bulunamayınca
Pango ilk PDF'te süreci kapatır (kardeş uygulamada görülen saha çöküşü).
Derleme makinesinin yolu ASCII olduğundan kapılar bunu göstermez. Kanca saf Python
olduğu için yol seçimi Linux'ta da sınanır; gerçek ikilinin karşılığı
`packaging/windows/build.ps1`deki Türkçe harfli klasör koşusudur.
"""

from __future__ import annotations

import importlib.util
import os
from pathlib import Path
from types import ModuleType
from xml.etree import ElementTree

import pytest

KANCA = Path(__file__).resolve().parent.parent / "pyinstaller" / "rthook_kd.py"
ORTAM = ("FONTCONFIG_FILE", "FONTCONFIG_PATH", "KD_RTHOOK_UYARI", "KD_FRONTEND_DIR")


@pytest.fixture
def kanca(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> ModuleType:
    for ad in ORTAM:
        # setenv + delenv: kancanın yazdığı değer test sonunda geri alınsın.
        monkeypatch.setenv(ad, "")
        monkeypatch.delenv(ad)
    monkeypatch.setenv("PROGRAMDATA", str(tmp_path / "ProgramData"))
    monkeypatch.setenv("PUBLIC", str(tmp_path / "Public"))
    spec = importlib.util.spec_from_file_location("rthook_kd_test", KANCA)
    assert spec is not None and spec.loader is not None
    modul = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modul)
    monkeypatch.delenv("KD_RTHOOK_UYARI", raising=False)
    return modul


def _paket(kok: Path) -> Path:
    (kok / "fonts").mkdir(parents=True)
    (kok / "fonts" / "DejaVuSans.ttf").write_bytes(b"yazi tipi")
    sablon = KANCA.with_name("fonts.conf.tmpl").read_text(encoding="utf-8")
    (kok / "fonts.conf.tmpl").write_text(sablon, encoding="utf-8")
    return kok


def _yollar(ayar: Path) -> tuple[Path, Path]:
    agac = ElementTree.parse(ayar)  # noqa: S314 — dosyayı test kendisi üretti
    return Path(str(agac.findtext("dir"))), Path(str(agac.findtext("cachedir")))


def test_ascii_yolda_yazi_tipleri_kopyalanmaz(kanca: ModuleType, tmp_path: Path) -> None:
    paket = _paket(tmp_path / "Paket")

    ayar = kanca.setup_fontconfig(paket, tmp_path / "cache")

    assert ayar == tmp_path / "cache" / "fonts.conf"
    assert _yollar(ayar) == (paket / "fonts", tmp_path / "cache" / "fontconfig")
    assert not (tmp_path / "cache" / "fonts").exists()


@pytest.mark.parametrize(
    ("veri", "beklenen"),
    [("cache", "cache"), ("Işık Öğretmen", "ProgramData/KutuphaneDefteri/cache")],
)
def test_turkce_harfli_kurulumda_butun_yollar_ascii(
    kanca: ModuleType, tmp_path: Path, veri: str, beklenen: str
) -> None:
    paket = _paket(tmp_path / "Kütüphane Defteri")

    ayar = kanca.setup_fontconfig(paket, tmp_path / veri)

    assert ayar == tmp_path / beklenen / "fonts.conf"
    yazi_tipleri, onbellek = _yollar(ayar)
    assert (yazi_tipleri / "DejaVuSans.ttf").read_bytes() == b"yazi tipi"
    assert onbellek.is_dir()
    for yol in (ayar, yazi_tipleri, onbellek, Path(os.environ["FONTCONFIG_FILE"])):
        assert str(yol).isascii()
    assert "KD_RTHOOK_UYARI" not in os.environ


def test_guncellemede_degisen_yazi_tipi_yenilenir(kanca: ModuleType, tmp_path: Path) -> None:
    paket = _paket(tmp_path / "Kütüphane Defteri")
    kanca.setup_fontconfig(paket, tmp_path / "cache")
    (paket / "fonts" / "DejaVuSans.ttf").write_bytes(b"yeni surum")

    kanca.setup_fontconfig(paket, tmp_path / "cache")

    kopya = tmp_path / "cache" / "fonts"
    assert [yol.name for yol in kopya.iterdir()] == ["DejaVuSans.ttf"]
    assert (kopya / "DejaVuSans.ttf").read_bytes() == b"yeni surum"


def test_ascii_klasor_yoksa_uyari_birakir(
    kanca: ModuleType, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("PROGRAMDATA", str(tmp_path / "Işık"))
    monkeypatch.setenv("PUBLIC", str(tmp_path / "Işık"))
    paket = _paket(tmp_path / "Kütüphane Defteri")

    assert kanca.setup_fontconfig(paket, tmp_path / "Işık") is None
    assert "FONTCONFIG_FILE" not in os.environ
    assert "bulunamadı" in os.environ["KD_RTHOOK_UYARI"]
