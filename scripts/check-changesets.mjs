#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const rootDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
);
const docsUrl =
  'https://github.com/OpenFn/adaptors/blob/main/README.md#changesets';

const git = (args, { cwd = rootDir, allowFailure = false } = {}) => {
  try {
    return execFileSync('git', args, {
      cwd,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', allowFailure ? 'ignore' : 'pipe'],
    });
  } catch (error) {
    if (allowFailure) return null;
    throw new Error(error.stderr?.trim() || error.message);
  }
};

const splitFiles = output => output.split('\0').filter(Boolean);

const resolveBase = cwd => {
  for (const ref of ['origin/main', 'main']) {
    if (
      git(['rev-parse', '--verify', '--quiet', `${ref}^{commit}`], {
        cwd,
        allowFailure: true,
      })
    ) {
      return ref;
    }
  }
  throw new Error('Could not find origin/main or main. Pass --base <ref>.');
};

const readPackage = async (directory, mergeBase, cwd) => {
  const packageFile = `packages/${directory}/package.json`;

  try {
    return JSON.parse(await fs.readFile(path.join(cwd, packageFile), 'utf8'));
  } catch (error) {
    if (error.code !== 'ENOENT') {
      throw new Error(`Could not read ${packageFile}: ${error.message}`);
    }

    const contents = git(['show', `${mergeBase}:${packageFile}`], {
      cwd,
      allowFailure: true,
    });
    if (!contents) {
      throw new Error(`Could not find ${packageFile}.`);
    }
    return JSON.parse(contents);
  }
};

const readVersions = async (directory, mergeBase, cwd) => {
  const packageFile = `packages/${directory}/package.json`;
  const parseVersion = contents => {
    try {
      return JSON.parse(contents).version ?? null;
    } catch {
      return null;
    }
  };

  const before = git(['show', `${mergeBase}:${packageFile}`], {
    cwd,
    allowFailure: true,
  });
  let after = null;
  try {
    after = await fs.readFile(path.join(cwd, packageFile), 'utf8');
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }

  return {
    before: before && parseVersion(before),
    after: after && parseVersion(after),
  };
};

