// Ayarlar → Kütüphane Politikası. Ödünç sınırları, yıl sonu tarihleri, iade
// tarihi kaydırması ve saklama süreleri tek satırda tutulur.
//
// ÖDÜNÇ SÜRESİ AYAR DEĞİLDİR (Yön. Md. 18: "Bir kitabı ödünç alma süresi on beş
// gündür"). Panel bunu değiştirilemez bir bilgi satırı olarak gösterir; değer
// sunucudan gelir ki "15 gün" arayüze gömülmesin.
//
// Kaydetme KISMİDİR: yalnız buradaki alanlar gönderilir, politikanın öbür
// alanlarına dokunulmaz (sunucu sözleşmesi).
//
// YÖNETİCİ KİPİ SÜRELERİ (F7; tasarım §4.4, GA-9): boşta kalma süresi ve en uzun
// açık kalma süresi burada ayarlanır; kip kapısı yeni değeri bir sonraki istekte
// kullanır (yeniden başlatma gerekmez). Sınırlar sunucu model doğrulayıcılarının
// kopyasıdır (`IDLE_MINUTES_*`, `ADMIN_MAX_MINUTES_*`) ve eşitlikleri
// `apps/kutuphane/tests/test_on_yuz_sabitleri.py` ile kilitlidir; boşta süresi en
// uzun süreyi aşamaz (sunucu da reddeder).
//
// KÜNYE GETİRME (U13, tasarım §8.5) bu panelin son bölümüdür ve VARSAYILAN
// OLARAK KAPALIDIR: ana bayrak kapalıyken program ISBN sorgusu için dışarıya
// hiçbir istek atmaz (sunucu 409 `kunye_kapali` döner). Kaynak seçimleri ana
// bayrak kapalıyken etkisizdir; panel onları o durumda kilitler ki kullanıcı
// "işaretledim ama çalışmıyor" durumuna düşmesin.

import { useEffect, useState } from "react";
import type { ReactNode } from "react";

import { useFormErrors } from "../../hooks/useFormErrors";
import { formatNumber } from "../../lib/format";
import Button from "../../ui/Button";
import Card from "../../ui/Card";
import ErrorBand, { hataOku } from "../../ui/ErrorBand";
import type { SayfaHatasi } from "../../ui/ErrorBand";
import { SkeletonList } from "../../ui/Skeleton";
import { useSnackbar } from "../../ui/SnackbarProvider";
import TextField from "../../ui/TextField";
import { kutuphaneApi } from "./api";
import type { LibraryPolicy, LibraryPolicyBody } from "./api";
import { BAKANLIK_SISTEMI_AYARI, KONUM_CUMLESI } from "./BakanlikHatirlatmasi";

/**
 * Sayı alanını gövdeye çevirir. Alan BOŞSA ya da sayı değilse kayıtlı değer
 * gönderilir: sınırların hepsi zorunludur ve boş bir kutu yüzünden 0 yazmak ya
 * da sunucudan alan hatası almak kullanıcıya bir şey anlatmaz — kayıttan sonra
 * form sunucunun döndürdüğü değerle yeniden dolar, kutu eski sayıyı gösterir.
 */
function sayi(deger: string, yedek: number): number {
  const temiz = deger.trim();
  if (!temiz) return yedek;
  const n = Number(temiz);
  return Number.isFinite(n) ? n : yedek;
}

/** Yönetici kipi sürelerinin sınırları (dakika) — backend `models.py` sabitlerinin kopyası. */
const BOSTA_DK_EN_AZ = 1;
const BOSTA_DK_EN_COK = 15;
const MUTLAK_DK_EN_AZ = 5;
const MUTLAK_DK_EN_COK = 120;

/**
 * Çok okunanlar eşiğinin sınırları (en az k farklı üye; tasarım §15 A12: varsayılan 5, 3-10) —
 * backend `POPULAR_MIN_MEMBERS_*` kopyası (`test_on_yuz_sabitleri.py` eşitler). Aynı eşik
 * istatistikte ve yıl sonu raporunda üye türü ve sınıf düzeyi kırılımına da uygulanır.
 */
const COK_OKUNAN_ESIGI_EN_AZ = 3;
const COK_OKUNAN_ESIGI_EN_COK = 10;

