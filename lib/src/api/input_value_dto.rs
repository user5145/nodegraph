/// A value passed between blocks. Numbers only for now; other kinds are added as more variants.
#[derive(Debug, Clone, PartialEq)]
pub enum InputValueDto {
    NumberValue(f64),
}