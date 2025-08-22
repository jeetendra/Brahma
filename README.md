# Brahma CLI

A small Node.js CLI that:

- Captures requirements for a new React project and writes them to `requirements.md`.
- Creates a `tasks.md` with a checklist and checks off tasks as it scaffolds.
- Scaffolds a Vite + React app.
- Installs an optional private React library (supports basic `.npmrc` registry configuration).
- Generates pages and components.

## Install dependencies

```bash
npm install
```

## Run the CLI

```bash
npm start
# or
node bin/brahma.js
```

Optional: to use the `brahma` command directly during development:

```bash
npm link
# then run
brahma
```

Follow the prompts. Apps are created under `example/<projectName>`. When finished, you'll see next steps to run the dev server.

## Notes

- For private registries, provide a registry URL if needed; the CLI will write `.npmrc` with `registry=<url>`.
- For libraries requiring auth tokens, ensure your environment has the necessary npm login or tokens configured.
- Requires Node.js >= 16.

## Uninstall / Cleanup

Delete the generated project folder and the Markdown files if you want to start over.

## Git identity for this repo

You can set a repo-specific Git name and email using the provided files:

1) Edit `.gitidentity` at the repo root:

```
NAME="Your Name"
EMAIL="your.email@example.com"
```

2) Apply it to the local repo config:

```bash
bash scripts/set-git-identity.sh
```

This sets only the local `.git/config` `user.name` and `user.email` so it won’t affect your global Git settings.