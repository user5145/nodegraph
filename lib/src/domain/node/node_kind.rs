use super::block_trait::BlockTrait;
use super::change_variable::ChangeVariable;
use super::repeat_loop::RepeatLoop;
use super::search_loop::SearchLoop;

/// A block works out one value from its inputs; the other kinds drive the canvases inside loops,
/// so the aggregate runs them itself.
pub(crate) enum NodeKind {
    Block(Box<dyn BlockTrait>),
    SearchLoop(SearchLoop),
    RepeatLoop(RepeatLoop),
    ChangeVariable(ChangeVariable),
}
