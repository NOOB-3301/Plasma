# Plasma @VERSION@, @PLATFORM@

A small headless browser for coding agents and e2e tests, written from scratch in Blood. No Chrome inside.

    sh install.sh

copies the program to `~/.plasma/bin`, links it into `~/.local/bin` if that is on your PATH (otherwise it prints the line
to add), copies the skill to `~/.claude/skills/plasma`, and runs a self-test. It needs no sudo and changes nothing else.

Then, in Claude Code: "use the plasma browser to test my app on localhost:3000". By hand:

    plasma open localhost:3000
    plasma do click 'button "Save"'
    plasma check text Saved
    plasma scrape https://example.com
    plasma help

For e2e tests, `npm i -D ~/.plasma/npm/plasma-e2e` in your project; its README and the skill show the config.

## Know before you rely on it

- @TESTED@
- Early version. Not there yet: canvas, WebGL, video, audio, PDF, WebAssembly, service workers. A page
  that needs one ends with `unsupported: <name>` and exit code 3: use another browser for that test.
- Heavy JavaScript is slower than in Chrome: about three times on a Mac, where hot functions become machine code, more on
  Linux, where all of it is interpreted.
- Some real websites crash it or make it use a lot of memory. It is made for testing your own apps.
- Nobody has audited its security. It accepts revoked certificates, ignores most of Content-Security-Policy, and has no
  system sandbox around it. Use it on your own or trusted sites, not for banking, real logins or hostile pages.
- To remove it: `plasma close`, then delete `~/.plasma`, `~/.claude/skills/plasma` and `~/.local/bin/plasma`.
