use super::block_trait::BlockTrait;
use super::change_variable::ChangeVariable;
use super::repeat_loop::RepeatLoop;
use super::search_loop::SearchLoop;
use super::threshold_block::ThresholdBlock;

/// A block works out one value from its inputs. The other kinds change what a run does, so the
/// canvas run handles them itself: a threshold decides which of its inputs is needed, a variable
/// change makes a new copy of the variables, and loops run the canvases inside them.
pub(crate) enum NodeKind {
    Block(Box<dyn BlockTrait>),
    Threshold(ThresholdBlock),
    SearchLoop(SearchLoop),
    RepeatLoop(RepeatLoop),
    ChangeVariable(ChangeVariable),
}
