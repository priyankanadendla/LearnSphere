'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const insights = require('../lib/learning-insights');

test('completion summary reports empty and populated cohorts', () => {
  assert.equal(insights.summarizeCompletion([]).completionRate, null);
  assert.deepEqual(insights.summarizeCompletion([{ completionPercentage: 100 }, { completionPercentage: 50 }]), {
    learnerCount: 2, completedCount: 1, incompleteCount: 1, completionRate: 50,
    averageCompletion: 75, minimumCompletion: 50, maximumCompletion: 100
  });
});

test('completion summary validates percentage boundaries', () => {
  assert.throws(() => insights.summarizeCompletion([{ completionPercentage: 101 }]), RangeError);
  assert.throws(() => insights.summarizeCompletion([{ completionPercentage: 'unknown' }]), TypeError);
});

test('assessment attempt summary calculates pass rate, mean, and median', () => {
  assert.deepEqual(insights.summarizeAssessmentAttempts([
    { score: 8, maximumScore: 10 }, { score: 3, maximumScore: 10 }, { score: 7, maximumScore: 10 }
  ]), {
    attemptCount: 3, passedCount: 2, failedCount: 1, passRate: 66.67,
    averageScorePercentage: 60, medianScorePercentage: 70,
    highestScorePercentage: 80, lowestScorePercentage: 30
  });
});

test('dimension summary groups missing values explicitly and sorts by total', () => {
  const result = insights.summarizeByDimension([
    { course: 'Math', minutes: 30 }, { course: 'Math', minutes: 10 },
    { course: 'Science', minutes: 25 }, { minutes: 2 }
  ], 'course', 'minutes');
  assert.deepEqual(result.map(item => item.dimension), ['Math', 'Science', '(unassigned)']);
  assert.equal(result[0].total, 40);
});

test('activity timeline groups UTC events into week buckets', () => {
  assert.deepEqual(insights.buildActivityTimeline([
    { occurredAt: '2026-12-07T10:00:00Z' },
    { occurredAt: '2026-12-09T10:00:00Z' },
    { occurredAt: '2026-12-14T10:00:00Z' }
  ], { interval: 'week' }), [
    { period: '2026-12-07', eventCount: 2 },
    { period: '2026-12-14', eventCount: 1 }
  ]);
});

test('learning funnel computes stage conversion without inventing denominators', () => {
  const result = insights.calculateLearningFunnel([{ enrolled: 10, started: 8, active: 5, completed: 2 }]);
  assert.equal(result.overallCompletionRate, 20);
  assert.equal(result.stages[2].conversionFromPrevious, 62.5);
  assert.equal(insights.calculateLearningFunnel([]).overallCompletionRate, null);
});

test('cohort comparison uses an explicit baseline', () => {
  const result = insights.compareCohorts([
    { id: 'a', completion: 50 }, { id: 'b', completion: 75 }
  ], 'completion', 'a');
  assert.equal(result[1].relativeDifferencePercentage, 50);
  assert.throws(() => insights.compareCohorts([], 'completion', 'missing'), RangeError);
});

test('engagement distribution includes boundary values once', () => {
  const result = insights.calculateEngagementDistribution([
    { engagementScore: 0 }, { engagementScore: 33.33 },
    { engagementScore: 66.67 }, { engagementScore: 100 }
  ]);
  assert.deepEqual(result.map(item => item.learnerCount), [1, 1, 2]);
});

test('instructor workload counts distinct learners and courses', () => {
  const result = insights.calculateInstructorWorkload([
    { instructorId: 'i1', learnerId: 'l1', courseId: 'c1', estimatedHours: 2 },
    { instructorId: 'i1', learnerId: 'l1', courseId: 'c2', estimatedHours: 1 }
  ]);
  assert.deepEqual(result[0], {
    instructorId: 'i1', assignmentCount: 2, uniqueLearners: 1,
    uniqueCourses: 2, estimatedHours: 3
  });
});

test('resource usage distinguishes views from unique learners', () => {
  const result = insights.summarizeResourceUsage([
    { resourceId: 'r1', learnerId: 'l1', durationMinutes: 4 },
    { resourceId: 'r1', learnerId: 'l1', durationMinutes: 6 },
    { resourceId: 'r1', learnerId: 'l2', durationMinutes: 3 }
  ]);
  assert.deepEqual(result[0], { resourceId: 'r1', viewCount: 3, uniqueLearners: 2, totalDurationMinutes: 13 });
});

test('completion velocity requires multiple dated snapshots per learner', () => {
  const result = insights.calculateCompletionVelocity([
    { learnerId: 'l1', recordedAt: '2026-12-01', completionPercentage: 20 },
    { learnerId: 'l1', recordedAt: '2026-12-11', completionPercentage: 70 },
    { learnerId: 'l2', recordedAt: '2026-12-01', completionPercentage: 40 }
  ]);
  assert.equal(result.length, 1);
  assert.equal(result[0].percentagePointsPerDay, 5);
});

test('timeline rejects unsupported intervals and malformed dates', () => {
  assert.throws(() => insights.buildActivityTimeline([], { interval: 'hour' }), RangeError);
  assert.throws(() => insights.buildActivityTimeline([{ occurredAt: 'not-a-date' }]), TypeError);
});
