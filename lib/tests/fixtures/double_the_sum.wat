;; A lambda of the lambda WIT world (wit/lambda.wit): doubles the sum of every value it gets.
(module
  (memory (export "memory") 1)
  ;; the result lives at 0; memory handed out by cabi_realloc starts after it
  (global $next (mut i32) (i32.const 64))

  (func (export "cabi_realloc") (param $old i32) (param $old_size i32) (param $align i32) (param $size i32) (result i32)
    (local $at i32)
    ;; the next free byte, rounded up to $align (a power of two)
    (local.set $at
      (i32.and
        (i32.add (global.get $next) (i32.sub (local.get $align) (i32.const 1)))
        (i32.sub (i32.const 0) (local.get $align))))
    (global.set $next (i32.add (local.get $at) (local.get $size)))
    (local.get $at))

  (func (export "calculate") (param $inputs i32) (param $count i32) (result i32)
    (local $i i32)
    (local $sum f64)
    (block $done
      (loop $each_input
        (br_if $done (i32.ge_u (local.get $i) (local.get $count)))
        ;; an input is 24 bytes; its number-value sits 16 bytes in
        (local.set $sum
          (f64.add
            (local.get $sum)
            (f64.load offset=16 (i32.add (local.get $inputs) (i32.mul (local.get $i) (i32.const 24))))))
        (local.set $i (i32.add (local.get $i) (i32.const 1)))
        (br $each_input)))
    ;; result: case ok at 0, input-value case number-value at 8, the number at 16
    (i32.store8 (i32.const 0) (i32.const 0))
    (i32.store8 (i32.const 8) (i32.const 0))
    (f64.store (i32.const 16) (f64.mul (local.get $sum) (f64.const 2)))
    (i32.const 0))

  ;; the call is over: hand out the inputs' memory again
  (func (export "cabi_post_calculate") (param $result i32)
    (global.set $next (i32.const 64))))
