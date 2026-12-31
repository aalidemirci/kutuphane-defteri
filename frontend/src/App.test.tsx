// Kabuk + yönlendirme testi (DD App.test.tsx kalıbından).
// Pinlenen davranışlar: (1) kurulum kapısı — `setup_completed=false` iken her rota
// sihirbaza düşer, `true` iken Genel Bakış açılır, durum okunamazsa kapı FAIL-OPEN;
// (2) kabuk gezinmesi (Genel Bakış/Kişiler/Ayarlar/Kılavuz + Hakkında) ve
// kopyalanmayan modüllerin bağlantı ve rotalarının iskelete sızmaması;
// (3) açılışta güncelleme denetimi YOK — kabuk açılırken `/updates/` isteği
// çıkmaz (tasarım T11); (4) M3 token bütünlüğü — kaynakta kullanılan
// şekil/opaklık sınıflarının Tailwind çıktısında gerçekten üretildiği (DD F4-D5
// bulgu 14/15 dersi); (5) kip (tasarım §4.4) — yönetici kipinde üst çubukta kip
// göstergesi, görevli kipinde rotaların yerine görevli ekranı ve gezinmesiz
// kabuk; kip okunamazsa FAIL-OPEN.

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import postcss from "postcss";
import { MemoryRouter } from "react-router-dom";
import tailwindcss from "tailwindcss";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MockInstance } from "vitest";

import { ConfirmProvider } from "./ui/ConfirmProvider";
import { SnackbarProvider } from "./ui/SnackbarProvider";
import type { SetupStatus } from "./modules/okul/api";
import { KURULU_DURUM } from "./test/kurulumDurumu";
import { politika } from "./test/kutuphaneVerileri";

const okulApiMock = vi.hoisted(() => ({
  getSetupStatus: vi.fn(),
  getSchoolConfig: vi.fn(),
  updateSchoolConfig: vi.fn(),
  completeSetup: vi.fn(),
  getGradeLevels: vi.fn(),
  listSchoolYears: vi.fn(),
  listSchoolTerms: vi.fn(),
  listStudents: vi.fn(),
  listPersonnel: vi.fn(),
  listClassSections: vi.fn(),
  listHolidays: vi.fn(),
  markRoadmapItem: vi.fn(),
  setRoadmapHidden: vi.fn(),
  // Genel Bakış'taki "Ayrılış Havuzu" kartı yalnız sayıları okur.
  getLeavePoolSummary: vi.fn(),
}));

vi.mock("./modules/okul/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./modules/okul/api")>();
  return { ...actual, okulApi: okulApiMock };
});

const kipApiMock = vi.hoisted(() => ({
  durum: vi.fn(),
  gorevliyeGec: vi.fn(),
  yoneticiyeGec: vi.fn(),
  kilitle: vi.fn(),
}));

vi.mock("./modules/kip/api", () => ({ kipApi: kipApiMock }));

// Katalog ekranları (F2) kendi uçlarına gider; burada yalnız rota ve başlık
// kablolaması sınanır, davranışları modules/kutuphane testlerindedir.
const kutuphaneApiMock = vi.hoisted(() => ({
  catalogTemplate: vi.fn(),
  listWorks: vi.fn(),
  listCopies: vi.fn(),
  listSections: vi.fn(),
  listAcquisitions: vi.fn(),
  listCommissionDecisions: vi.fn(),
  listDonationIntakes: vi.fn(),
  getWork: vi.fn(),
  getPolicy: vi.fn(),
  // F3 ekranları: içe aktarma geçmişi ve köprünün komut metni.
  aktarimGecmisi: vi.fn(),
  kopruKomutu: vi.fn(),
}));

vi.mock("./modules/kutuphane/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./modules/kutuphane/api")>();
  return { ...actual, kutuphaneApi: { ...actual.kutuphaneApi, ...kutuphaneApiMock } };
});

// Teslimler ve Kayıp ve Hasar (F7) kendi uçlarına gider; burada yalnız rota ve başlık.
const teslimApiMock = vi.hoisted(() => ({ listele: vi.fn() }));
vi.mock("./modules/teslim/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./modules/teslim/api")>();
  return { ...actual, teslimApi: { ...actual.teslimApi, ...teslimApiMock } };
});
const kayipApiMock = vi.hoisted(() => ({ listele: vi.fn() }));
vi.mock("./modules/kayip/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./modules/kayip/api")>();
  return { ...actual, kayipApi: { ...actual.kayipApi, ...kayipApiMock } };
});

