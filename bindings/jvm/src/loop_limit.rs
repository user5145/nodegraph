use derive_more::Deref;

/// How often a loop may run, taken from the JVM as a `long` and checked here: as a `u32` parameter
/// it would be Kotlin's `UInt`, which Java can't pass.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deref)]
pub(crate) struct LoopLimit(u32);

impl TryFrom<i64> for LoopLimit {
    type Error = LoopLimitError;

    fn try_from(runs: i64) -> Result<Self, Self::Error> {
        u32::try_from(runs)
            .map(Self)
            .map_err(|_| LoopLimitError::OutOfRange { runs })
    }
}

/// Thrown on the JVM with this message.
#[derive(Debug, PartialEq, thiserror::Error, uniffi::Error)]
#[uniffi(flat_error)]
pub enum LoopLimitError {
    #[error("maxLoopRuns must be from 0 to 4294967295; got {runs}")]
    OutOfRange { runs: i64 },
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn given_a_number_in_range_when_checked_then_it_is_the_limit() {
        // given
        let runs = [0, 100, 4_294_967_295];

        // when
        let limits = runs.map(LoopLimit::try_from);

        // then
        assert_eq!(limits, [Ok(LoopLimit(0)), Ok(LoopLimit(100)), Ok(LoopLimit(u32::MAX))]);
    }

    #[test]
    fn given_a_number_out_of_range_when_checked_then_it_is_refused() {
        // given
        let runs = [-1, 4_294_967_296];

        // when
        let refused = runs.map(|run| LoopLimit::try_from(run).is_err());

        // then
        assert_eq!(refused, [true; 2]);
    }
}
