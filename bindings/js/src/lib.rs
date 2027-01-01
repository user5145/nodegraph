//! The nodegraph library for JavaScript and TypeScript: the library compiled to Wasm behind an
//! [`AlgorithmFacade`] class, with every type it takes and returns declared in the generated `.d.ts`.
//!
//! The types here mirror the library's DTOs with camelCase fields, because serde can't be derived
//! on the library's own types from outside it.

mod algorithm_facade;
mod host_lambda;
mod input_value_dto;
mod loop_limit;
mod schema_dto;
mod schema_params_dto;
mod vo;

pub use algorithm_facade::AlgorithmFacade;
