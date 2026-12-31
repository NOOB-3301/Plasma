# Plasma @VERSION@, @PLATFORM@

A small headless browser for coding agents and e2e tests, written from scratch in Blood. No Chrome inside.

    sh install.sh

copies the program to `~/.plasma/bin`, links it into `~/.local/bin` if that is on your PATH (otherwise it prints the line
to add), copies the skill to `~/.claude/skills/plasma`, and runs a self-test. It needs no sudo and changes nothing else.

Then, in Claude Code: "use the plasma browser to test my app on localhost:3000". By hand:

    plasma open localhost:3000
    plasma do click 'button "Save"'
    plasma check text Saved
    plasma help

For e2e tests, `npm i -D ~/.plasma/npm/plasma-e2e` in your project; its README and the skill show the config.

## Know before you rely on it

- @TESTED@
- Early version. Not there yet: canvas, WebGL, video, audio, embedded frames, PDF, WebAssembly, service workers. A page
  that needs one ends with `unsupported: <name>` and exit code 3: use another browser for that test.
- Scripts run in an interpreter, slower than Chrome's compiled code. Large re-renders show it.
- To remove it: `plasma close`, then delete `~/.plasma`, `~/.claude/skills/plasma` and `~/.local/bin/plasma`.
