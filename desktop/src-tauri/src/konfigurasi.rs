//! Alamat server ReportHub yang dibuka aplikasi (PRD Form RM Terpadu §12.3: origin dikunci).
//!
//! Urutan sumber: berkas `reporthub.json` di folder aplikasi (diatur IT tanpa build
//! ulang), lalu nilai bawaan yang ditanam saat build dari `.env` proyek (TIDAK di git):
//! - `REPORTHUB_URL` — server utama (mis. IP LAN).
//! - `REPORTHUB_URL_CADANGAN` — opsional: server cadangan (mis. IP publik) yang dipakai bila
//!   server utama tidak terjangkau saat aplikasi dibuka (PC di luar jaringan RS).
//! - `REPORTHUB_CERT_SHA256` / `REPORTHUB_KEY_SHA256` — pin sertifikat / kunci publik (https).
//!
//! Setiap alamat WAJIB origin http(s) murni — tanpa path, query, atau kredensial — karena
//! seluruh penguncian navigasi bertumpu padanya. Satu jalannya aplikasi = SATU origin
//! (dipilih saat dibuka); pindah jaringan → tutup & buka ulang aplikasi.

use std::net::TcpStream;
use std::path::{Path, PathBuf};
use std::time::Duration;

use serde::Deserialize;
use url::{Origin, Url};

use crate::sertifikat::{urai_daftar, urai_sidik, Pin};

/// Nama berkas konfigurasi di samping berkas exe.
pub const NAMA_BERKAS: &str = "reporthub.json";
/// Batas ukuran berkas konfigurasi (cegah berkas aneh dibaca utuh).
const MAKS_BYTES: u64 = 4 * 1024;
/// Halaman pertama setelah aplikasi dibuka: pintu desktop di server, yang memilih
/// modulnya (Form RM bila berizin, selain itu dasbor) — `JALUR_AWAL_DESKTOP` di `src/lib/desktop.ts`.
const JALUR_AWAL: &str = "/desktop";
/// Argumen bawaan Tauri untuk WebView2 — ditulis ulang karena `additional_browser_args`
/// menggantikannya (bukan menambah).
const ARGUMEN_BAWAAN_TAURI: &str = "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection";
/// Batas waktu memeriksa server utama terjangkau (hanya bila ada server cadangan).
pub const BATAS_PERIKSA: Duration = Duration::from_millis(2500);

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct BerkasKonfigurasi {
    server: String,
    /// Server cadangan bila `server` tak terjangkau. `""` = matikan cadangan bawaan build.
    #[serde(rename = "serverCadangan")]
    server_cadangan: Option<String>,
    /// `false` untuk PC bersama (satu akun Windows dipakai banyak petugas): WebView2
    /// tidak lagi menawarkan menyimpan kata sandi. Bawaan `true`.
    #[serde(rename = "simpanKataSandi", default = "bawaan_simpan_kata_sandi")]
    simpan_kata_sandi: bool,
    /// Sidik SHA-256 sertifikat HTTPS server yang dipercaya; hanya untuk server https.
    #[serde(rename = "sertifikatSha256")]
    sertifikat_sha256: Option<Vec<String>>,
    /// Sidik SHA-256 kunci publik (SPKI) server yang dipercaya; hanya untuk server https.
    #[serde(rename = "kunciSha256")]
    kunci_sha256: Option<Vec<String>>,
}

fn bawaan_simpan_kata_sandi() -> bool {
    true
}

/// Server ReportHub tujuan aplikasi; hanya origin ini yang boleh dibuka di jendela.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Server {
    asal: Url,
    simpan_kata_sandi: bool,
    pin: Pin,
    cadangan: bool,
}

impl Server {
    /// Pin sertifikat/kunci untuk server https (kosong = tanpa pin: hanya sertifikat yang
    /// dipercaya Windows; server http selalu kosong — `pin_untuk`).
    pub fn pin(&self) -> &Pin {
        &self.pin
    }

