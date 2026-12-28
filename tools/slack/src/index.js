const { readFileSync } = require('node:fs');

const SLACK_DEV = 'C06DV9P91T6';
const DEVS = 'C05KZNPEJFN';
const IMPLEMENTATION = 'C017ELVRSM8';
const ADAPTORS_AND_TEMPLATES = 'C08MA92GMT5';

const MAX_DISPLAYED_VERSIONS = 10;

const getMessage = changes => {
  const blocks = [
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `🧩 *New adaptors releases* ✨`,
      },
    },
  ];

  const versions = changes.publishedPackages.map(
    pkg => `${pkg.version.padEnd(10)} ${pkg.name}`
  );

  if (versions.length > MAX_DISPLAYED_VERSIONS) {
    const other = versions.length - MAX_DISPLAYED_VERSIONS;
    versions.splice(MAX_DISPLAYED_VERSIONS, Infinity);
    const label = other === 1 ? 'other version' : 'other versions';
    versions.push(`... and ${other} ${label}`);
  }

  const attachments = [
    {
      blocks: [
        {
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: `\`\`\`${versions.join('\n')}\`\`\``,
          },
        },
      ],
    },
  ];

  return {
    blocks,
    attachments,
  };
};

const run = async () => {
  const { WebClient } = require('@slack/web-api');
  const token = process.env.SLACK_TOKEN;
  const slack = new WebClient(token);

  const file = readFileSync('../../pnpm-publish-summary.json');
  if (!file) {
    console.error('ERROR: no pnpm-publish-summary.json found');
    process.exit(1);
  }

  const json = JSON.parse(file);
  if (json.publishedPackages.length) {
    console.log('Generating slack post for all releases');
    console.log();

    const message = getMessage(json);
    console.log(JSON.stringify(message));

    await slack.chat.postMessage({
      ...message,
      channel: ADAPTORS_AND_TEMPLATES,
    });

    console.log();
    console.log('Done!');
  } else {
    console.log('No releases to report');
  }
};

if (require.main === module) {
  run().catch(err => {
    console.error('ERROR: failed to post slack notification:', err);
    process.exit(1);
  });
}

module.exports = { getMessage, MAX_DISPLAYED_VERSIONS };