// İlişik ve yıl akışları (F7) kendi uçlarına gider; burada yalnız rota ve başlık.
const yilApiMock = vi.hoisted(() => ({
  akislar: vi.fn(),
  ilisikListesi: vi.fn(),
  sinifKitapliklari: vi.fn(),
}));
vi.mock("./modules/yil/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./modules/yil/api")>();
  return { ...actual, yilApi: { ...actual.yilApi, ...yilApiMock } };
});

// Ayıklama, Nadir Eserler ve Yıl Sonu Raporu (F8) kendi uçlarına gider; burada yalnız rota
// ve başlık.
const ayiklamaApiMock = vi.hoisted(() => ({
  teklifler: vi.fn(),
  listeler: vi.fn(),
  raporlar: vi.fn(),
}));
vi.mock("./modules/ayiklama/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./modules/ayiklama/api")>();
  return { ...actual, ayiklamaApi: { ...actual.ayiklamaApi, ...ayiklamaApiMock } };
});

// Sayım (F9) kendi uçlarına gider; burada yalnız rota ve başlık. Genel Bakış'ın sayım kartı
// durum beklemede kaldığı için çizilmez.
const sayimApiMock = vi.hoisted(() => ({ durum: vi.fn(), sayimlar: vi.fn() }));
vi.mock("./modules/sayim/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./modules/sayim/api")>();
  return { ...actual, sayimApi: { ...actual.sayimApi, ...sayimApiMock } };
});

// Raporlar (F10) kendi uçlarına gider; burada yalnız rota ve başlık. Genel Bakış'ın Yön. Md. 7/1 ve
// çok okunanlar kartları özet beklemede kaldığı için çizilmez.
const raporlarApiMock = vi.hoisted(() => ({ istatistik: vi.fn(), pano: vi.fn() }));
vi.mock("./modules/raporlar/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./modules/raporlar/api")>();
  return { ...actual, raporlarApi: { ...actual.raporlarApi, ...raporlarApiMock } };
});

// Ağ Doktoru (F5) kendi uçlarına gider; burada yalnız rota ve başlık kablolaması.
const agKataloguApiMock = vi.hoisted(() => ({
  durum: vi.fn(),
  ayar: vi.fn(),
  arayuzler: vi.fn(),
}));

vi.mock("./modules/agkatalogu/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./modules/agkatalogu/api")>();
  return { ...actual, agKataloguApi: { ...actual.agKataloguApi, ...agKataloguApiMock } };
});

import App from "./App";
import { denetimSonucunuYayinla } from "./modules/guncelleme/denetimOlayi";
import type { KipOzeti } from "./modules/kip/api";

const YONETICI_KIPI: KipOzeti = {
  durum: "yonetici",
  bosta_kalan_sn: 180,
  mutlak_kalan_sn: 1800,
  bosta_dk: 3,
  mutlak_dk: 30,
};

const GOREVLI_KIPI: KipOzeti = {
  ...YONETICI_KIPI,
  durum: "gorevli",
  bosta_kalan_sn: null,
  mutlak_kalan_sn: null,
};

const KURULU: SetupStatus = {
  ...KURULU_DURUM,
  student_count: 482,
  personnel_count: 37,
  class_section_count: 18,
};

// Parola kurulu ama okul ve takvim adımları eksik (kurulum tamamlanmamış).
const KURULMAMIS: SetupStatus = {
  ...KURULU,
  setup_completed: false,
  school_name: "",
  school_info_complete: false,
  has_active_school_year: false,
  active_school_year: null,
  missing_steps: ["school", "calendar"],
  student_count: 0,
  personnel_count: 0,
};

/** main.tsx ile aynı sağlayıcı zinciri — sayfalar react-query, snackbar ve confirm
 *  bekliyor. Her ekran taze önbellekle açılır; başarısız sorgu yeniden denenmez. */