    /// Server ini dipilih karena server utama tidak terjangkau.
    pub fn lewat_cadangan(&self) -> bool {
        self.cadangan
    }

    /// Pengelola kata sandi WebView2 menawarkan "Simpan kata sandi" setelah masuk dan
    /// menampilkan akun tersimpan di kolom username. Kata sandi disimpan WebView2 di profil
    /// Windows pengguna (terenkripsi DPAPI), bukan oleh aplikasi ini maupun server.
    pub fn simpan_kata_sandi(&self) -> bool {
        self.simpan_kata_sandi
    }

    /// Origin `scheme://host[:port]`, mis. untuk pesan dan argumen browser.
    pub fn asal(&self) -> String {
        self.asal.origin().ascii_serialization()
    }

    pub fn url_awal(&self) -> Url {
        self.asal.join(JALUR_AWAL).expect("jalur awal tetap sah")
    }

    /// URL ini berada di origin server (termasuk `blob:` buatan halaman server).
    pub fn cocok(&self, url: &Url) -> bool {
        let asal = url.origin();
        matches!(asal, Origin::Tuple(..)) && asal == self.asal.origin()
    }

    pub fn https(&self) -> bool {
        self.asal.scheme() == "https"
    }

    /// Argumen tambahan WebView2. Selama server masih HTTP (PRD K4 ditunda), HANYA
    /// origin ReportHub diperlakukan sebagai konteks aman agar kamera (TTD foto,
    /// foto barang) dan service worker berjalan; izin kamera tetap ditanyakan.
    pub fn argumen_browser(&self) -> String {
        if self.https() {
            ARGUMEN_BAWAAN_TAURI.to_string()
        } else {
            format!("{ARGUMEN_BAWAAN_TAURI} --unsafely-treat-insecure-origin-as-secure={}", self.asal())
        }
    }

    /// Endpoint pemeriksaan pembaruan yang disajikan server ReportHub sendiri.
    pub fn endpoint_pembaruan(&self, target: &str, arsitektur: &str, versi: &str) -> Url {
        self.asal
            .join(&format!("/api/desktop/pembaruan/{target}/{arsitektur}/{versi}"))
            .expect("endpoint pembaruan tetap sah")
    }
}

/// Validasi alamat server → hanya origin http(s) murni yang diterima.
pub fn urai_alamat(mentah: &str) -> Result<Server, String> {
    let teks = mentah.trim();
    let url = Url::parse(teks).map_err(|_| format!("Alamat server tidak sah: \"{teks}\""))?;
    if url.scheme() != "http" && url.scheme() != "https" {
        return Err("Alamat server harus diawali http:// atau https://".into());
    }
    if url.host_str().unwrap_or("").is_empty() {
        return Err("Alamat server tidak memuat nama host".into());
    }
    if !url.username().is_empty() || url.password().is_some() {
        return Err("Alamat server tidak boleh memuat nama pengguna/kata sandi".into());
    }
    if url.path() != "/" || url.query().is_some() || url.fragment().is_some() {
        return Err("Alamat server harus origin saja, mis. http://10.0.0.5:3000 (tanpa path)".into());
    }
    Ok(Server { asal: url, simpan_kata_sandi: bawaan_simpan_kata_sandi(), pin: Pin::default(), cadangan: false })
}

/// Isi `reporthub.json` yang sudah divalidasi, sebelum dipadukan dengan nilai bawaan build.
#[derive(Debug)]
pub struct Berkas {
    utama: Server,
    /// None = tidak disebut; Some(None) = dimatikan (`""`); Some(Some(_)) = alamat.
    cadangan: Option<Option<Server>>,
    simpan_kata_sandi: bool,
    /// None = berkas tidak memuat pin; Some(kosong) = pin dimatikan eksplisit.
    pin: Option<Pin>,
}

