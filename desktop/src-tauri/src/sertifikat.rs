//! Pin sertifikat HTTPS server ReportHub (server memakai sertifikat yang tidak dipercaya
//! Windows untuk alamat yang dibuka: self-signed, atau Let's Encrypt untuk IP publik
//! padahal aplikasi membuka IP LAN).
//!
//! Aplikasi hanya menerima sertifikat yang cocok dengan salah satu pin — bukan "abaikan
//! galat sertifikat". Dua jenis pin (cukup salah satu cocok):
//! - **Sidik sertifikat**: SHA-256 atas DER sertifikat server. Berubah setiap sertifikat
//!   diperpanjang.
//! - **Sidik kunci publik** (SPKI): SHA-256 atas DER `SubjectPublicKeyInfo` — sama dengan
//!   `openssl x509 -pubkey -noout | openssl pkey -pubin -outform DER | openssl dgst -sha256`.
//!   TETAP selama server memakai kunci yang sama (certbot `reuse_key = True`), walau
//!   sertifikatnya diperpanjang tiap beberapa hari.
//!
//! Penerapan:
//! - WebView2: galat sertifikat diizinkan hanya untuk origin server DAN pin yang cocok
//!   (`lib.rs`); sertifikat yang memang sah menurut Windows tetap diterima seperti biasa.
//! - Updater: klien rustls dengan pemeriksa sendiri — sertifikat wajib cocok pin dan
//!   tanda tangan jabat-tangan TLS tetap diverifikasi (server benar memegang kunci privatnya).
//!   Kunci untuk pin diurai dengan `rustls-webpki`, pengurai yang sama dengan yang dipakai
//!   pemeriksaan tanda tangan itu, jadi kunci yang dicocokkan = kunci yang menandatangani.

use std::sync::Arc;

use base64::Engine;
use rustls::client::danger::{HandshakeSignatureValid, ServerCertVerified, ServerCertVerifier};
use rustls::crypto::{verify_tls12_signature, verify_tls13_signature, CryptoProvider};
use rustls::pki_types::{CertificateDer, ServerName, UnixTime};
use rustls::{CertificateError, DigitallySignedStruct, SignatureScheme};
use sha2::{Digest, Sha256};

pub type Sidik = [u8; 32];

/// Sidik SHA-256 dalam hex (64 digit; boleh dipisah `:` atau spasi, huruf besar/kecil).
pub fn urai_sidik(teks: &str) -> Result<Sidik, String> {
    let hex: String = teks.chars().filter(|c| !matches!(c, ':' | ' ')).collect();
    if hex.len() != 64 || !hex.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err(format!("Sidik tidak sah: \"{}\" (harus SHA-256, 64 digit hex)", teks.trim()));
    }
    let mut hasil = [0u8; 32];
    for (i, b) in hasil.iter_mut().enumerate() {
        *b = u8::from_str_radix(&hex[i * 2..i * 2 + 2], 16).map_err(|_| "Sidik tidak sah".to_string())?;
    }
    Ok(hasil)
}

/// Daftar sidik dipisah koma (nilai bawaan build). Kosong → daftar kosong.
pub fn urai_daftar(teks: &str) -> Result<Vec<Sidik>, String> {
    teks.split(',').map(str::trim).filter(|s| !s.is_empty()).map(urai_sidik).collect()
}

/// Sidik dalam hex huruf kecil (untuk pesan ke IT).
pub fn hex(sidik: &Sidik) -> String {
    sidik.iter().map(|b| format!("{b:02x}")).collect()
}

pub fn sidik_der(der: &[u8]) -> Sidik {
    Sha256::digest(der).into()
}

/// Sidik SHA-256 kunci publik (DER `SubjectPublicKeyInfo` lengkap, termasuk SEQUENCE luar).
/// None bila DER bukan sertifikat X.509 yang bisa diurai.
pub fn sidik_kunci(der: &[u8]) -> Option<Sidik> {
    let der = CertificateDer::from(der);
    let sertifikat = webpki::EndEntityCert::try_from(&der).ok()?;
    Some(Sha256::digest(sertifikat.subject_public_key_info().as_ref()).into())
}

