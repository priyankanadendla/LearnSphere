'use strict';
function compareContentVersions(current, candidate) {
  const parse = value => {
    if (typeof value !== 'string' || !/^\d+\.\d+\.\d+$/.test(value)) throw new TypeError('Versions must use major.minor.patch format');
    return value.split('.').map(Number);
  };
  const a = parse(current), b = parse(candidate);
  for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return b[i] > a[i] ? 1 : -1;
  return 0;
}
module.exports = { compareContentVersions };