/// Isi `reporthub.json` → konfigurasi berkas.
pub fn urai_berkas(isi: &str) -> Result<Berkas, String> {
    let berkas: BerkasKonfigurasi = serde_json::from_str(isi).map_err(|e| {
        format!(
            "{NAMA_BERKAS} tidak sah ({e}). Format: {{\"server\": \"https://alamat:port\"}} \
             (opsional \"serverCadangan\", \"simpanKataSandi\": false, \
             \"kunciSha256\": [\"<sidik>\"], \"sertifikatSha256\": [\"<sidik>\"])"
        )
    })?;
    let utama = urai_alamat(&berkas.server)?;
    let cadangan = match berkas.server_cadangan.as_deref().map(str::trim) {
        None => None,
        Some("") => Some(None),
        Some(alamat) => {
            let c = urai_alamat(alamat).map_err(|e| format!("serverCadangan: {e}"))?;
            if c.asal() == utama.asal() {
                return Err("\"serverCadangan\" tidak boleh sama dengan \"server\"".into());
            }
            Some(Some(c))
        }
    };
    let urai = |daftar: Option<Vec<String>>| -> Result<Vec<_>, String> {
        daftar.unwrap_or_default().iter().map(|s| urai_sidik(s)).collect()
    };
    let pin = if berkas.sertifikat_sha256.is_none() && berkas.kunci_sha256.is_none() {
        None
    } else {
        let ada_https = utama.https() || matches!(&cadangan, Some(Some(c)) if c.https());
        if !ada_https {
            return Err("\"sertifikatSha256\"/\"kunciSha256\" hanya untuk server https://".into());
        }
        Some(Pin { sertifikat: urai(berkas.sertifikat_sha256)?, kunci: urai(berkas.kunci_sha256)? })
    };
    Ok(Berkas { utama, cadangan, simpan_kata_sandi: berkas.simpan_kata_sandi, pin })
}

/// Nilai bawaan yang ditanam saat build.
#[derive(Debug, Default)]
pub struct Bawaan<'a> {
    pub utama: Option<&'a str>,
    pub cadangan: Option<&'a str>,
    pub pin: Pin,
}

/// Konfigurasi akhir: server utama + server cadangan opsional, masing-masing dengan pinnya.
#[derive(Debug)]
pub struct Konfigurasi {
    pub utama: Server,
    pub cadangan: Option<Server>,
}

impl Konfigurasi {
    /// Server yang dibuka: utama, kecuali ada cadangan DAN utama tidak terjangkau.
    pub fn pilih(self, terjangkau: impl Fn(&Server) -> bool) -> Server {
        match self.cadangan {
            Some(cadangan) if !terjangkau(&self.utama) => cadangan,
            _ => self.utama,
        }
    }
}

/// Pin satu server:
/// - http → tanpa pin.
/// - berkas tanpa pin → pin bawaan build (hanya untuk alamat bawaan build).
/// - berkas dengan daftar kosong → pin dimatikan (hanya sertifikat yang dipercaya Windows).
/// - berkas dengan pin → pin berkas DITAMBAH pin bawaan (alamat bawaan) — tambalan di PC
///   tidak memutus pin bawaan rilis berikutnya.
fn pin_untuk(server: &Server, pin_berkas: &Option<Pin>, bawaan: &Pin, alamat_bawaan: bool) -> Pin {
    if !server.https() {
        return Pin::default();
    }
    let dari_bawaan = if alamat_bawaan { bawaan.clone() } else { Pin::default() };
    match pin_berkas {
        None => dari_bawaan,
        Some(p) if p.kosong() => Pin::default(),
        Some(p) => p.clone().gabung(&dari_bawaan),
    }
}