/// DER dari sertifikat PEM (bentuk yang diberikan WebView2).
pub fn der_dari_pem(pem: &str) -> Option<Vec<u8>> {
    let isi: String = pem.lines().map(str::trim).filter(|b| !b.is_empty() && !b.starts_with("-----")).collect();
    base64::engine::general_purpose::STANDARD.decode(isi).ok()
}

/// Sidik cocok dengan salah satu pin (pembanding waktu-tetap).
pub fn cocok(sidik: &Sidik, pin: &[Sidik]) -> bool {
    pin.iter().any(|p| p.iter().zip(sidik).fold(0u8, |acc, (a, b)| acc | (a ^ b)) == 0)
}

/// Pin yang dipercaya untuk satu server: sertifikat diterima bila sidik sertifikatnya
/// ATAU sidik kunci publiknya tercantum.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Pin {
    pub sertifikat: Vec<Sidik>,
    pub kunci: Vec<Sidik>,
}

impl Pin {
    /// Tanpa pin: hanya sertifikat yang dipercaya Windows.
    pub fn kosong(&self) -> bool {
        self.sertifikat.is_empty() && self.kunci.is_empty()
    }

    /// Gabungan dua pin (tanpa duplikat).
    pub fn gabung(mut self, lain: &Pin) -> Pin {
        for s in &lain.sertifikat {
            if !self.sertifikat.contains(s) {
                self.sertifikat.push(*s);
            }
        }
        for k in &lain.kunci {
            if !self.kunci.contains(k) {
                self.kunci.push(*k);
            }
        }
        self
    }

    /// Sertifikat (DER) diterima pin ini.
    pub fn cocok_der(&self, der: &[u8]) -> bool {
        let lewat_sertifikat = cocok(&sidik_der(der), &self.sertifikat);
        // Kunci hanya diurai bila memang ada pin kunci (DER rusak → tidak cocok).
        let lewat_kunci = !self.kunci.is_empty() && sidik_kunci(der).is_some_and(|k| cocok(&k, &self.kunci));
        lewat_sertifikat || lewat_kunci
    }
}

#[derive(Debug)]
struct PemeriksaPin {
    pin: Pin,
    penyedia: Arc<CryptoProvider>,
}

impl ServerCertVerifier for PemeriksaPin {
    fn verify_server_cert(
        &self,
        sertifikat: &CertificateDer<'_>,
        _perantara: &[CertificateDer<'_>],
        _nama: &ServerName<'_>,
        _ocsp: &[u8],
        _sekarang: UnixTime,
    ) -> Result<ServerCertVerified, rustls::Error> {
        if self.pin.cocok_der(sertifikat.as_ref()) {
            Ok(ServerCertVerified::assertion())
        } else {
            Err(rustls::Error::InvalidCertificate(CertificateError::ApplicationVerificationFailure))
        }
    }

    fn verify_tls12_signature(
        &self,
        pesan: &[u8],
        sertifikat: &CertificateDer<'_>,
        ttd: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        verify_tls12_signature(pesan, sertifikat, ttd, &self.penyedia.signature_verification_algorithms)
    }

    fn verify_tls13_signature(
        &self,
        pesan: &[u8],
        sertifikat: &CertificateDer<'_>,
        ttd: &DigitallySignedStruct,
    ) -> Result<HandshakeSignatureValid, rustls::Error> {
        verify_tls13_signature(pesan, sertifikat, ttd, &self.penyedia.signature_verification_algorithms)
    }

    fn supported_verify_schemes(&self) -> Vec<SignatureScheme> {
        self.penyedia.signature_verification_algorithms.supported_schemes()
    }
}

/// Konfigurasi TLS klien yang HANYA mempercayai sertifikat yang cocok dengan `pin`.
pub fn konfigurasi_tls(pin: Pin) -> Result<rustls::ClientConfig, String> {
    let penyedia = Arc::new(rustls::crypto::ring::default_provider());
    let config = rustls::ClientConfig::builder_with_provider(penyedia.clone())
        .with_safe_default_protocol_versions()
        .map_err(|e| format!("TLS: {e}"))?
        .dangerous()
        .with_custom_certificate_verifier(Arc::new(PemeriksaPin { pin, penyedia }))
        .with_no_client_auth();
    Ok(config)
}

#[cfg(test)]
mod uji {
    use super::*;