function Bolum({ baslik, children }: { baslik: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h3 className="text-title-medium text-on-surface">{baslik}</h3>
      {children}
    </section>
  );
}

function Onay({
  label,
  checked,
  onChange,
  helperText,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  helperText?: string;
  disabled?: boolean;
}) {
  return (
    <div className={disabled ? "opacity-60" : undefined}>
      <label className="flex min-h-11 cursor-pointer items-center gap-2 text-body-medium text-on-surface">
        <input
          type="checkbox"
          checked={checked}
          disabled={disabled}
          onChange={(e) => onChange(e.target.checked)}
          className="size-5 shrink-0 accent-primary"
        />
        {label}
      </label>
      {helperText && <p className="text-body-small text-on-surface-variant">{helperText}</p>}
    </div>
  );
}

export default function KutuphanePolitikasiPaneli() {
  const [politika, setPolitika] = useState<LibraryPolicy | null>(null);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState<SayfaHatasi | null>(null);
  const [busy, setBusy] = useState(false);
  const { errors, clearErrors, applyApiError } = useFormErrors();
  const snackbar = useSnackbar();

  // Form alanları metin tutulur (boş alan "0" yazmasın); kaydederken sayıya çevrilir.
  const [ogrenci, setOgrenci] = useState("");
  const [ogretmen, setOgretmen] = useState("");
  const [personel, setPersonel] = useState("");
  const [personeleOdunc, setPersoneleOdunc] = useState(false);
  const [kararTarihi, setKararTarihi] = useState("");
  const [kararSayisi, setKararSayisi] = useState("");
  const [gecikmedeEngelle, setGecikmedeEngelle] = useState(true);
  const [kapaliGunKaydir, setKapaliGunKaydir] = useState(true);
  const [sonOdunc, setSonOdunc] = useState("");
  const [sonOduncMezun, setSonOduncMezun] = useState("");
  const [bostaDk, setBostaDk] = useState("");
  const [mutlakDk, setMutlakDk] = useState("");
  const [enAzUye, setEnAzUye] = useState("");
  const [saklamaUyelik, setSaklamaUyelik] = useState("");
  const [saklamaOdunc, setSaklamaOdunc] = useState("");
  const [saklamaDosya, setSaklamaDosya] = useState("");
  const [saklamaTeslim, setSaklamaTeslim] = useState("");
  const [saklamaAyrilan, setSaklamaAyrilan] = useState("");
  const [kunyeAcik, setKunyeAcik] = useState(false);
  const [kunyeBakanlik, setKunyeBakanlik] = useState(true);
  const [kunyeOpenLibrary, setKunyeOpenLibrary] = useState(true);
  const [bakanlikSistemi, setBakanlikSistemi] = useState(false);

  const doldur = (p: LibraryPolicy) => {
    setPolitika(p);
    setOgrenci(String(p.max_loans_student));
    setOgretmen(String(p.max_loans_teacher));
    setPersonel(String(p.max_loans_staff));
    setPersoneleOdunc(p.staff_loans_enabled);
    setKararTarihi(p.staff_loans_decision_date ?? "");
    setKararSayisi(p.staff_loans_decision_no);
    setGecikmedeEngelle(p.block_loan_if_overdue);
    setKapaliGunKaydir(p.shift_due_date_on_school_break);
    setSonOdunc(p.last_loan_date ?? "");
    setSonOduncMezun(p.last_loan_date_graduating ?? "");
    setBostaDk(String(p.idle_minutes));
    setMutlakDk(String(p.admin_max_minutes));
    setEnAzUye(String(p.popular_min_members));
    setSaklamaUyelik(String(p.retention_years_after_termination));
    setSaklamaOdunc(String(p.retention_years_returned_loans));
    setSaklamaDosya(String(p.retention_years_closed_cases));
    setSaklamaTeslim(String(p.retention_years_closed_deliveries));
    setSaklamaAyrilan(String(p.retention_years_left_person));
    setKunyeAcik(p.metadata_lookup_enabled);
    setKunyeBakanlik(p.metadata_lookup_ministry);
    setKunyeOpenLibrary(p.metadata_lookup_openlibrary);
    setBakanlikSistemi(p.ministry_system_in_use);
  };

  useEffect(() => {
    let iptal = false;
    kutuphaneApi
      .getPolicy()
      .then((p) => {
        if (!iptal) {
          doldur(p);
          setHata(null);
        }
      })
      .catch((e: unknown) => {
        if (!iptal) setHata(hataOku(e, "Kütüphane politikası yüklenemedi."));
      })
      .finally(() => {
        if (!iptal) setYukleniyor(false);
      });
    return () => {
      iptal = true;
    };
  }, []);

  const kaydet = async () => {
    if (politika === null) return;
    clearErrors();
    setHata(null);
    const govde: LibraryPolicyBody = {
      max_loans_student: sayi(ogrenci, politika.max_loans_student),
      max_loans_teacher: sayi(ogretmen, politika.max_loans_teacher),
      max_loans_staff: sayi(personel, politika.max_loans_staff),
      staff_loans_enabled: personeleOdunc,
      staff_loans_decision_date: kararTarihi || null,
      staff_loans_decision_no: kararSayisi.trim(),
      block_loan_if_overdue: gecikmedeEngelle,
      shift_due_date_on_school_break: kapaliGunKaydir,
      last_loan_date: sonOdunc || null,
      last_loan_date_graduating: sonOduncMezun || null,
      idle_minutes: sayi(bostaDk, politika.idle_minutes),
      admin_max_minutes: sayi(mutlakDk, politika.admin_max_minutes),
      popular_min_members: sayi(enAzUye, politika.popular_min_members),
      retention_years_after_termination: sayi(
        saklamaUyelik,
        politika.retention_years_after_termination,
      ),
      retention_years_returned_loans: sayi(saklamaOdunc, politika.retention_years_returned_loans),
      retention_years_closed_cases: sayi(saklamaDosya, politika.retention_years_closed_cases),
      retention_years_closed_deliveries: sayi(
        saklamaTeslim,
        politika.retention_years_closed_deliveries,
      ),
      retention_years_left_person: sayi(saklamaAyrilan, politika.retention_years_left_person),
      metadata_lookup_enabled: kunyeAcik,
      metadata_lookup_ministry: kunyeBakanlik,
      metadata_lookup_openlibrary: kunyeOpenLibrary,
      ministry_system_in_use: bakanlikSistemi,
    };
    setBusy(true);
    try {
      doldur(await kutuphaneApi.updatePolicy(govde));
      snackbar.success("Kütüphane politikası kaydedildi.");
    } catch (e) {
      applyApiError(e);
      setHata(hataOku(e, "Kütüphane politikası kaydedilemedi."));
    } finally {
      setBusy(false);
    }
  };

  if (yukleniyor) return <SkeletonList rows={5} />;
  if (politika === null) return <ErrorBand hata={hata ?? "Kütüphane politikası yüklenemedi."} />;

  return (
    <div className="space-y-[var(--kd-page-gap)]">
      {hata && <ErrorBand hata={hata} />}

      <Card elevation={0} className="space-y-6 p-[var(--kd-panel-padding)] shadow-elevation-1">
        <Bolum baslik="Ödünç Sınırları">
          <p className="text-body-medium text-on-surface-variant">
            Ödünç süresi {formatNumber(politika.loan_period_days)} gündür ve değiştirilemez:
            Yönetmelik süreyi bu şekilde belirler. Sayı sınırları okulun takdirindedir, üst
            değerlerin üstüne çıkılamaz.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <TextField
              label="Öğrenci"
              inputMode="numeric"
              value={ogrenci}
              onChange={(e) => setOgrenci(e.target.value)}
              error={errors.max_loans_student}
              helperText="En çok 3."
            />
            <TextField
              label="Öğretmen"
              inputMode="numeric"
              value={ogretmen}
              onChange={(e) => setOgretmen(e.target.value)}
              error={errors.max_loans_teacher}
              helperText="En çok 5."
            />
            <TextField
              label="Diğer personel"
              inputMode="numeric"
              value={personel}
              onChange={(e) => setPersonel(e.target.value)}
              error={errors.max_loans_staff}
              helperText="Öğretmen sınırını aşamaz."
            />
          </div>
          <Onay
            label="Diğer personele ödünç verilir"
            checked={personeleOdunc}
            onChange={setPersoneleOdunc}
            helperText="Okul müdürlüğü kararıyla açılır; kararın tarihi ve sayısı zorunludur."
          />
          {personeleOdunc && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField
                label="Müdürlük kararı tarihi"
                required
                type="date"
                value={kararTarihi}
                onChange={(e) => setKararTarihi(e.target.value)}
                error={errors.staff_loans_decision_date}
              />
              <TextField
                label="Müdürlük kararı sayısı"
                required
                value={kararSayisi}
                onChange={(e) => setKararSayisi(e.target.value)}
                error={errors.staff_loans_decision_no}
              />
            </div>
          )}
          <Onay
            label="Gecikmiş kitabı olana yeni ödünç verilmez"
            checked={gecikmedeEngelle}
            onChange={setGecikmedeEngelle}
          />
        </Bolum>

        <Bolum baslik="İade ve Yıl Sonu">
          <Onay
            label="İade tarihi öğrenciye kapalı günlerde kaydırılır"
            checked={kapaliGunKaydir}
            onChange={setKapaliGunKaydir}
            helperText="Ara tatil ve yarıyıl kanunen tatil değildir; bu kaydırma okulun tercihidir. Resmî ve dini tatil kaydırması bu ayardan bağımsızdır ve her zaman uygulanır."
          />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField
              label="Yıl sonu son ödünç tarihi"
              type="date"
              value={sonOdunc}
              onChange={(e) => setSonOdunc(e.target.value)}
              error={errors.last_loan_date}
              helperText="Bu tarihten sonra yeni ödünç verilmez."
            />
            <TextField
              label="Son sınıflar için son ödünç tarihi"
              type="date"
              value={sonOduncMezun}
              onChange={(e) => setSonOduncMezun(e.target.value)}
              error={errors.last_loan_date_graduating}
              helperText="İsteğe bağlı; mezun olacak sınıflar için daha erken bir tarih."
            />
          </div>
        </Bolum>

        <Bolum baslik="Yönetici Kipi Süreleri">
          <p className="text-body-medium text-on-surface-variant">
            Yönetici kipi, bu kadar dakika işlem yapılmazsa ya da açıldıktan en geç bu kadar dakika
            sonra kapanır ve program görevli kipine geçer. Kısa süreler masadaki bilgisayarı korur;
            değişiklik bir sonraki işlemden itibaren geçerlidir.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <TextField
              label="İşlem yapılmazsa kapanma süresi (dakika)"
              inputMode="numeric"
              value={bostaDk}
              onChange={(e) => setBostaDk(e.target.value)}
              error={errors.idle_minutes}
              helperText={`${BOSTA_DK_EN_AZ} ile ${BOSTA_DK_EN_COK} arası; en uzun süreyi aşamaz.`}
            />
            <TextField
              label="En uzun açık kalma süresi (dakika)"
              inputMode="numeric"
              value={mutlakDk}
              onChange={(e) => setMutlakDk(e.target.value)}
              error={errors.admin_max_minutes}
              helperText={`${MUTLAK_DK_EN_AZ} ile ${MUTLAK_DK_EN_COK} arası. İşlem yapılsa da bu süre dolunca yönetici parolası yeniden sorulur.`}
            />
          </div>
        </Bolum>

        <Bolum baslik="Vitrin ve Saklama">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <TextField
              label="Çok okunanlar için en az üye sayısı"
              inputMode="numeric"
              value={enAzUye}
              onChange={(e) => setEnAzUye(e.target.value)}
              error={errors.popular_min_members}
              helperText={`${COK_OKUNAN_ESIGI_EN_AZ} ile ${COK_OKUNAN_ESIGI_EN_COK} arası (varsayılan 5). Bir eser çok okunanlara ancak en az bu kadar farklı üye ödünç aldıysa girer; sayı hiçbir yerde gösterilmez. İstatistik ve yıl sonu raporu da bu sayıdan az üyeli grubun sayısını göstermez.`}
            />
            <TextField
              label="Üyelik sonlandıktan sonra saklama (yıl)"
              inputMode="numeric"
              value={saklamaUyelik}
              onChange={(e) => setSaklamaUyelik(e.target.value)}
              error={errors.retention_years_after_termination}
            />
            <TextField
              label="İade edilmiş ödünçlerde saklama (yıl)"
              inputMode="numeric"
              value={saklamaOdunc}
              onChange={(e) => setSaklamaOdunc(e.target.value)}
              error={errors.retention_years_returned_loans}
            />
            <TextField
              label="Kapanmış kayıp/hasar dosyalarında saklama (yıl)"
              inputMode="numeric"
              value={saklamaDosya}
              onChange={(e) => setSaklamaDosya(e.target.value)}
              error={errors.retention_years_closed_cases}
            />
            <TextField
              label="Kapanmış teslimlerde saklama (yıl)"
              inputMode="numeric"
              value={saklamaTeslim}
              onChange={(e) => setSaklamaTeslim(e.target.value)}
              error={errors.retention_years_closed_deliveries}
            />
            <TextField
              label="Okuldan ayrılan kişinin kaydında saklama (yıl)"
              inputMode="numeric"
              value={saklamaAyrilan}
              onChange={(e) => setSaklamaAyrilan(e.target.value)}
              error={errors.retention_years_left_person}
              helperText="Ayrılıştan bu süre sonra kayıt silinmek üzere listeye girer; silme yönetici onayıyla yapılır (Ayarlar → Saklama)."
            />
          </div>
        </Bolum>

        <Bolum baslik="Künye Getirme">
          <p className="text-body-medium text-on-surface-variant">
            Kitabın arka kapağındaki ISBN numarasıyla künye bilgilerini internetten getirir.
            Kapalıyken program bu iş için hiçbir bağlantı kurmaz. Açıksanız dışarıya yalnız
            numaranın kendisi gider: okul adı, kitap listesi ya da kişi bilgisi gönderilmez. Gelen
            künye bir öneridir; onaylamadan hiçbir alan değişmez ve çevirmen alanı dışarıdan
            doldurulmaz.
          </p>
          <Onay
            label="ISBN ile künye getirme açık"
            checked={kunyeAcik}
            onChange={setKunyeAcik}
            helperText="Varsayılan olarak kapalıdır. İnterneti olmayan masada kapalı bırakın; künyeyi Katalog → İçe Aktarma → Çevrimdışı Künye yoluyla da tamamlayabilirsiniz."
          />
          <Onay
            label="Kültür ve Turizm Bakanlığı halk kütüphaneleri kataloğunda ara"
            checked={kunyeBakanlik}
            onChange={setKunyeBakanlik}
            disabled={!kunyeAcik}
            helperText="Önce burası aranır; Türkçe kayıtlar ve sınıflama kodu buradan gelir."
          />
          <Onay
            label="Bulunamazsa Open Library'de ara"
            checked={kunyeOpenLibrary}
            onChange={setKunyeOpenLibrary}
            disabled={!kunyeAcik}
            helperText="Yedek kaynaktır; Türkçe kayıtlarında eksik harf ve yanlış tarih görülebilir, gelen künyeyi kitaptan doğrulayın."
          />
          {/* Ana anahtar açıkken iki kutu da boşsa sorgu her seferinde
              "bulunamadı" döner; sebep internet değil bu ayardır. Uyarı
              olmasaydı kullanıcı ağı ya da BTR'yi suçlardı. */}
          {kunyeAcik && !kunyeBakanlik && !kunyeOpenLibrary && (
            <p
              role="alert"
              className="rounded-shape-sm bg-tertiary-container px-4 py-3 text-body-small text-on-tertiary-container"
            >
              Hiçbir kaynak seçili değil: künye getirme açık görünse de sorgu hiçbir yere gitmez ve
              program “İnternetten getirilemedi” der. En az bir kaynak seçin.
            </p>
          )}
        </Bolum>

        <Bolum baslik="Bakanlık Sistemi">
          <p className="text-body-medium text-on-surface-variant">
            Okul Bakanlık otomasyon sistemini de kullanıyorsa bu ayarı açın. Açıkken Kişiler →
            Ayrılış Havuzu ve İlişik Listesi ekranları, kaydın Bakanlık otomasyon sisteminde de
            güncellenmesini hatırlatır. {KONUM_CUMLESI}
          </p>
          <Onay
            label={BAKANLIK_SISTEMI_AYARI}
            checked={bakanlikSistemi}
            onChange={setBakanlikSistemi}
            helperText="Varsayılan olarak kapalıdır. Yalnız hatırlatma açar; hiçbir kayıt değişmez."
          />
        </Bolum>

        <div className="flex justify-end">
          <Button icon="check" onClick={kaydet} disabled={busy}>
            {busy ? "Kaydediliyor…" : "Kaydet"}
          </Button>
        </div>
      </Card>
    </div>
  );
}