/// Padukan berkas konfigurasi (bila ada) dengan nilai bawaan build.
pub fn susun(berkas: Option<Berkas>, bawaan: &Bawaan) -> Result<Konfigurasi, String> {
    let bawaan_utama = bawaan.utama.map(urai_alamat).transpose()?;
    let bawaan_cadangan = bawaan.cadangan.map(urai_alamat).transpose()?;
    let asal_bawaan: Vec<String> = [&bawaan_utama, &bawaan_cadangan].into_iter().flatten().map(Server::asal).collect();

    let (utama, cadangan, simpan, pin_berkas) = match berkas {
        Some(b) => {
            let cadangan = match b.cadangan {
                Some(c) => c,
                // Tidak disebut: cadangan bawaan ikut hanya bila server utamanya sama dengan bawaan.
                None if bawaan_utama.as_ref().is_some_and(|u| u.asal() == b.utama.asal()) => bawaan_cadangan,
                None => None,
            };
            (b.utama, cadangan, b.simpan_kata_sandi, b.pin)
        }
        None => match bawaan_utama {
            Some(u) => (u, bawaan_cadangan, bawaan_simpan_kata_sandi(), None),
            None => {
                return Err(format!(
                    "Alamat server ReportHub belum diatur. Buat berkas {NAMA_BERKAS} di folder aplikasi berisi \
                     {{\"server\": \"https://alamat-server:port\"}}."
                ))
            }
        },
    };
    let siapkan = |mut s: Server, cadangan: bool| {
        let alamat_bawaan = asal_bawaan.contains(&s.asal());
        s.pin = pin_untuk(&s, &pin_berkas, &bawaan.pin, alamat_bawaan);
        s.simpan_kata_sandi = simpan;
        s.cadangan = cadangan;
        s
    };
    let cadangan = cadangan.filter(|c| c.asal() != utama.asal()).map(|c| siapkan(c, true));
    Ok(Konfigurasi { utama: siapkan(utama, false), cadangan })
}

/// Port TCP server menerima sambungan dalam `batas` (alamat IP langsung; nama host diresolusi).
pub fn terjangkau(server: &Server, batas: Duration) -> bool {
    server
        .asal
        .socket_addrs(|| None)
        .map(|alamat| alamat.iter().any(|a| TcpStream::connect_timeout(a, batas).is_ok()))
        .unwrap_or(false)
}

fn baca_berkas(jalur: &Path) -> Result<Option<String>, String> {
    let meta = match std::fs::metadata(jalur) {
        Ok(m) => m,
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(e) => return Err(format!("Tidak dapat membaca {}: {e}", jalur.display())),
    };
    if !meta.is_file() || meta.len() > MAKS_BYTES {
        return Err(format!("{} bukan berkas konfigurasi yang sah", jalur.display()));
    }
    std::fs::read_to_string(jalur)
        .map(Some)
        .map_err(|e| format!("Tidak dapat membaca {}: {e}", jalur.display()))
}

/// Lokasi berkas konfigurasi: folder tempat exe dipasang.
pub fn jalur_berkas() -> Option<PathBuf> {
    std::env::current_exe().ok()?.parent().map(|d| d.join(NAMA_BERKAS))
}

/// Muat konfigurasi: berkas konfigurasi bila ada, dipadukan dengan nilai bawaan build.
pub fn muat() -> Result<Konfigurasi, String> {
    let terisi = |v: &&str| !v.trim().is_empty();
    let bawaan = Bawaan {
        utama: option_env!("REPORTHUB_URL").filter(terisi),
        cadangan: option_env!("REPORTHUB_URL_CADANGAN").filter(terisi),
        pin: Pin {
            sertifikat: urai_daftar(option_env!("REPORTHUB_CERT_SHA256").unwrap_or(""))?,
            kunci: urai_daftar(option_env!("REPORTHUB_KEY_SHA256").unwrap_or(""))?,
        },
    };
    let berkas = match jalur_berkas() {
        Some(jalur) => baca_berkas(&jalur)?.map(|isi| urai_berkas(&isi)).transpose()?,
        None => None,
    };
    susun(berkas, &bawaan)
}

#[cfg(test)]
mod uji {
    use std::net::TcpListener;

    use super::*;
    use crate::sertifikat::Sidik;

