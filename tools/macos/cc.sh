#!/bin/sh
# C-compiler wrapper that lets Blood link an Apple silicon program on Linux with LLVM's ld64.lld.
# Set BLOOD_CC to this file and build with `--target aarch64-apple-darwin`. The linker signs ad hoc.
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
case " $* " in
  *arm64-apple*)
    case " $* " in *" -c "*|*" -S "*|*" -emit-llvm "*) exec clang "$@" ;; esac
    lld=${PLASMA_LD64:-$(command -v ld64.lld || ls /usr/lib/llvm-*/bin/ld64.lld 2>/dev/null | tail -1)}
    exec clang "$@" "-fuse-ld=$lld" -isysroot "$here/sdk" "-L$here/sdk/usr/lib" -nostdlib -lSystem \
      -mlinker-version=907 -Wl,-undefined,dynamic_lookup ;;
esac
exec clang "$@"