function ekranaBas(yol = "/") {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[yol]}>
        <SnackbarProvider>
          <ConfirmProvider>
            <App />
          </ConfirmProvider>
        </SnackbarProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/**
 * Kabuğun üst çubuğu. Testing Library her `<header>`i "banner" sayar (sayfa
 * içi `<header>` için ARIA istisnasını uygulamaz); kabuğunki DOM'da İLKİDİR.
 */
function ustCubuk(): HTMLElement {
  return screen.getAllByRole("banner")[0];
}

beforeEach(() => {
  vi.clearAllMocks();
  okulApiMock.getSetupStatus.mockResolvedValue(KURULU);
  okulApiMock.getSchoolConfig.mockResolvedValue({
    school_name: "Örnek Anadolu Lisesi",
    province: "İstanbul",
    district: "Örnek",
    principal_name: "",
    has_prep_class: false,
    kademe: "ORTAOGRETIM",
    kisa_ad: "Örnek AL",
    demirbas_onayi: true,
    demirbas_no: "",
    setup_completed: true,
  });
  okulApiMock.getGradeLevels.mockResolvedValue({
    levels: [
      { value: 9, label: "9" },
      { value: 10, label: "10" },
    ],
    prep_enabled: false,
  });
  okulApiMock.listSchoolYears.mockResolvedValue([]);
  okulApiMock.listSchoolTerms.mockResolvedValue([]);
  okulApiMock.listClassSections.mockResolvedValue([]);
  okulApiMock.listHolidays.mockResolvedValue([]);
  const bosSayfa = { count: 0, next: null, previous: null, results: [] };
  okulApiMock.listStudents.mockResolvedValue(bosSayfa);
  okulApiMock.listPersonnel.mockResolvedValue(bosSayfa);
  okulApiMock.getLeavePoolSummary.mockResolvedValue({ student_count: 0, personnel_count: 0 });
  kipApiMock.durum.mockResolvedValue(YONETICI_KIPI);
  agKataloguApiMock.durum.mockResolvedValue({
    masaustu: false,
    platform: "linux",
    katalog: null,
    qr: null,
    sayaclar: { bugun: {}, son_hata: null },
  });
  agKataloguApiMock.ayar.mockReturnValue(new Promise(() => undefined));
  // F7 İ kolu: yıl akışı özeti beklemede kalır (Genel Bakış kartı çizilmez, akış
  // sayfaları iskelet gösterir); ilişik listesi ve sınıf kitaplıkları boştur.
  yilApiMock.akislar.mockReturnValue(new Promise(() => undefined));
  sayimApiMock.durum.mockReturnValue(new Promise(() => undefined));
  raporlarApiMock.istatistik.mockReturnValue(new Promise(() => undefined));
  raporlarApiMock.pano.mockReturnValue(new Promise(() => undefined));
  yilApiMock.ilisikListesi.mockResolvedValue(bosSayfa);
  yilApiMock.sinifKitapliklari.mockResolvedValue([]);
  for (const liste of [
    kutuphaneApiMock.listWorks,
    kutuphaneApiMock.listCopies,
    kutuphaneApiMock.listSections,
    kutuphaneApiMock.listAcquisitions,
    kutuphaneApiMock.listCommissionDecisions,
    kutuphaneApiMock.listDonationIntakes,
    kutuphaneApiMock.aktarimGecmisi,
    teslimApiMock.listele,
    kayipApiMock.listele,
    ayiklamaApiMock.teklifler,
    ayiklamaApiMock.listeler,
    ayiklamaApiMock.raporlar,
    sayimApiMock.sayimlar,
  ]) {
    liste.mockResolvedValue(bosSayfa);
  }
  kutuphaneApiMock.getPolicy.mockResolvedValue(politika());
  kutuphaneApiMock.kopruKomutu.mockResolvedValue({
    schema_version: "v1",
    prompt: "komut",
    notes: [],
  });
  kutuphaneApiMock.getWork.mockResolvedValue({
    id: 3,
    title: "Kayıp Çiçekler",
    authors: "",
    translator: "",
    edition: "",
    publisher: "",
    publish_year: null,
    isbn: "",
    isbn13: "",
    isbn_warning: "",
    subjects: "",
    classification_code: "",
    classification_source: "MANUAL",
    classification_source_display: "Elle girildi",
    call_number: "",
    resource_type: "BOOK",
    resource_type_display: "Kitap",
    language: "",
    section: null,
    section_name: null,
    is_digital: false,
    copy_count: 0,
    available_copy_count: 0,
    created_at: "2026-09-21T09:00:00+03:00",
  });
});

