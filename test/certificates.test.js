'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { getCertificateEligibility } = require('../lib/certificates');
test('allows certificate when all requirements pass', () => assert.deepEqual(getCertificateEligibility({ courseCompleted: true, assessmentScore: 80, attendancePercentage: 90 }), { eligible: true, reasons: [] }));
test('reports each unmet requirement', () => assert.deepEqual(getCertificateEligibility({ courseCompleted: false, assessmentScore: 40, attendancePercentage: 50 }).reasons, ['Course is not completed', 'Passing score not achieved', 'Minimum attendance not met']));
test('rejects invalid percentages', () => assert.throws(() => getCertificateEligibility({ courseCompleted: true, assessmentScore: 120, attendancePercentage: 80 }), RangeError));