    const HEX: &str = "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08"; // sha256("test")

    // Sertifikat UJI buatan sendiri (kunci acak sekali pakai, bukan milik server RS).
    // `ec2` = "perpanjangan" `ec` dengan KUNCI YANG SAMA → sidik sertifikat beda, kunci sama.
    // Sidik pembanding dihitung dengan openssl (lihat dok modul).
    const EC: &str = include_str!("uji/ec.crt");
    const EC2: &str = include_str!("uji/ec2.crt");
    const RSA: &str = include_str!("uji/rsa.crt");
    const EC_SERTIFIKAT: &str = "df8fffa199a74f823271a8179f9cbd48dd87bdf3cdefb9c7b820c5201d2723f5";
    const EC2_SERTIFIKAT: &str = "f43b2ec135da80211a41347a7a804608ee75be1202538d64b071b8751941531e";
    const EC_KUNCI: &str = "555ca984861853f9172a4f7f7e700f28503ef063bb58ac8d5a1b25e1a6f6462c";
    const RSA_KUNCI: &str = "9261792814eb50feb93d88f32cba3e0f6fdcf6e90a8e82deb4af49f70523b8ec";

    fn der(pem: &str) -> Vec<u8> {
        der_dari_pem(pem).expect("PEM uji sah")
    }

    fn s(hex: &str) -> Sidik {
        urai_sidik(hex).unwrap()
    }

    #[test]
    fn urai_sidik_menerima_hex_dengan_pemisah() {
        let a = urai_sidik(HEX).unwrap();
        assert_eq!(a, sidik_der(b"test"));
        let titik_dua: String = HEX.as_bytes().chunks(2).map(|c| std::str::from_utf8(c).unwrap().to_uppercase()).collect::<Vec<_>>().join(":");
        assert_eq!(urai_sidik(&titik_dua).unwrap(), a);
        assert_eq!(hex(&a), HEX);
        for salah in ["", "abc", &HEX[..62], &format!("{HEX}00"), &HEX.replace('9', "g")] {
            assert!(urai_sidik(salah).is_err(), "harus ditolak: {salah:?}");
        }
    }

    #[test]
    fn daftar_dipisah_koma_dan_kosong_berarti_tanpa_pin() {
        assert!(urai_daftar("").unwrap().is_empty());
        assert!(urai_daftar("  ,  ").unwrap().is_empty());
        assert_eq!(urai_daftar(&format!("{HEX}, {HEX}")).unwrap().len(), 2);
        assert!(urai_daftar(&format!("{HEX},bukan")).is_err());
    }

    #[test]
    fn der_dari_pem_sesuai_isi_base64() {
        let isi = b"isi-der-uji-sertifikat";
        let b64 = base64::engine::general_purpose::STANDARD.encode(isi);
        let pem = format!("-----BEGIN CERTIFICATE-----\r\n{}\r\n{}\r\n-----END CERTIFICATE-----\r\n", &b64[..10], &b64[10..]);
        assert_eq!(der_dari_pem(&pem).as_deref(), Some(&isi[..]));
        assert_eq!(der_dari_pem("-----BEGIN CERTIFICATE-----\n@@@\n-----END CERTIFICATE-----"), None);
    }

