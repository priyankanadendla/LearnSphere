'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const plans = require('../lib/learner-support-plan');

function makePlan() {
  return plans.createSupportPlan({
    id: 'plan-1',
    learnerId: 'learner-1',
    goal: 'Complete the first learning module',
    ownerId: 'advisor-1',
    sourceSignal: 'LOW_COMPLETION',
    dueAt: '2026-12-31T00:00:00Z',
    tasks: [
      { id: 'task-1', title: 'Schedule a check-in', ownerId: 'advisor-1', dueAt: '2026-12-20T00:00:00Z' },
      { id: 'task-2', title: 'Review study plan', ownerId: 'mentor-1', dueAt: '2026-12-25T00:00:00Z' }
    ]
  }, 'admin-1', '2026-12-12T00:00:00Z');
}

test('creates a support plan with initial audit history', () => {
  const plan = makePlan();
  assert.equal(plan.status, 'OPEN');
  assert.equal(plan.tasks.length, 2);
  assert.equal(plan.history[0].action, 'PLAN_CREATED');
});

test('rejects missing tasks, duplicate task ids, and invalid due dates', () => {
  assert.throws(() => plans.createSupportPlan({
    id: 'p', learnerId: 'l', goal: 'g', ownerId: 'o',
    dueAt: '2026-12-31', tasks: []
  }, 'a', '2026-12-12'), /at least one/);
  const input = {
    id: 'p', learnerId: 'l', goal: 'g', ownerId: 'o',
    dueAt: '2026-12-31',
    tasks: [
      { id: 'same', title: 'one', ownerId: 'o', dueAt: '2026-12-20' },
      { id: 'same', title: 'two', ownerId: 'o', dueAt: '2026-12-21' }
    ]
  };
  assert.throws(() => plans.createSupportPlan(input, 'a', '2026-12-12'), /unique/);
  assert.throws(() => plans.createSupportPlan({ ...input, tasks: [
    { id: 't', title: 'late', ownerId: 'o', dueAt: '2027-01-01' }
  ] }, 'a', '2026-12-12'), /cannot exceed/);
});

test('starts an open plan and records the actor and timestamp', () => {
  const next = plans.startSupportPlan(makePlan(), 'advisor-1', '2026-12-13T00:00:00Z');
  assert.equal(next.status, 'IN_PROGRESS');
  assert.equal(next.history.at(-1).action, 'PLAN_STARTED');
  assert.equal(next.history.at(-1).actorId, 'advisor-1');
});

test('does not mutate the original plan when changing a task', () => {
  const original = makePlan();
  const next = plans.updateTaskStatus(original, 'task-1', 'COMPLETED',
    'advisor-1', '2026-12-14T00:00:00Z', 'Learner attended');
  assert.equal(original.tasks[0].status, 'PENDING');
  assert.equal(next.tasks[0].status, 'COMPLETED');
  assert.equal(next.tasks[0].outcome, 'Learner attended');
  assert.equal(next.history.at(-1).action, 'TASK_STATUS_CHANGED');
});

test('moves a plan into progress when the first task starts', () => {
  const next = plans.updateTaskStatus(makePlan(), 'task-1', 'IN_PROGRESS',
    'advisor-1', '2026-12-14T00:00:00Z');
  assert.equal(next.status, 'IN_PROGRESS');
});

test('requires every task to be closed before completing a plan', () => {
  assert.throws(() => plans.completeSupportPlan(makePlan(), 'advisor-1',
    '2026-12-15T00:00:00Z'), /all tasks/);
  let plan = makePlan();
  plan = plans.updateTaskStatus(plan, 'task-1', 'COMPLETED', 'advisor-1',
    '2026-12-14T00:00:00Z', 'Done');
  plan = plans.updateTaskStatus(plan, 'task-2', 'CANCELLED', 'mentor-1',
    '2026-12-15T00:00:00Z');
  const completed = plans.completeSupportPlan(plan, 'advisor-1',
    '2026-12-16T00:00:00Z', 'Support objective met');
  assert.equal(completed.status, 'COMPLETED');
  assert.equal(completed.outcome, 'Support objective met');
});

test('cancels an active plan and closes outstanding tasks', () => {
  const cancelled = plans.cancelSupportPlan(makePlan(), 'admin-1',
    '2026-12-15T00:00:00Z', 'Learner withdrew');
  assert.equal(cancelled.status, 'CANCELLED');
  assert.ok(cancelled.tasks.every(task => task.status === 'CANCELLED'));
  assert.equal(cancelled.cancellationReason, 'Learner withdrew');
});

test('rejects illegal state changes and backward timestamps', () => {
  assert.throws(() => plans.startSupportPlan(
    plans.startSupportPlan(makePlan(), 'a', '2026-12-13'), 'a', '2026-12-14'
  ), /only an open/);
  assert.throws(() => plans.updateTaskStatus(makePlan(), 'missing', 'COMPLETED',
    'a', '2026-12-14'), /not found/);
  assert.throws(() => plans.updateTaskStatus(makePlan(), 'task-1', 'UNKNOWN',
    'a', '2026-12-14'), /unsupported/);
  assert.throws(() => plans.startSupportPlan(makePlan(), 'a', '2026-12-11'),
    /backwards/);
});

test('lists overdue tasks and excludes closed plans and tasks', () => {
  const plan = plans.updateTaskStatus(makePlan(), 'task-2', 'COMPLETED',
    'mentor-1', '2026-12-14T00:00:00Z');
  const overdue = plans.listOverdueTasks([plan], '2026-12-23T00:00:00Z');
  assert.equal(overdue.length, 1);
  assert.equal(overdue[0].taskId, 'task-1');
  assert.equal(overdue[0].daysOverdue, 3);
});

test('summarizes plan and task completion without inventing missing values', () => {
  const result = plans.summarizeSupportPlans([makePlan()]);
  assert.equal(result.total, 1);
  assert.equal(result.byStatus.OPEN, 1);
  assert.equal(result.totalTasks, 2);
  assert.equal(result.completedTasks, 0);
  assert.equal(result.completionRate, 0);
  assert.equal(plans.summarizeSupportPlans([]).completionRate, null);
});

test('groups intervention workload by assigned plan owner', () => {
  const second = { ...makePlan(), id: 'plan-2', ownerId: 'advisor-2' };
  const grouped = plans.groupPlansByOwner([makePlan(), second]);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].ownerId, 'advisor-1');
});
