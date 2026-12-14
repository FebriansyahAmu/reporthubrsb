fn main() {
    // Alamat bawaan server ikut ditanam ke biner; build ulang bila berubah.
    println!("cargo:rerun-if-env-changed=REPORTHUB_URL");
    println!("cargo:rerun-if-env-changed=REPORTHUB_URL_CADANGAN");
    println!("cargo:rerun-if-env-changed=REPORTHUB_CERT_SHA256");
    println!("cargo:rerun-if-env-changed=REPORTHUB_KEY_SHA256");
    tauri_build::build()
}
