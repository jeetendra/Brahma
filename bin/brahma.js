#!/usr/bin/env node
/**
 * Brahma CLI
 * - Captures requirements and writes to requirements.md
 * - Breaks down into tasks and writes tasks.md
 * - Scaffolds a React app (Vite) in target directory
 * - Installs a private React component library
 * - Generates pages/components from the library
 * - Marks tasks complete as they finish
 */

const path = require('path');
const fs = require('fs-extra');
const { execSync, spawn } = require('child_process');
const { prompt, Select } = require('enquirer');
const chalk = require('chalk');

const ROOT = process.cwd();

function log(msg) {
  console.log(`${chalk.cyan('▸')} ${msg}`);
}

function warn(msg) {
  console.warn(`${chalk.yellow('!')} ${msg}`);
}

function error(msg) {
  console.error(`${chalk.red('✖')} ${msg}`);
}

async function ensureNode() {
  try {
    const v = execSync('node -v', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
    log(`Node detected: ${v}`);
  } catch (e) {
    error('Node.js not found in PATH. Please install Node >= 16.');
    process.exit(1);
  }
}

async function captureRequirements(baseDir) {
  const requirementAnswers = await prompt([
    {
      type: 'input',
      name: 'projectName',
      message: 'Project name (folder will be created if it does not exist):',
      initial: 'my-react-app'
    },
    {
      type: 'input',
      name: 'privateLib',
      message: 'Private React library package name (e.g., @your-scope/ui):',
      initial: ''
    },
    {
      type: 'input',
      name: 'privateRegistry',
      message: 'Private registry URL (optional, e.g., https://registry.npmjs.org/ or Git URL):',
      initial: ''
    },
    {
      type: 'input',
      name: 'pages',
      message: 'Comma-separated Pages to create (e.g., Home,About,Contact):',
      initial: 'Home'
    },
    {
      type: 'input',
      name: 'components',
      message: 'Comma-separated Components to create (e.g., Header,Footer):',
      initial: ''
    },
    {
      type: 'select',
      name: 'router',
      message: 'Choose router:',
      choices: ['none', 'react-router']
    }
  ]);

  const reqMd = `# Requirements\n\n` +
`- Project Name: ${requirementAnswers.projectName}\n` +
`- Private Library: ${requirementAnswers.privateLib || '(none)'}\n` +
`- Private Registry: ${requirementAnswers.privateRegistry || '(default)'}\n` +
`- Pages: ${requirementAnswers.pages}\n` +
`- Components: ${requirementAnswers.components || '(none)'}\n` +
`- Router: ${requirementAnswers.router}\n` +
`\nGenerated at: ${new Date().toISOString()}\n`;

  const requirementsPath = path.join(baseDir, 'requirements.md');
  await fs.writeFile(requirementsPath, reqMd);
  log(`Saved requirements to ${requirementsPath}`);
  return requirementAnswers;
}

function tasksTemplate(req) {
  const tasks = [
    'Initialize project folder',
    'Scaffold Vite + React app',
    req.privateLib ? `Install private library ${req.privateLib}` : null,
    req.router === 'react-router' ? 'Install and configure react-router' : null,
    'Generate pages',
    'Generate components',
//   'Commit initial project state',
  'Run dev server'
  ].filter(Boolean);

  return [
    '# Task List',
    '',
    ...tasks.map(t => `- [ ] ${t}`),
    '',
    `Generated at: ${new Date().toISOString()}`
  ].join('\n');
}

async function writeTasks(baseDir, req) {
  const tasksPath = path.join(baseDir, 'tasks.md');
  await fs.writeFile(tasksPath, tasksTemplate(req));
  log(`Initialized tasks at ${tasksPath}`);
  return tasksPath;
}

async function markTaskDone(tasksPath, contains) {
  const content = await fs.readFile(tasksPath, 'utf8');
  const lines = content.split('\n');
  const idx = lines.findIndex(l => /- \[ \]/.test(l) && l.toLowerCase().includes(contains.toLowerCase()));
  if (idx >= 0) {
    lines[idx] = lines[idx].replace('- [ ]', '- [x]');
    await fs.writeFile(tasksPath, lines.join('\n'));
  }
}

async function run(cmd, opts = {}) {
  log(chalk.gray(`$ ${cmd}`));
  execSync(cmd, { stdio: 'inherit', ...opts });
}

async function scaffoldViteReact(targetDir) {
  const parent = path.dirname(targetDir);
  await fs.ensureDir(parent);
  // Using npm create vite@latest non-interactive
  const appName = path.basename(targetDir);
  await run(`npm create vite@latest ${appName} -- --template react` , { cwd: parent });
}

async function installDeps(targetDir) {
  await run('npm install', { cwd: targetDir });
}

async function configureRegistry(targetDir, registry) {
  if (!registry) return;
  const npmrcPath = path.join(targetDir, '.npmrc');
  let contents = '';
  if (/^https?:/.test(registry)) {
    contents += `registry=${registry}\n`;
  } else if (/^git/.test(registry) || registry.includes('@')) {
    // Probably a git dependency or scoped registry. We'll not set .npmrc here.
    return;
  }
  await fs.appendFile(npmrcPath, contents);
  log(`Configured .npmrc at ${npmrcPath}`);
}

async function installPrivateLib(targetDir, pkg, registry) {
  if (!pkg) return;
  await configureRegistry(targetDir, registry);
  await run(`npm install ${pkg}`, { cwd: targetDir });
}

async function setupRouter(targetDir) {
  await run('npm install react-router-dom', { cwd: targetDir });
  const mainPath = path.join(targetDir, 'src', 'main.jsx');
  const appPath = path.join(targetDir, 'src', 'App.jsx');
  if (await fs.pathExists(mainPath)) {
    let main = await fs.readFile(mainPath, 'utf8');
    if (!main.includes('react-router-dom')) {
      main = main.replace(
        /createRoot\(document\.getElementById\('root'\)\)\.render\([\s\S]*\);/,
        `createRoot(document.getElementById('root')).render(\n  <StrictMode>\n    <BrowserRouter>\n      <App />\n    </BrowserRouter>\n  </StrictMode>\n);`
      );
      main = main.replace(
        `import { StrictMode } from 'react'`,
        `import { StrictMode } from 'react'\nimport { BrowserRouter } from 'react-router-dom'`
      );
      await fs.writeFile(mainPath, main);
    }
  }
  if (await fs.pathExists(appPath)) {
    let app = await fs.readFile(appPath, 'utf8');
    if (!app.includes('Routes') && !app.includes('react-router-dom')) {
      app = `import { Routes, Route } from 'react-router-dom'\n` + app;
      if (app.includes('function App()')) {
        app = app.replace(
          /function App\(\) {\n\s*return \([\s\S]*?\);\n}/,
          `function App() {\n  return (\n    <Routes>\n      <Route path=\"/\" element={<div>Home</div>} />\n    </Routes>\n  );\n}`
        );
      }
      await fs.writeFile(appPath, app);
    }
  }
}

function pascalCase(str) {
  return (str || '')
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map(s => s.charAt(0).toUpperCase() + s.slice(1))
    .join('');
}

async function generateComponent(targetDir, name, libImport) {
  const compName = pascalCase(name);
  const dir = path.join(targetDir, 'src', 'components');
  const file = path.join(dir, `${compName}.jsx`);
  await fs.ensureDir(dir);
  const importLine = libImport ? `import { ${compName} as Lib${compName} } from '${libImport}';\n` : '';
  const body = libImport
    ? `<Lib${compName} />`
    : `<div>${compName} component</div>`;
  const code = `${importLine}export default function ${compName}() {\n  return (\n    ${body}\n  );\n}\n`;
  await fs.writeFile(file, code);
  return file;
}

async function generatePage(targetDir, name, router) {
  const pageName = pascalCase(name);
  const pagesDir = path.join(targetDir, 'src', 'pages');
  const file = path.join(pagesDir, `${pageName}.jsx`);
  await fs.ensureDir(pagesDir);
  const code = `export default function ${pageName}() {\n  return <div>${pageName} page</div>;\n}\n`;
  await fs.writeFile(file, code);

  if (router === 'react-router') {
    const appPath = path.join(targetDir, 'src', 'App.jsx');
    if (await fs.pathExists(appPath)) {
      let app = await fs.readFile(appPath, 'utf8');
      // ensure import Routes
      if (!app.includes(`from 'react-router-dom'`)) {
        app = `import { Routes, Route } from 'react-router-dom'\n` + app;
      }
      const importLine = `import ${pageName} from './pages/${pageName}';`;
      if (!app.includes(importLine)) {
        app = importLine + '\n' + app;
      }
      if (app.includes('<Routes>')) {
        app = app.replace(
          /<Routes>[\s\S]*?<\/Routes>/,
          (m) => m.replace('</Routes>', `  <Route path=\"/${pageName.toLowerCase()}\" element={<${pageName} />} />\n    </Routes>`)
        );
      } else if (app.includes('function App()')) {
        app = app.replace(
          /function App\(\) {\n\s*return \([\s\S]*?\);\n}/,
          `function App() {\n  return (\n    <Routes>\n      <Route path=\"/${pageName.toLowerCase()}\" element={<${pageName} />} />\n    </Routes>\n  );\n}`
        );
      }
      await fs.writeFile(appPath, app);
    }
  }
  return file;
}

async function gitInit(targetDir) {
  try {
    await run('git init', { cwd: targetDir });
    await run('git add .', { cwd: targetDir });
    await run("git commit -m 'chore: initial commit'", { cwd: targetDir });
  } catch (e) {
    warn('Git not initialized or commit failed (continuing).');
  }
}

function parseArgs(argv) {
  const args = new Set(argv.slice(2));
  return {
    debug: args.has('--debug'),
    noRun: args.has('--no-run') || process.env.BRAHMA_AUTORUN === 'false',
    run: args.has('--run'),
  };
}

async function runDevServer(targetDir, tasksPath) {
  try {
    log('Starting dev server...');
    const child = spawn(/^win/.test(process.platform) ? 'npm.cmd' : 'npm', ['run', 'dev'], {
      cwd: targetDir,
      stdio: 'inherit',
      env: process.env,
    });
    // Mark task as done once spawned successfully
    await markTaskDone(tasksPath, 'Run dev server');
    // Keep process alive until dev server stops
    child.on('close', (code) => {
      if (code !== 0) {
        warn(`Dev server exited with code ${code}`);
      }
    });
  } catch (e) {
    warn(`Failed to start dev server: ${e.message}`);
  }
}

async function main() {
  await ensureNode();
  const flags = parseArgs(process.argv);

  const answers = await captureRequirements(ROOT);
  const tasksPath = await writeTasks(ROOT, answers);

  // Place generated app inside ./example/<projectName>
  const baseExamplesDir = path.join(ROOT, 'example');
  await fs.ensureDir(baseExamplesDir);
  const targetDir = path.join(baseExamplesDir, answers.projectName);
  await fs.ensureDir(targetDir);
  await markTaskDone(tasksPath, 'Initialize project folder');

  // Scaffold Vite React app
  await scaffoldViteReact(targetDir);
  await markTaskDone(tasksPath, 'Scaffold Vite + React app');

  // Install deps
  await installDeps(targetDir);

  // Install private lib if provided
  if (answers.privateLib) {
    await installPrivateLib(targetDir, answers.privateLib, answers.privateRegistry);
    await markTaskDone(tasksPath, 'Install private library');
  }

  // Router
  if (answers.router === 'react-router') {
    await setupRouter(targetDir);
    await markTaskDone(tasksPath, 'react-router');
  }

  // Generate pages
  const pages = (answers.pages || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  for (const p of pages) {
    await generatePage(targetDir, p, answers.router);
  }
  await markTaskDone(tasksPath, 'Generate pages');

  // Generate components
  const comps = (answers.components || '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  for (const c of comps) {
    await generateComponent(targetDir, c, answers.privateLib);
  }
  await markTaskDone(tasksPath, 'Generate components');

  await gitInit(targetDir);
  await markTaskDone(tasksPath, 'Commit initial project state');

  log(chalk.green('All done!'));
  console.log(`\nNext steps:\n  cd example/${answers.projectName}\n  npm run dev\n`);

  const shouldRun = flags.run || (!flags.noRun);
  if (shouldRun) {
    await runDevServer(targetDir, tasksPath);
  }
}

main().catch((e) => {
  error(e.stack || e.message);
  process.exit(1);
});