describe("App — kip (görevli / yönetici)", () => {
  it("yönetici kipinde üst çubukta kip göstergesi durur, sayfalar açılır", async () => {
    ekranaBas("/");
    expect(await screen.findByRole("heading", { name: "Genel Bakış" })).toBeInTheDocument();
    const cubuk = ustCubuk();
    expect(await within(cubuk).findByText("Yönetici kipi")).toBeInTheDocument();
    expect(within(cubuk).getByRole("button", { name: "Görevli kipine geç" })).toBeInTheDocument();
    expect(within(cubuk).getByRole("button", { name: "Kilitle" })).toBeInTheDocument();
    expect(kipApiMock.durum).toHaveBeenCalledWith(false);
  });

  it("görevli kipinde rotaların yerine görevli ekranı durur ve gezinme boşalır", async () => {
    kipApiMock.durum.mockResolvedValue(GOREVLI_KIPI);
    ekranaBas("/kisiler");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Görevli Kipi" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Kişiler" })).not.toBeInTheDocument();
    expect(within(ustCubuk()).getByText("Görevli Kipi")).toBeInTheDocument();
    const gezinme = screen.getByRole("navigation", { name: "Ana gezinme" });
    expect(within(gezinme).queryAllByRole("link")).toHaveLength(0);
    expect(screen.queryByRole("link", { name: "Hakkında ve Lisans" })).not.toBeInTheDocument();
    expect(
      within(ustCubuk()).getByRole("button", { name: "Yönetici kipine geç" }),
    ).toBeInTheDocument();
  });

  it("Görevli kipine geç düğmesi ekranı görevli ekranına çevirir", async () => {
    const user = userEvent.setup();
    kipApiMock.gorevliyeGec.mockResolvedValue(GOREVLI_KIPI);
    ekranaBas("/");
    await screen.findByRole("heading", { name: "Genel Bakış" });

    await user.click(await within(ustCubuk()).findByRole("button", { name: "Görevli kipine geç" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Görevli Kipi" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Genel Bakış" })).not.toBeInTheDocument();
  });

  it("güncelleme bandı görevli kipinde görünmez (indirme yönetici işidir)", async () => {
    const user = userEvent.setup();
    kipApiMock.gorevliyeGec.mockResolvedValue(GOREVLI_KIPI);
    ekranaBas("/");
    await screen.findByRole("heading", { name: "Genel Bakış" });

    // Yönetici Ayarlar → Güncelleme'de elle denetledi ve yeni sürüm bulundu.
    act(() =>
      denetimSonucunuYayinla({
        current_version: "2026.9.0",
        latest_version: "2026.10.0",
        update_available: true,
        release_name: "",
        published_at: "",
        release_url: "",
        platform: "windows",
        can_download: true,
        installer_name: "kurulum.exe",
        installer_size: 1,
      }),
    );
    expect(await screen.findByText(/Kütüphane Defteri 2026\.10\.0 hazır\./)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Güncellemeyi indir" })).toBeInTheDocument();

    await user.click(await within(ustCubuk()).findByRole("button", { name: "Görevli kipine geç" }));

    expect(
      await screen.findByRole("heading", { level: 1, name: "Görevli Kipi" }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/2026\.10\.0 hazır/)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Güncellemeyi indir" })).not.toBeInTheDocument();
  });

  it("kip okunamazsa sayfalar açılır, gösterge görünmez (fail-open)", async () => {
    kipApiMock.durum.mockRejectedValue(new Error("ağ yok"));
    ekranaBas("/");
    expect(await screen.findByRole("heading", { name: "Genel Bakış" })).toBeInTheDocument();
    await waitFor(() => expect(kipApiMock.durum).toHaveBeenCalled());
    expect(screen.queryByRole("group", { name: "Kip" })).not.toBeInTheDocument();
  });
});

