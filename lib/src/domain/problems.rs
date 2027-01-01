use derive_more::Deref;

use crate::vo::ValidationStatus;

/// What's wrong with a definition, as hosts and the editor get it. Messages quote names from the
/// definition, which anyone may have written: control characters are replaced so a name can't
/// forge a log line, each message is cut short and only the first ones are kept.
#[derive(Debug, Clone, PartialEq, Deref)]
pub(crate) struct Problems(Vec<String>);

impl Problems {
    const MAX_PROBLEMS: usize = 100;
    const MAX_LENGTH: usize = 300;

    pub(crate) fn new(problems: Vec<String>) -> Self {
        let hidden = problems.len().saturating_sub(Self::MAX_PROBLEMS);
        let mut shown: Vec<String> = problems
            .into_iter()
            .take(Self::MAX_PROBLEMS)
            .map(|problem| {
                let printable: String = problem
                    .chars()
                    .map(|c| if c.is_control() || c == '\u{2028}' || c == '\u{2029}' { '?' } else { c })
                    .collect();
                if printable.chars().count() <= Self::MAX_LENGTH {
                    printable
                } else {
                    printable.chars().take(Self::MAX_LENGTH - 1).chain(['…']).collect()
                }
            })
            .collect();
        if hidden > 0 {
            shown.push(format!("and {hidden} more problems"));
        }
        Self(shown)
    }

    /// OK when there are none; otherwise one problem per line.
    pub(crate) fn to_validation_status(&self) -> ValidationStatus {
        if self.0.is_empty() {
            ValidationStatus::OK {}
        } else {
            ValidationStatus::Incorrect { reason: self.0.join("\n") }
        }
    }
}
