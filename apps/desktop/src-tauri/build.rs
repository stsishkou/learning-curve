#[path = "src/address.rs"]
mod address;

fn main() {
    println!("cargo:rerun-if-env-changed=LC_DESKTOP_URL");
    let given = std::env::var("LC_DESKTOP_URL").ok();
    let local = std::env::var_os("CARGO_FEATURE_LOCAL").is_some();
    match address::checked(given.as_deref(), local) {
        Ok(address) => println!("cargo:rustc-env=LC_DESKTOP_ADDRESS={address}"),
        Err(why) => panic!("{why}"),
    }
    tauri_build::build();
}
