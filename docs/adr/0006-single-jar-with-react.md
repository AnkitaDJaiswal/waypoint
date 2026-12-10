# 0006. Ship one jar with the React app inside

- **Status:** Accepted
- **Date:** 2026-12-10

## Context

The screens are a React and TypeScript single-page app; the server is Spring Boot. Running them separately (a Node dev server plus a Java server, or two deployments) is normal for teams, but here the goal is "clone, run one command, open the browser", with Java as the only thing to install.

## Decision

- Maven builds the React app with the [frontend-maven-plugin](https://github.com/eirslett/frontend-maven-plugin), which downloads its own Node into `target/node`. Vite's output is copied into the jar's static resources.
- Spring Boot serves the screens and the JSON API from the **same origin** on `127.0.0.1:8765`. `SpaForwardingController` sends page URLs like `/today` to `index.html`, so React Router handles them.
- For fast UI work, `-Dskip.frontend=true` skips the React build and `npm run dev` runs Vite with hot reload, proxying `/api` to the server.

## Alternatives considered

- **Separate frontend and backend deployments:** needs CORS, two processes and Node installed for users.
- **Server-side templates (Thymeleaf):** one technology fewer, but the drag-and-drop boards, undo/redo and live progress bars are much easier in React.

## Consequences

- One artifact, `java -jar waypoint.jar`, with no CORS and no Node install for users.
- The first build is slower because it downloads Node and npm packages; CI caches them.
- Frontend and backend are released together, so the API and the screens can't drift apart.