    #[test]
    fn sidik_sama_dengan_openssl() {
        assert_eq!(hex(&sidik_der(&der(EC))), EC_SERTIFIKAT);
        assert_eq!(hex(&sidik_der(&der(EC2))), EC2_SERTIFIKAT);
        // Kunci: ECDSA P-256 (panjang DER pendek) & RSA-2048 (panjang DER bentuk panjang).
        assert_eq!(sidik_kunci(&der(EC)).map(|k| hex(&k)).as_deref(), Some(EC_KUNCI));
        assert_eq!(sidik_kunci(&der(RSA)).map(|k| hex(&k)).as_deref(), Some(RSA_KUNCI));
        // Perpanjangan dgn kunci sama → sidik kunci tetap.
        assert_eq!(sidik_kunci(&der(EC2)), sidik_kunci(&der(EC)));
        assert_eq!(sidik_kunci(b"bukan sertifikat"), None);
    }

    #[test]
    fn cocok_hanya_bila_sidik_tercantum() {
        let a = sidik_der(b"a");
        let b = sidik_der(b"b");
        assert!(cocok(&a, &[b, a]));
        assert!(!cocok(&a, &[b]));
        assert!(!cocok(&a, &[]));
    }

    #[test]
    fn pin_kunci_bertahan_saat_sertifikat_diperpanjang() {
        let pin_kunci = Pin { sertifikat: vec![], kunci: vec![s(EC_KUNCI)] };
        assert!(pin_kunci.cocok_der(&der(EC)));
        assert!(pin_kunci.cocok_der(&der(EC2)), "sertifikat baru, kunci sama → tetap diterima");
        assert!(!pin_kunci.cocok_der(&der(RSA)), "kunci lain → ditolak");
        assert!(!pin_kunci.cocok_der(b"bukan sertifikat"));

        let pin_sertifikat = Pin { sertifikat: vec![s(EC_SERTIFIKAT)], kunci: vec![] };
        assert!(pin_sertifikat.cocok_der(&der(EC)));
        assert!(!pin_sertifikat.cocok_der(&der(EC2)), "pin sertifikat putus saat diperpanjang");

        assert!(Pin::default().kosong());
        assert!(!Pin::default().cocok_der(&der(EC)));
    }

    #[test]
    fn gabung_pin_tanpa_duplikat() {
        let a = Pin { sertifikat: vec![s(EC_SERTIFIKAT)], kunci: vec![s(EC_KUNCI)] };
        let b = Pin { sertifikat: vec![s(EC_SERTIFIKAT), s(EC2_SERTIFIKAT)], kunci: vec![s(RSA_KUNCI)] };
        let g = a.gabung(&b);
        assert_eq!(g.sertifikat, vec![s(EC_SERTIFIKAT), s(EC2_SERTIFIKAT)]);
        assert_eq!(g.kunci, vec![s(EC_KUNCI), s(RSA_KUNCI)]);
    }

    #[test]
    fn pemeriksa_menolak_sertifikat_lain() {
        let penyedia = Arc::new(rustls::crypto::ring::default_provider());
        let nama = ServerName::try_from("10.202.1.103").unwrap();
        let ec = CertificateDer::from(der(EC));
        let ec2 = CertificateDer::from(der(EC2));
        let rsa = CertificateDer::from(der(RSA));

        let p = PemeriksaPin { pin: Pin { sertifikat: vec![], kunci: vec![s(EC_KUNCI)] }, penyedia: penyedia.clone() };
        assert!(p.verify_server_cert(&ec, &[], &nama, &[], UnixTime::now()).is_ok());
        assert!(p.verify_server_cert(&ec2, &[], &nama, &[], UnixTime::now()).is_ok());
        assert!(p.verify_server_cert(&rsa, &[], &nama, &[], UnixTime::now()).is_err());

        let palsu = CertificateDer::from(b"sertifikat-penyerang".to_vec());
        let q = PemeriksaPin { pin: Pin { sertifikat: vec![sidik_der(b"sertifikat-server")], kunci: vec![] }, penyedia };
        assert!(q.verify_server_cert(&CertificateDer::from(b"sertifikat-server".to_vec()), &[], &nama, &[], UnixTime::now()).is_ok());
        assert!(q.verify_server_cert(&palsu, &[], &nama, &[], UnixTime::now()).is_err());
        assert!(konfigurasi_tls(Pin { sertifikat: vec![], kunci: vec![s(EC_KUNCI)] }).is_ok());
    }
}
