'use strict';

const getReleaseLine = async changeset => {
  const [firstLine, ...futureLines] = changeset.summary
    .split('\n')
    .map(line => line.trimEnd());
  let returnVal = `- ${firstLine}`;

  if (futureLines.length > 0) {
    returnVal += `\n${futureLines.map(line => `  ${line}`).join('\n')}`;
  }

  return returnVal;
};

const getDependencyReleaseLine = async (_changesets, dependenciesUpdated) => {
  if (dependenciesUpdated.length === 0) return '';
  const updatedDependenciesList = dependenciesUpdated.map(
    dependency => `  - ${dependency.name}@${dependency.newVersion}`
  );
  return ['- Updated dependencies', ...updatedDependenciesList].join('\n');
};

module.exports = {
  getReleaseLine,
  getDependencyReleaseLine,
};
