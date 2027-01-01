use derive_more::Deref;

/// How often a loop may run, taken from JavaScript as a number and checked here: passed as a `u32`,
/// -1 would arrive as 4294967295 (the generated code writes it with `DataView.setUint32`), leaving
/// the loops with no practical limit.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deref)]
pub(crate) struct LoopLimit(u32);

impl TryFrom<f64> for LoopLimit {
    type Error = LoopLimitError;

    fn try_from(runs: f64) -> Result<Self, Self::Error> {
        let is_whole_u32 = runs.fract() == 0.0 && (0.0..=f64::from(u32::MAX)).contains(&runs);
        if is_whole_u32 {
            Ok(Self(runs as u32))
        } else {
            Err(LoopLimitError::NotAWholeU32 { runs })
        }
    }
}

/// Thrown in JavaScript with this message.
#[derive(Debug, PartialEq, thiserror::Error, uniffi::Error)]
#[uniffi(flat_error)]
pub enum LoopLimitError {
    #[error("maxLoopRuns must be a whole number from 0 to 4294967295; got {runs}")]
    NotAWholeU32 { runs: f64 },
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn given_a_whole_number_in_range_when_checked_then_it_is_the_limit() {
        // given
        let runs = [0.0, 100.0, 4_294_967_295.0];

        // when
        let limits = runs.map(LoopLimit::try_from);

        // then
        assert_eq!(limits, [Ok(LoopLimit(0)), Ok(LoopLimit(100)), Ok(LoopLimit(u32::MAX))]);
    }

    #[test]
    fn given_a_number_that_isnt_a_whole_u32_when_checked_then_it_is_refused() {
        // given
        let runs = [-1.0, 1.5, f64::NAN, f64::INFINITY, 4_294_967_296.0];

        // when
        let refused = runs.map(|run| LoopLimit::try_from(run).is_err());

        // then
        assert_eq!(refused, [true; 5]);
    }
}