    const PIN: &str = "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";
    const PIN2: &str = "AA:BB:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD";
    const KUNCI: &str = "555ca984861853f9172a4f7f7e700f28503ef063bb58ac8d5a1b25e1a6f6462c";
    const LAN: &str = "https://10.202.1.103:8444";
    const PUBLIK: &str = "https://27.124.79.180:8444";

    fn s(hex: &str) -> Sidik {
        urai_sidik(hex).unwrap()
    }

    fn bawaan<'a>(utama: Option<&'a str>, cadangan: Option<&'a str>, kunci: &[&str]) -> Bawaan<'a> {
        Bawaan { utama, cadangan, pin: Pin { sertifikat: vec![], kunci: kunci.iter().map(|k| s(k)).collect() } }
    }

    fn dari_berkas(isi: &str, b: &Bawaan) -> Konfigurasi {
        susun(Some(urai_berkas(isi).unwrap()), b).unwrap()
    }

    #[test]
    fn menerima_origin_http_dan_https() {
        let s = urai_alamat("http://10.202.100.127:3000").unwrap();
        assert_eq!(s.asal(), "http://10.202.100.127:3000");
        assert_eq!(s.url_awal().as_str(), "http://10.202.100.127:3000/desktop");
        assert!(!s.https());
        let h = urai_alamat(" https://reporthub.rsudboltim.go.id/ ").unwrap();
        assert_eq!(h.asal(), "https://reporthub.rsudboltim.go.id");
        assert!(h.https());
    }

    #[test]
    fn menolak_selain_origin_murni() {
        for v in [
            "",
            "10.0.0.5:3000",
            "ftp://10.0.0.5",
            "file:///C:/x",
            "javascript:alert(1)",
            "http://10.0.0.5:3000/dashboard",
            "http://10.0.0.5:3000/?x=1",
            "http://10.0.0.5:3000/#a",
            "http://admin:rahasia@10.0.0.5:3000",
            "http://",
        ] {
            assert!(urai_alamat(v).is_err(), "harus ditolak: {v:?}");
        }
    }

