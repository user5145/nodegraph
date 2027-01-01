use crate::vo::NodeResult;

/// A ranged search loop's candidates: start, start + interval, … up to end, inclusive only when a
/// step lands on it. Read when the loop starts, so blocks around it may set all three.
pub(crate) struct CandidateRange {
    start: f64,
    end: f64,
    interval: f64,
}

impl CandidateRange {
    /// Absorbs float error, so 0 to 1 every 0.1 still reaches 1.
    const EPSILON: f64 = 1e-9;
    /// Values are rounded to 10 decimals, so 0.1 steps don't drift.
    const SCALE: f64 = 1e10;

    pub(crate) fn new(start: f64, end: f64, interval: f64) -> Self {
        Self { start, end, interval }
    }

    /// At most `limit` values. A range ending before its start is out of range: it rules out only
    /// the candidate it happens in. One that can't step, or steps past `limit`, is an error: the
    /// limit keeps a range read at run time from making a search without end.
    pub(crate) fn values(&self, limit: u32) -> Result<Vec<f64>, NodeResult> {
        let (start, end, interval) = (self.start, self.end, self.interval);
        if !start.is_finite() || !end.is_finite() || !interval.is_finite() {
            return Err(NodeResult::Error {
                reason: format!("the range needs numbers: start {start}, end {end}, interval {interval}"),
            });
        }
        if interval <= 0.0 {
            return Err(NodeResult::Error { reason: format!("the range needs an interval above 0, not {interval}") });
        }
        if end < start {
            return Err(NodeResult::OutOfRange { reason: format!("the range ends at {end}, before its start {start}") });
        }
        // Counted before any value is made, so an oversized range never allocates its values.
        let count = ((end - start) / interval + Self::EPSILON).floor() + 1.0;
        if count > f64::from(limit) {
            return Err(NodeResult::Error { reason: format!("the range makes {count} candidates; the limit is {limit}") });
        }
        Ok((0..count as u32)
            .map(|index| ((start + f64::from(index) * interval) * Self::SCALE).round() / Self::SCALE)
            .collect())
    }
}

#[cfg(test)]
mod tests {
    use super::CandidateRange;
    use crate::vo::NodeResult;

    #[test]
    fn given_tenth_steps_when_stepping_then_the_end_is_reached_without_drift() {
        // given
        let range = CandidateRange::new(0.0, 1.0, 0.1);

        // when
        let values = range.values(100);

        // then
        let values = values.expect("the range steps");
        assert_eq!(values.len(), 11);
        assert_eq!(values[3], 0.3);
        assert_eq!(values[10], 1.0);
    }

    #[test]
    fn given_an_end_before_the_start_when_stepping_then_it_is_out_of_range() {
        // given
        let range = CandidateRange::new(5.0, 1.0, 1.0);

        // when
        let values = range.values(100);

        // then
        assert!(matches!(values, Err(NodeResult::OutOfRange { .. })));
    }

    #[test]
    fn given_more_values_than_the_limit_when_stepping_then_it_is_an_error() {
        // given
        let range = CandidateRange::new(0.0, 1_000_000.0, 1.0);

        // when
        let values = range.values(500);

        // then
        assert!(matches!(values, Err(NodeResult::Error { .. })));
    }
}
