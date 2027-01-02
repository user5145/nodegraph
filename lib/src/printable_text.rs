/// Text someone else wrote, made safe to show: control characters and line separators become `?`,
/// so it can't forge a log line, and it's cut short after `max_chars`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub(crate) struct PrintableText(String);

impl PrintableText {
    pub(crate) fn new(text: &str, max_chars: usize) -> Self {
        let printable: String = text
            .chars()
            .map(|c| if c.is_control() || c == '\u{2028}' || c == '\u{2029}' { '?' } else { c })
            .collect();
        if printable.chars().count() <= max_chars {
            Self(printable)
        } else {
            Self(printable.chars().take(max_chars.saturating_sub(1)).chain(['…']).collect())
        }
    }

    pub(crate) fn into_string(self) -> String {
        self.0
    }
}