describe("App — kurulum kapısı", () => {
  it("kurulum tamamlanmadıysa kök rotadan sihirbaza yönlendirir", async () => {
    okulApiMock.getSetupStatus.mockResolvedValue(KURULMAMIS);
    ekranaBas("/");
    expect(await screen.findByRole("heading", { name: "Kurulum Sihirbazı" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Genel Bakış" })).not.toBeInTheDocument();
  });

  it("kurulum tamamlanmadıysa iç rotalardan da sihirbaza yönlendirir", async () => {
    okulApiMock.getSetupStatus.mockResolvedValue(KURULMAMIS);
    ekranaBas("/kisiler");
    expect(await screen.findByRole("heading", { name: "Kurulum Sihirbazı" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Kişiler" })).not.toBeInTheDocument();
  });

  it("kurulum tamamlandıysa kök rotada Genel Bakış açılır", async () => {
    ekranaBas("/");
    expect(await screen.findByRole("heading", { name: "Genel Bakış" })).toBeInTheDocument();
  });

  it("kurulum tamamlandıktan sonra sihirbaz elle açılabilir kalır", async () => {
    ekranaBas("/kurulum");
    expect(await screen.findByRole("heading", { name: "Kurulum Sihirbazı" })).toBeInTheDocument();
  });

  it("durum okunamazsa kapı açılır (fail-open) — program kilitlenmez", async () => {
    okulApiMock.getSetupStatus.mockRejectedValue(new Error("ağ yok"));
    ekranaBas("/");
    expect(await screen.findByRole("heading", { name: "Genel Bakış" })).toBeInTheDocument();
  });
});

describe("App — kabuk gezinmesi", () => {
  it("gezinme tam olarak Genel Bakış, Dolaşım Masası, Kişiler, Katalog, Raporlar, Ayarlar ve Kılavuz'dur (bu sırayla)", async () => {
    ekranaBas("/");
    await screen.findByRole("heading", { name: "Genel Bakış" });
    const gezinme = screen.getByRole("navigation", { name: "Ana gezinme" });
    const baglantilar = within(gezinme).getAllByRole("link");
    const beklenen: Array<[ad: string, yol: string]> = [
      ["Genel Bakış", "/"],
      // F6: masa işi en sık yapılan iştir (docs/sozluk.md §4.1).
      ["Dolaşım Masası", "/dolasim"],
      ["Kişiler", "/kisiler"],
      ["Katalog", "/katalog"],
      // F10: istatistik, çok okunanlar, dökümler ve dışa aktarım (docs/sozluk.md §4.1).
      ["Raporlar", "/raporlar"],
      ["Ayarlar", "/ayarlar"],
      ["Kılavuz", "/kilavuz"],
    ];
    expect(baglantilar).toHaveLength(beklenen.length);
    beklenen.forEach(([ad, yol], i) => {
      expect(baglantilar[i]).toHaveAccessibleName(ad);
      expect(baglantilar[i]).toHaveAttribute("href", yol);
    });
    expect(screen.getByRole("link", { name: "Hakkında ve Lisans" })).toHaveAttribute(
      "href",
      "/hakkinda",
    );
  });

  it("Katalog bağlantısına tıklayınca katalog sayfası açılır", async () => {
    const user = userEvent.setup();
    ekranaBas("/");
    const gezinme = await screen.findByRole("navigation", { name: "Ana gezinme" });
    await user.click(within(gezinme).getByRole("link", { name: "Katalog" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Katalog" })).toBeInTheDocument();
  });

  it("Kişiler bağlantısına tıklayınca sicil sayfası açılır", async () => {
    const user = userEvent.setup();
    ekranaBas("/");
    const gezinme = await screen.findByRole("navigation", { name: "Ana gezinme" });
    await user.click(within(gezinme).getByRole("link", { name: "Kişiler" }));
    expect(await screen.findByRole("heading", { name: "Kişiler" })).toBeInTheDocument();
  });

  it("Ayarlar bağlantısına tıklayınca ayarlar sayfası açılır", async () => {
    const user = userEvent.setup();
    ekranaBas("/");
    const gezinme = await screen.findByRole("navigation", { name: "Ana gezinme" });
    await user.click(within(gezinme).getByRole("link", { name: "Ayarlar" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Ayarlar" })).toBeInTheDocument();
  });

  it("Hakkında ve Lisans bağlantısı geliştirici ve kullanım koşullarını gösterir", async () => {
    const user = userEvent.setup();
    ekranaBas("/");
    await user.click(await screen.findByRole("link", { name: "Hakkında ve Lisans" }));
    expect(await screen.findByRole("heading", { name: "Hakkında ve Lisans" })).toBeInTheDocument();
    expect(screen.getByText("Ahmet Ali DEMİRCİ")).toBeInTheDocument();
    expect(screen.getByText(/PolyForm Noncommercial License 1.0.0/)).toBeInTheDocument();
  });

  it("Kılavuz bağlantısı kullanım kılavuzunu açar", async () => {
    const user = userEvent.setup();
    ekranaBas("/");
    await user.click(await screen.findByRole("link", { name: "Kılavuz" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Kullanım Kılavuzu" }),
    ).toBeInTheDocument();
  });

  // docs/sozluk.md §4: üst çubuktaki başlık sayfanın h1'iyle AYNIDIR. Eskiden
  // üst çubuk "Genel bakış", sayfa "Panel", gezinme "Panel" diyordu.
  it.each([
    ["/", "Genel Bakış"],
    ["/dolasim", "Dolaşım Masası"],
    // F7: menüde yok, Dolaşım Masası'nın sağ üstündeki bağlantılarla açılır.
    ["/dolasim/teslimler", "Teslimler"],
    ["/dolasim/kayip-hasar", "Kayıp ve Hasar"],
    ["/kisiler", "Kişiler"],
    // F6 (E kolu): menüde yok, Genel Bakış'taki gecikme kartından açılır.
    ["/gecikmis-oduncler", "Gecikmiş Ödünçler"],
    // F7 (İ kolu): menüde yok; Genel Bakış kartlarından açılır.
    ["/ilisik-listesi", "İlişik Listesi"],
    ["/yil-sonu", "Yıl Sonu"],
    ["/yil-basi", "Yıl Başı"],
    // F8: "/yil-sonu-raporu" "/yil-sonu" önekine de uyar; kendi başlığını bulur.
    ["/yil-sonu-raporu", "Yıl Sonu Raporu"],
    ["/katalog", "Katalog"],
    // Alt sayfaların başlığı kökünkinden ÖNCE eşleşir (AppShell sıralaması).
    ["/katalog/eser/3", "Eser Ayrıntısı"],
    ["/katalog/edinimler", "Edinimler ve Bağışlar"],
    ["/katalog/ice-aktarma", "İçe Aktarma"],
    ["/katalog/hizli-kayit", "Hızlı Kayıt"],
    ["/katalog/etiketler", "Etiketler"],
    // F8: Katalog'un sağ üstünden açılır.
    ["/katalog/ayiklama", "Ayıklama"],
    ["/katalog/nadir-eserler", "Nadir Eserler"],
    // F9: Katalog'un sağ üstünden ve Genel Bakış kartından açılır.
    ["/katalog/sayim", "Sayım"],
    // F10: ana gezinmede.
    ["/raporlar", "Raporlar"],
    ["/ayarlar", "Ayarlar"],
    ["/ag-doktoru", "Ağ Doktoru"],
    ["/kilavuz", "Kullanım Kılavuzu"],
    ["/hakkinda", "Hakkında ve Lisans"],
    ["/kurulum", "Kurulum Sihirbazı"],
  ])("üst çubuk başlığı sayfanın h1'iyle aynıdır: %s", async (yol, baslik) => {
    ekranaBas(yol);
    expect(await screen.findByRole("heading", { level: 1, name: baslik })).toBeInTheDocument();
    expect(within(ustCubuk()).getByText(baslik)).toBeInTheDocument();
  });

  it("tema anahtarı tek yerdedir (kenar çubuğu) — üst çubukta ikinci kopya yok", async () => {
    ekranaBas("/");
    await screen.findByRole("heading", { name: "Genel Bakış" });
    expect(screen.getAllByRole("button", { name: /temaya geç/ })).toHaveLength(1);
    expect(
      within(ustCubuk()).queryByRole("button", { name: /temaya geç/ }),
    ).not.toBeInTheDocument();
  });

  it("kopyalanmayan modüllerin bağlantıları iskelete sızmadı (gezinme ve Genel Bakış)", async () => {
    ekranaBas("/");
    await screen.findByRole("heading", { name: "Genel Bakış" });
    // Kaynak programların gezinme etiketleri — tam ad (ileride gelecek kütüphane
    // ekranlarının adlarıyla yanlış eşleşmesin).
    for (const ad of [
      "Takvimler",
      "Oturumlar",
      "Mazeret Takibi",
      "Salonlar",
      "Ders Havuzu",
      "BEP",
      "Disiplin",
      "Onur / Ödül",
      "Bilgi Notları",
    ]) {
      expect(screen.queryByRole("link", { name: ad })).not.toBeInTheDocument();
    }
    const hedefler = screen.getAllByRole("link").map((a) => a.getAttribute("href"));
    for (const yol of ["/takvimler", "/oturumlar", "/mazeret", "/salonlar", "/dersler"]) {
      expect(hedefler).not.toContain(yol);
    }
  });

  it.each(["/takvimler", "/oturumlar", "/mazeret", "/salonlar", "/dersler"])(
    "kaldırılan rota %s hiçbir sayfa açmaz; üst çubuk program adını gösterir",
    async (yol) => {
      // Yönlendiricinin "eşleşen rota yok" uyarısı beklenen sonuçtur: yakalanır
      // ve kanıt olarak denetlenir (test çıktısını da kirletmez).
      const uyari = vi.spyOn(console, "warn").mockImplementation(() => {});
      try {
        ekranaBas(yol);
        // Kabuk yüklenir (gezinme durur); kilit ve kurulum kapıları geçilince
        // iskelet kalkar ama rota eşleşmediği için sayfa başlığı yoktur.
        await screen.findByRole("navigation", { name: "Ana gezinme" });
        await waitFor(() => expect(okulApiMock.getSetupStatus).toHaveBeenCalled());
        await waitFor(() => expect(screen.queryByText("Yükleniyor…")).not.toBeInTheDocument());
        expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
        expect(within(ustCubuk()).getAllByText("Kütüphane Defteri").length).toBeGreaterThan(0);
        expect(uyari).toHaveBeenCalledWith(
          expect.stringContaining(`No routes matched location "${yol}"`),
        );
      } finally {
        uyari.mockRestore();
      }
    },
  );
});

describe("App — açılışta dış istek yok", () => {
  let fetchCasusu: MockInstance<typeof fetch>;

  beforeEach(() => {
    // Ağ katmanı en alttan dinlenir: okulApi dışındaki her istek (güvenlik
    // durumu, güncelleme…) buradan geçer. Çevrimdışı gibi davranır.
    fetchCasusu = vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("çevrimdışı"));
  });

  afterEach(() => {
    fetchCasusu.mockRestore();
  });

  it("kabuk açılırken /updates/ isteği çıkmaz (güncelleme yalnız elle denetlenir)", async () => {
    ekranaBas("/");
    await screen.findByRole("heading", { name: "Genel Bakış" });

    const yollar = fetchCasusu.mock.calls.map(([girdi]) => String(girdi));
    // Casus gerçekten ağ katmanını görüyor: kilit kapısı güvenlik durumunu sordu.
    expect(yollar.some((y) => y.includes("/security/status/"))).toBe(true);
    expect(yollar.filter((y) => y.includes("/updates/"))).toEqual([]);
    // T11 (23.09.2026): dış istek yalnız kullanıcının başlattığı İKİ kapıdan
    // çıkar — güncelleme denetimi ve ISBN künye sorgusu (tasarım §8.5, F3'te
    // gelir, varsayılan kapalı). Açılışta ikisi de olmaz: kabuk hiçbir mutlak
    // adrese istek atmaz, bütün istekler yerel sunucuya göreli yollardır.
    expect(yollar.filter((y) => /^[a-z]+:\/\//i.test(y))).toEqual([]);
  });

  it("gezinme boyunca da /updates/ isteği çıkmaz", async () => {
    const user = userEvent.setup();
    ekranaBas("/");
    const gezinme = await screen.findByRole("navigation", { name: "Ana gezinme" });
    for (const ad of ["Kişiler", "Kılavuz", "Genel Bakış"]) {
      await user.click(within(gezinme).getByRole("link", { name: ad }));
    }
    await screen.findByRole("heading", { level: 1, name: "Genel Bakış" });

    const yollar = fetchCasusu.mock.calls.map(([girdi]) => String(girdi));
    expect(yollar.filter((y) => y.includes("/updates/"))).toEqual([]);
  });
});

// --- M3 token bütünlüğü ------------------------------------------------------
// Tailwind JIT, ölçekte KARŞILIĞI OLMAYAN bir token için sessizce hiç kural
// üretmez: `rounded-shape-full` ya da `bg-on-surface/8` yazılınca derleme
// patlamaz, sınıf yok sayılır ve kusur ancak gözle fark edilir (DD F4-D5 bulgu
// 14: köşeli gezinme sekmeleri, bulgu 15: hover geri bildirimi hiç oluşmaması).
// Bu test gerçek Tailwind çıktısını üretip kaynakta kullanılan her şekil ve
// opaklık token'ının CSS'te GERÇEKTEN yer aldığını doğrular.

// Vitest'in çalışma dizini proje kökü (`frontend/`) — `import.meta.url` burada
// dosya URL'i değil (vite-node sanal yolu), o yüzden cwd tabanlı çözülür.
const KOK = process.cwd();
const SRC_DIR = path.join(KOK, "src");

/** `src/` altındaki tüm ürün kaynağı (test dosyaları hariç). */
function kaynakDosyalari(dizin: string): string[] {
  const cikti: string[] = [];
  for (const girdi of readdirSync(dizin, { withFileTypes: true })) {
    const yol = path.join(dizin, girdi.name);
    if (girdi.isDirectory()) cikti.push(...kaynakDosyalari(yol));
    else if (/\.tsx?$/.test(girdi.name) && !/\.test\.tsx?$/.test(girdi.name)) cikti.push(yol);
  }
  return cikti;
}

// Şekil ölçeği: `rounded-shape-*`. Opaklık modifiyesi: yalnız SAYISAL olanlar —
// `bg-scrim/[0.32]` gibi keyfi değerler ölçeğe bakmadan üretildiği için kapsam dışı.
const SEKIL_DESENI = /\brounded-shape-[a-z0-9]+/g;
const OPAKLIK_DESENI =
  /\b(?:bg|text|border|ring|outline|fill|stroke|divide|from|via|to)-[a-z][a-z0-9-]*\/\d+\b/g;

/** Sınıf adının CSS'te üretilmiş bir seçici olarak var olup olmadığı.
 *
 * CSS çıktısında `/` kaçışlıdır (`.bg-primary\/8`). Sınıf bir varyantın ardından
 * da gelebilir (`hover:`, `placeholder:` → `.hover\:bg-primary\/8`), o yüzden
 * önünde `.` ya da kaçışlı `:` aranır.
 */
function uretildiMi(css: string, sinif: string): boolean {
  const desen = sinif
    .replace(/\//g, "\\/") // CSS kaçışı
    .replace(/[.\\/]/g, "\\$&"); // regex kaçışı
  return new RegExp(`(?:\\.|\\\\:)${desen}(?![\\w-])`).test(css);
}

describe("M3 token bütünlüğü", () => {
  it("kaynakta kullanılan şekil ve opaklık token'ları Tailwind çıktısında üretilir", async () => {
    const kullanilan = new Map<string, string>(); // sınıf → ilk görüldüğü dosya
    for (const dosya of kaynakDosyalari(SRC_DIR)) {
      const metin = readFileSync(dosya, "utf8");
      for (const desen of [SEKIL_DESENI, OPAKLIK_DESENI]) {
        for (const eslesme of metin.matchAll(desen)) {
          if (!kullanilan.has(eslesme[0]))
            kullanilan.set(eslesme[0], path.relative(SRC_DIR, dosya));
        }
      }
    }
    expect(kullanilan.size).toBeGreaterThan(0); // tarama gerçekten bir şey buldu

    const { css } = await postcss([
      tailwindcss({ config: path.join(KOK, "tailwind.config.js") }),
    ]).process("@tailwind utilities;", { from: undefined });

    const tanimsiz = [...kullanilan].filter(([sinif]) => !uretildiMi(css, sinif));
    expect(tanimsiz.map(([sinif, dosya]) => `${sinif} (${dosya})`)).toEqual([]);
  }, 60_000);
});
