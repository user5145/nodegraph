;; A lambda of the lambda WIT world (wit/lambda.wit): adds one to its own global and returns it,
;; ignoring what it gets, so each call sees what the last one left.
(module
  (memory (export "memory") 1)
  (global $count (mut f64) (f64.const 0))
  ;; the result lives at 0; memory handed out by cabi_realloc starts after it
  (global $next (mut i32) (i32.const 64))

  (func (export "cabi_realloc") (param $old i32) (param $old_size i32) (param $align i32) (param $size i32) (result i32)
    (local $at i32)
    (local.set $at
      (i32.and
        (i32.add (global.get $next) (i32.sub (local.get $align) (i32.const 1)))
        (i32.sub (i32.const 0) (local.get $align))))
    (global.set $next (i32.add (local.get $at) (local.get $size)))
    (local.get $at))

  (func (export "calculate") (param $inputs i32) (param $count i32) (result i32)
    (global.set $count (f64.add (global.get $count) (f64.const 1)))
    (i32.store8 (i32.const 0) (i32.const 0))
    (i32.store8 (i32.const 8) (i32.const 0))
    (f64.store (i32.const 16) (global.get $count))
    (i32.const 0))

  (func (export "cabi_post_calculate") (param $result i32)
    (global.set $next (i32.const 64))))
