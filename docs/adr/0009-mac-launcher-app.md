# 0009. A double-click Mac app that starts the jar and opens the browser

- **Status:** Accepted
- **Date:** 2026-12-15

## Context

Starting Waypoint meant opening Terminal, running `./mvnw spring-boot:run` and keeping that window open.
For an app used twice a day, that is too much friction. The owner wants to double-click an icon, like any
other Mac app. Constraints: the app must stay local-only (ADR 0005), keep its data outside the code (ADR 0004)
and keep shipping as the one jar from ADR 0006. There is no Apple developer account.

## Decision

`mac/build-mac-app.sh` builds a small **stay-open AppleScript app** (`osacompile -s`) with the jar inside it:

```
Waypoint.app/Contents/Resources/
  waypoint.jar          the whole app, built by Maven
  waypoint-server.sh    start | stop | status for the server
  java-path.txt         the Java 21 that built the app
  applet.icns           the icon, made from mac/waypoint-icon.png
```

- **Double-click** runs `waypoint-server.sh start`: if `/api/system/info` already answers, it does nothing;
  otherwise it starts `java -jar` in the background, logs to `~/Waypoint/logs/waypoint.log`, saves the process
  id in `~/Waypoint/waypoint.pid` and waits until the server answers. Then the browser opens `localhost:8765`.
- **Clicking the Dock icon again** (`on reopen`) just opens the page again.
- **Quit** (`on quit`) stops only the process the app started, with a normal `kill` so Spring Boot closes the
  database cleanly. A server started from Terminal is left alone.
- The app is signed with an ad-hoc signature (`codesign --sign -`), which is enough for the Mac that built it.

## Alternatives considered

- **jpackage** (ships with the JDK, can bundle Java): a server with no window gets no useful Dock icon and no
  Quit, and a second double-click cannot reopen the browser. Bundling Java also adds about 100 MB.
- **A shell script renamed `.command`**: opens a Terminal window every time, which is what we wanted to avoid.
- **A launchd agent that always runs the server**: uses memory all day on an 8 GB Mac and gives no simple way
  to stop it.
- **A native Swift or Electron wrapper**: a lot of new code and tooling for a launcher.

## Consequences

- Starting Waypoint is one double-click; the code, the jar and the data layout do not change.
- The app has to be rebuilt after pulling new code (it holds a copy of the jar).
- It needs Java 21 installed on the Mac, as before.
- The page opens in the normal browser, not in its own window.
