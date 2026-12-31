mod api;
mod vo;
mod domain;

pub use api::*;
pub use vo::InputId;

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