export const inspectRepository = async ({ cwd = rootDir, baseRef } = {}) => {
  const base = baseRef ?? resolveBase(cwd);
  const mergeBase = git(['merge-base', base, 'HEAD'], { cwd }).trim();
  const untrackedFiles = splitFiles(
    git(['ls-files', '--others', '--exclude-standard', '-z'], { cwd }),
  );
  const changedFiles = [
    ...splitFiles(
      git(['diff', '--name-only', '--no-renames', '-z', mergeBase, '--'], {
        cwd,
      }),
    ),
    ...untrackedFiles,
  ];

  const pathsByDirectory = new Map();
  for (const file of new Set(changedFiles)) {
    const match = /^packages\/([^/]+)\//.exec(file);
    if (!match) continue;

    const paths = pathsByDirectory.get(match[1]) ?? [];
    paths.push(file);
    pathsByDirectory.set(match[1], paths);
  }

  const packagesByName = new Map();
  for (const [directory, files] of pathsByDirectory) {
    const packageJson = await readPackage(directory, mergeBase, cwd);
    if (!packageJson.name?.startsWith('@openfn/language-')) {
      throw new Error(
        `packages/${directory}/package.json has no OpenFn adaptor package name.`,
      );
    }

    // Check if the version was bumped locally - this is the same as a changeset
    const { before, after } = await readVersions(directory, mergeBase, cwd);
    const entry = packagesByName.get(packageJson.name) ?? {
      paths: [],
      versionBumped: false,
      hasBefore: false,
      hasAfter: false,
    };
    entry.paths.push(...files);
    if (before !== null) entry.hasBefore = true;
    if (after !== null) entry.hasAfter = true;
    // Only an existing package whose version changed counts as a bump
    // (new and deleted packages have no before/after pair)
    if (before && after && before !== after) {
      entry.versionBumped = true;
    }
    packagesByName.set(packageJson.name, entry);
  }
  const changedPackages = [...packagesByName]
    .map(([name, { paths, versionBumped, hasBefore, hasAfter }]) => ({
      name,
      paths: [...new Set(paths)].sort(),
      versionBumped,
      isNew: !hasBefore && hasAfter,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const changesetFiles = [
    ...splitFiles(
      git(
        [
          'diff',
          '--name-only',
          '-z',
          '--diff-filter=AM',
          mergeBase,
          '--',
          '.changeset/*.md',
        ],
        { cwd },
      ),
    ),
    ...untrackedFiles.filter(file => /^\.changeset\/[^/]+\.md$/.test(file)),
  ]
    .filter(file => file !== '.changeset/README.md')
    .filter((file, index, files) => files.indexOf(file) === index)
    .sort();

  return { changedPackages, changesetFiles };
};

export const evaluateCoverage = async ({
  cwd = rootDir,
  baseRef,
  parser,
} = {}) => {
  const inspection = await inspectRepository({ cwd, baseRef });
  if (!inspection.changedPackages.length) {
    return { ...inspection, covered: [], missing: [], errors: [] };
  }

  const parse = parser ?? (await import('@changesets/parse')).default;
  const covered = new Set();
  const errors = [];

  for (const file of inspection.changesetFiles) {
    try {
      const changeset = parse(await fs.readFile(path.join(cwd, file), 'utf8'));
      if (!changeset.releases.length) {
        throw new Error('does not target any packages');
      }
      for (const release of changeset.releases) covered.add(release.name);
    } catch (error) {
      errors.push(`${file}: ${error.message}`);
    }
  }

  return {
    ...inspection,
    covered: [...covered].sort(),
    missing: inspection.changedPackages.filter(
      pkg => !covered.has(pkg.name) && !pkg.versionBumped && !pkg.isNew,
    ),
    errors,
  };
};

const appendEnvironmentFile = async (environment, name, contents) => {
  if (environment[name]) {
    await fs.appendFile(environment[name], `${contents.trimEnd()}\n`);
  }
};

const packageList = packages =>
  packages.map(pkg => `- \`${pkg.name}\``).join('\n');

const reportNotRequired = async environment => {
  console.log('No adaptor packages changed; a changeset is not required.');
  await appendEnvironmentFile(
    environment,
    'GITHUB_STEP_SUMMARY',
    `## Changeset not required

No files under \`packages/*\` changed in this pull request.`,
  );
};

const detect = async (baseRef, environment) => {
  const { changedPackages } = await inspectRepository({ baseRef });
  const requiredPackages = changedPackages.filter(pkg => !pkg.isNew);
  const required = requiredPackages.length > 0;

  await appendEnvironmentFile(
    environment,
    'GITHUB_OUTPUT',
    `required=${required}
changed-packages=${JSON.stringify(requiredPackages.map(pkg => pkg.name))}`,
  );

  if (!required) return reportNotRequired(environment);

  console.log('Changeset coverage is required for:');
  requiredPackages.forEach(pkg => console.log(`- ${pkg.name}`));
  await appendEnvironmentFile(
    environment,
    'GITHUB_STEP_SUMMARY',
    `## Changeset required

${packageList(requiredPackages)}`,
  );
};

const validate = async (baseRef, environment) => {
  const result = await evaluateCoverage({ baseRef });
  if (!result.changedPackages.length) {
    await reportNotRequired(environment);
    return true;
  }

  if (result.missing.length || result.errors.length) {
    const lines = ['Changeset coverage check failed.'];
    if (result.missing.length) {
      lines.push('', 'Missing changesets for:');
      for (const pkg of result.missing) {
        lines.push(`- ${pkg.name}`);
        pkg.paths.forEach(file => lines.push(`  - ${file}`));
      }
    }
    if (result.errors.length) {
      lines.push('', 'Invalid changesets:');
      result.errors.forEach(error => lines.push(`- ${error}`));
    }
    lines.push(
      '',
      "Run 'pnpm changeset' and commit the generated file.",
      "If no release is needed, ask a maintainer to apply the exact 'no changeset required' label.",
      `See ${docsUrl}.`,
    );

    const message = lines.join('\n');
    if (environment.GITHUB_ACTIONS === 'true') {
      // The annotation is also echoed in the step log, so don't print the
      // plain message as well or it appears twice.
      const annotation = message
        .replace(/%/g, '%25')
        .replace(/\r/g, '%0D')
        .replace(/\n/g, '%0A');
      console.error(`::error title=Changeset required::${annotation}`);
    } else {
      console.error(message);
    }
    await appendEnvironmentFile(
      environment,
      'GITHUB_STEP_SUMMARY',
      `## Changeset coverage failed

\`\`\`
${message}
\`\`\``,
    );
    return false;
  }

  console.log('Changesets cover every changed adaptor package.');
  result.changedPackages.forEach(pkg => console.log(`- ${pkg.name}`));
  await appendEnvironmentFile(
    environment,
    'GITHUB_STEP_SUMMARY',
    `## Changeset coverage passed

${packageList(result.changedPackages)}`,
  );
  return true;
};

const parseArguments = argv => {
  const mode = argv[0];
  if (!['detect', 'validate'].includes(mode)) {
    throw new Error(
      'Usage: node scripts/check-changesets.mjs <detect|validate> [--base <ref>]',
    );
  }

  if (argv.length === 1) return { mode };
  if (argv.length === 3 && argv[1] === '--base') {
    return { mode, baseRef: argv[2] };
  }
  throw new Error('Expected an optional --base <ref> argument.');
};

export const main = async (
  argv = process.argv.slice(2),
  environment = process.env,
) => {
  const { mode, baseRef } = parseArguments(argv);
  if (mode === 'detect') {
    await detect(baseRef, environment);
    return true;
  }
  return validate(baseRef, environment);
};

const isMain =
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isMain) {
  main()
    .then(success => {
      if (!success) process.exitCode = 1;
    })
    .catch(error => {
      console.error(error.message);
      process.exitCode = 1;
    });
}
