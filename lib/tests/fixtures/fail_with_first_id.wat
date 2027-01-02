;; A lambda of the lambda WIT world (wit/lambda.wit): fails, giving the id of the first value it gets
;; as its reason, or returns 0 when it gets none. Carries a string both ways.
(module
  (memory (export "memory") 1)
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
    (if (i32.eqz (local.get $count))
      (then
        (i32.store8 (i32.const 0) (i32.const 0))
        (i32.store8 (i32.const 8) (i32.const 0))
        (f64.store (i32.const 16) (f64.const 0))
        (return (i32.const 0))))
    ;; result: case error at 0, the string at 8; it points at the first input's id (pointer, length)
    (i32.store8 (i32.const 0) (i32.const 1))
    (i32.store (i32.const 8) (i32.load (local.get $inputs)))
    (i32.store (i32.const 12) (i32.load offset=4 (local.get $inputs)))
    (i32.const 0))

  (func (export "cabi_post_calculate") (param $result i32)
    (global.set $next (i32.const 64))))
