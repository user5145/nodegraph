#[cfg(feature = "uniffi")]
uniffi::setup_scaffolding!();

mod api;
mod vo;
mod domain;
mod lambda_input;
mod printable_text;
mod wasm_service;

pub use api::*;
pub use vo::*;

pub fn greeting() -> &'static str {
    "Hello, world!"
}

#[cfg(test)]
mod tests {
    use super::greeting;

    #[test]
    fn greets_the_world() {
        assert_eq!(greeting(), "Hello, world!");
    }
}