    #[test]
    fn berkas_konfigurasi_ketat() {
        assert_eq!(urai_berkas(r#"{"server":"http://10.0.0.5:3000"}"#).unwrap().utama.asal(), "http://10.0.0.5:3000");
        assert!(urai_berkas(r#"{"server":"http://10.0.0.5:3000","lain":1}"#).is_err());
        assert!(urai_berkas(r#"{"alamat":"http://10.0.0.5:3000"}"#).is_err());
        assert!(urai_berkas("bukan json").is_err());
    }

    #[test]
    fn tanpa_berkas_dan_tanpa_bawaan_galat_jelas() {
        let e = susun(None, &Bawaan::default()).unwrap_err();
        assert!(e.contains(NAMA_BERKAS));
    }

    #[test]
    fn pin_dari_berkas_hanya_https_dan_sidik_sah() {
        let k = dari_berkas(&format!(r#"{{"server":"{LAN}","sertifikatSha256":["{PIN}","{PIN2}"],"kunciSha256":["{KUNCI}"]}}"#), &Bawaan::default());
        assert_eq!(k.utama.pin().sertifikat.len(), 2);
        assert_eq!(k.utama.pin().kunci, vec![s(KUNCI)]);
        assert!(urai_berkas(&format!(r#"{{"server":"http://10.0.0.5:3000","sertifikatSha256":["{PIN}"]}}"#)).is_err());
        assert!(urai_berkas(&format!(r#"{{"server":"http://10.0.0.5:3000","kunciSha256":["{KUNCI}"]}}"#)).is_err());
        assert!(urai_berkas(r#"{"server":"https://10.0.0.5","kunciSha256":["bukan-sidik"]}"#).is_err());
        assert!(urai_berkas(&format!(r#"{{"server":"https://10.0.0.5","kunciSha256":"{KUNCI}"}}"#)).is_err());
    }

    #[test]
    fn pin_bawaan_build_hanya_untuk_alamat_bawaan() {
        let b = bawaan(Some(LAN), Some(PUBLIK), &[KUNCI]);
        // Tanpa berkas: utama & cadangan bawaan sama-sama dipin.
        let k = susun(None, &b).unwrap();
        assert_eq!(k.utama.pin().kunci, vec![s(KUNCI)]);
        assert_eq!(k.cadangan.as_ref().unwrap().pin().kunci, vec![s(KUNCI)]);
        // Berkas menunjuk server lain tanpa pin → pin bawaan TIDAK dibawa.
        let lain = dari_berkas(r#"{"server":"https://10.9.9.9"}"#, &b);
        assert!(lain.utama.pin().kosong());
        // Server sama lewat berkas (mis. hanya mematikan simpan sandi) → pin bawaan tetap.
        let sama = dari_berkas(&format!(r#"{{"server":"{LAN}","simpanKataSandi":false}}"#), &b);
        assert_eq!(sama.utama.pin().kunci, vec![s(KUNCI)]);
        // http tak pernah dipin.
        let http = susun(None, &bawaan(Some("http://10.0.0.5:3000"), None, &[KUNCI])).unwrap();
        assert!(http.utama.pin().kosong());
    }

    #[test]
    fn pin_berkas_ditambahkan_ke_pin_bawaan_dan_daftar_kosong_mematikan() {
        let b = bawaan(Some(LAN), None, &[KUNCI]);
        // Tambalan lama (pin sertifikat) di PC tidak memutus pin kunci rilis baru.
        let tambalan = dari_berkas(&format!(r#"{{"server":"{LAN}","sertifikatSha256":["{PIN}"]}}"#), &b);
        assert_eq!(tambalan.utama.pin().sertifikat, vec![s(PIN)]);
        assert_eq!(tambalan.utama.pin().kunci, vec![s(KUNCI)]);
        // Daftar kosong eksplisit = matikan pin (hanya sertifikat yang dipercaya Windows).
        let mati = dari_berkas(&format!(r#"{{"server":"{LAN}","sertifikatSha256":[],"kunciSha256":[]}}"#), &b);
        assert!(mati.utama.pin().kosong());
    }

    #[test]
    fn server_cadangan_dari_berkas_dan_bawaan() {
        let tanpa = Bawaan::default();
        // Dari berkas, ikut pin berkas.
        let k = dari_berkas(&format!(r#"{{"server":"{LAN}","serverCadangan":"{PUBLIK}","kunciSha256":["{KUNCI}"]}}"#), &tanpa);
        let c = k.cadangan.as_ref().unwrap();
        assert_eq!(c.asal(), PUBLIK);
        assert!(c.lewat_cadangan() && !k.utama.lewat_cadangan());
        assert_eq!(c.pin().kunci, vec![s(KUNCI)]);
        // Tidak boleh sama dengan server utama; alamat wajib origin murni.
        assert!(urai_berkas(&format!(r#"{{"server":"{LAN}","serverCadangan":"{LAN}/"}}"#)).is_err());
        assert!(urai_berkas(&format!(r#"{{"server":"{LAN}","serverCadangan":"{PUBLIK}/login"}}"#)).is_err());

        let b = bawaan(Some(LAN), Some(PUBLIK), &[KUNCI]);
        // Berkas dgn server utama sama & tanpa serverCadangan → cadangan bawaan ikut.
        let warisan = dari_berkas(&format!(r#"{{"server":"{LAN}","simpanKataSandi":false}}"#), &b);
        let c = warisan.cadangan.as_ref().unwrap();
        assert_eq!(c.asal(), PUBLIK);
        assert!(!c.simpan_kata_sandi(), "pengaturan berkas berlaku juga utk cadangan");
        // "" = matikan cadangan bawaan.
        assert!(dari_berkas(&format!(r#"{{"server":"{LAN}","serverCadangan":""}}"#), &b).cadangan.is_none());
        // Server utama lain → cadangan bawaan tidak ikut.
        assert!(dari_berkas(r#"{"server":"https://10.9.9.9"}"#, &b).cadangan.is_none());
    }

    #[test]
    fn pilih_cadangan_hanya_bila_utama_tak_terjangkau() {
        let b = bawaan(Some(LAN), Some(PUBLIK), &[]);
        assert_eq!(susun(None, &b).unwrap().pilih(|_| true).asal(), LAN);
        let dipilih = susun(None, &b).unwrap().pilih(|s| s.asal() != LAN);
        assert_eq!(dipilih.asal(), PUBLIK);
        assert!(dipilih.lewat_cadangan());
        // Tanpa cadangan: tidak diperiksa sama sekali, selalu utama.
        let tunggal = susun(None, &bawaan(Some(LAN), None, &[])).unwrap();
        assert_eq!(tunggal.pilih(|_| panic!("tak boleh memeriksa tanpa cadangan")).asal(), LAN);
    }

    #[test]
    fn terjangkau_memeriksa_port_tcp() {
        let pendengar = TcpListener::bind("127.0.0.1:0").unwrap();
        let port = pendengar.local_addr().unwrap().port();
        let hidup = urai_alamat(&format!("http://127.0.0.1:{port}")).unwrap();
        assert!(terjangkau(&hidup, Duration::from_millis(500)));
        drop(pendengar);
        assert!(!terjangkau(&hidup, Duration::from_millis(300)));
    }

    #[test]
    fn simpan_kata_sandi_bawaan_aktif_dan_bisa_dimatikan_it() {
        assert!(urai_alamat("http://10.0.0.5:3000").unwrap().simpan_kata_sandi());
        let b = Bawaan::default();
        assert!(dari_berkas(r#"{"server":"http://10.0.0.5:3000"}"#, &b).utama.simpan_kata_sandi());
        let mati = dari_berkas(r#"{"server":"http://10.0.0.5:3000","simpanKataSandi":false}"#, &b);
        assert!(!mati.utama.simpan_kata_sandi());
        assert_eq!(mati.utama.asal(), "http://10.0.0.5:3000");
        assert!(urai_berkas(r#"{"server":"http://10.0.0.5:3000","simpanKataSandi":"tidak"}"#).is_err());
        assert!(urai_berkas(r#"{"server":"bukan-url","simpanKataSandi":false}"#).is_err());
    }

    #[test]
    fn origin_dicocokkan_lengkap_termasuk_port_dan_skema() {
        let s = urai_alamat("http://10.0.0.5:3000").unwrap();
        assert!(s.cocok(&Url::parse("http://10.0.0.5:3000/form-rm/isian/abc?x=1").unwrap()));
        assert!(s.cocok(&Url::parse("blob:http://10.0.0.5:3000/1b4e28ba-2fa1-11d2").unwrap()));
        for v in [
            "http://10.0.0.5:3001/",
            "https://10.0.0.5:3000/",
            "http://10.0.0.6:3000/",
            "http://10.0.0.5.evil.com:3000/",
            "about:blank",
            "data:text/html,hai",
            "blob:http://evil.com/x",
        ] {
            assert!(!s.cocok(&Url::parse(v).unwrap()), "bukan origin server: {v}");
        }
    }

    #[test]
    fn argumen_browser_hanya_melonggarkan_origin_server_saat_http() {
        let http = urai_alamat("http://10.0.0.5:3000").unwrap();
        assert_eq!(
            http.argumen_browser(),
            "--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection --unsafely-treat-insecure-origin-as-secure=http://10.0.0.5:3000"
        );
        let https = urai_alamat("https://rs.example").unwrap();
        assert!(!https.argumen_browser().contains("unsafely"));
    }

    #[test]
    fn endpoint_pembaruan_di_server_sendiri() {
        let s = urai_alamat("http://10.0.0.5:3000").unwrap();
        assert_eq!(
            s.endpoint_pembaruan("windows", "x86_64", "1.0.0").as_str(),
            "http://10.0.0.5:3000/api/desktop/pembaruan/windows/x86_64/1.0.0"
        );
    }
}
