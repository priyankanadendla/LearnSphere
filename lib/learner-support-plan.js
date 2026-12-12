'use strict';

/**
 * Structured learner-support plans. This module stores no data itself; callers
 * own persistence and authorization. Every state change returns a new plan and
 * appends an audit event so interventions remain reviewable.
 */

const PLAN_STATES = Object.freeze(['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']);
const TASK_STATES = Object.freeze(['PENDING', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']);

function object(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(name + ' must be an object');
}
function array(value, name) {
  if (!Array.isArray(value)) throw new TypeError(name + ' must be an array');
}
function text(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(name + ' must be a non-empty string');
  return value.trim();
}
function date(value, name) {
  const result = new Date(value);
  if (Number.isNaN(result.getTime())) throw new TypeError(name + ' must be a valid date');
  return result.toISOString();
}
function unique(values, name) {
  if (new Set(values).size !== values.length) throw new RangeError(name + ' must be unique');
}
function clone(plan) {
  return structuredClone(plan);
}
function event(actorId, action, at, details = {}) {
  return { actorId: text(actorId, 'actorId'), action, at: date(at, 'event timestamp'), details };
}

function normalizeTask(task, index, planDueAt) {
  object(task, 'tasks[' + index + ']');
  const id = text(task.id, 'task.id');
  const title = text(task.title, 'task.title');
  const dueAt = date(task.dueAt, 'task.dueAt');
  if (new Date(dueAt) > new Date(planDueAt)) throw new RangeError('task due date cannot exceed plan due date');
  const status = task.status || 'PENDING';
  if (!TASK_STATES.includes(status)) throw new RangeError('unsupported task status');
  return {
    id,
    title,
    description: task.description == null ? '' : String(task.description).trim(),
    ownerId: text(task.ownerId, 'task.ownerId'),
    dueAt,
    status,
    completedAt: task.completedAt == null ? null : date(task.completedAt, 'task.completedAt'),
    outcome: task.outcome == null ? null : String(task.outcome).trim()
  };
}

function createSupportPlan(input, actorId, at = new Date().toISOString()) {
  object(input, 'input');
  const id = text(input.id, 'plan.id');
  const learnerId = text(input.learnerId, 'plan.learnerId');
  const goal = text(input.goal, 'plan.goal');
  const ownerId = text(input.ownerId, 'plan.ownerId');
  const dueAt = date(input.dueAt, 'plan.dueAt');
  const createdAt = date(at, 'createdAt');
  if (new Date(dueAt) <= new Date(createdAt)) throw new RangeError('plan due date must be after creation');
  array(input.tasks, 'tasks');
  if (!input.tasks.length) throw new RangeError('a support plan needs at least one task');
  const tasks = input.tasks.map((task, index) => normalizeTask(task, index, dueAt));
  unique(tasks.map(task => task.id), 'task identifiers');
  return {
    id,
    learnerId,
    goal,
    ownerId,
    sourceSignal: input.sourceSignal == null ? null : text(input.sourceSignal, 'sourceSignal'),
    priority: input.priority || 'NORMAL',
    dueAt,
    status: 'OPEN',
    createdAt,
    updatedAt: createdAt,
    tasks,
    history: [event(actorId, 'PLAN_CREATED', createdAt, { taskCount: tasks.length })]
  };
}

function assertPlan(plan) {
  object(plan, 'plan');
  if (!PLAN_STATES.includes(plan.status)) throw new RangeError('plan has an unsupported status');
  array(plan.tasks, 'plan.tasks');
  array(plan.history, 'plan.history');
  return plan;
}

function updatePlan(planInput, actorId, action, at, details = {}) {
  const plan = clone(assertPlan(planInput));
  const timestamp = date(at, 'updatedAt');
  if (new Date(timestamp) < new Date(plan.updatedAt)) throw new RangeError('updates cannot move backwards in time');
  plan.updatedAt = timestamp;
  plan.history.push(event(actorId, action, timestamp, details));
  return plan;
}

function startSupportPlan(planInput, actorId, at) {
  const plan = assertPlan(planInput);
  if (plan.status !== 'OPEN') throw new RangeError('only an open plan can be started');
  const next = updatePlan(plan, actorId, 'PLAN_STARTED', at);
  next.status = 'IN_PROGRESS';
  return next;
}

function updateTaskStatus(planInput, taskId, status, actorId, at, outcome) {
  const plan = assertPlan(planInput);
  if (plan.status === 'COMPLETED' || plan.status === 'CANCELLED') {
    throw new RangeError('a closed plan cannot be changed');
  }
  if (!TASK_STATES.includes(status)) throw new RangeError('unsupported task status');
  const task = plan.tasks.find(item => item.id === taskId);
  if (!task) throw new RangeError('task was not found');
  if (task.status === 'COMPLETED' || task.status === 'CANCELLED') {
    throw new RangeError('a closed task cannot be changed');
  }
  const next = updatePlan(plan, actorId, 'TASK_STATUS_CHANGED', at, { taskId, from: task.status, to: status });
  const updated = next.tasks.find(item => item.id === taskId);
  updated.status = status;
  if (status === 'COMPLETED') {
    updated.completedAt = date(at, 'completedAt');
    updated.outcome = outcome == null ? null : text(outcome, 'outcome');
  }
  if (next.status === 'OPEN' && status === 'IN_PROGRESS') next.status = 'IN_PROGRESS';
  return next;
}

function completeSupportPlan(planInput, actorId, at, outcome) {
  const plan = assertPlan(planInput);
  if (plan.status === 'CANCELLED') throw new RangeError('a cancelled plan cannot be completed');
  if (plan.tasks.some(task => task.status !== 'COMPLETED' && task.status !== 'CANCELLED')) {
    throw new RangeError('all tasks must be completed or cancelled before closing the plan');
  }
  const next = updatePlan(plan, actorId, 'PLAN_COMPLETED', at, {
    outcome: outcome == null ? null : text(outcome, 'outcome')
  });
  next.status = 'COMPLETED';
  next.outcome = outcome == null ? null : text(outcome, 'outcome');
  return next;
}

function cancelSupportPlan(planInput, actorId, at, reason) {
  const plan = assertPlan(planInput);
  if (plan.status === 'COMPLETED' || plan.status === 'CANCELLED') {
    throw new RangeError('plan is already closed');
  }
  const cancellationReason = text(reason, 'reason');
  const next = updatePlan(plan, actorId, 'PLAN_CANCELLED', at, { reason: cancellationReason });
  next.status = 'CANCELLED';
  next.cancellationReason = cancellationReason;
  next.tasks = next.tasks.map(task => task.status === 'COMPLETED'
    ? task : { ...task, status: 'CANCELLED' });
  return next;
}

function listOverdueTasks(plans, asOf = new Date().toISOString()) {
  array(plans, 'plans');
  const cutoff = new Date(date(asOf, 'asOf'));
  return plans.flatMap(plan => {
    assertPlan(plan);
    if (plan.status === 'COMPLETED' || plan.status === 'CANCELLED') return [];
    return plan.tasks.filter(task =>
      task.status !== 'COMPLETED' && task.status !== 'CANCELLED' &&
      new Date(task.dueAt) < cutoff
    ).map(task => ({
      planId: plan.id,
      learnerId: plan.learnerId,
      taskId: task.id,
      title: task.title,
      ownerId: task.ownerId,
      dueAt: task.dueAt,
      daysOverdue: Math.floor((cutoff - new Date(task.dueAt)) / 86400000)
    }));
  }).sort((left, right) => right.daysOverdue - left.daysOverdue || left.dueAt.localeCompare(right.dueAt));
}

function summarizeSupportPlans(plans) {
  array(plans, 'plans');
  const result = {
    total: plans.length,
    byStatus: Object.fromEntries(PLAN_STATES.map(status => [status, 0])),
    totalTasks: 0,
    completedTasks: 0,
    overdueTasks: 0,
    completionRate: null
  };
  for (const plan of plans) {
    assertPlan(plan);
    result.byStatus[plan.status] += 1;
    result.totalTasks += plan.tasks.length;
    result.completedTasks += plan.tasks.filter(task => task.status === 'COMPLETED').length;
  }
  result.completionRate = result.totalTasks
    ? Math.round(result.completedTasks / result.totalTasks * 10000) / 100 : null;
  return result;
}

function groupPlansByOwner(plans) {
  array(plans, 'plans');
  const groups = new Map();
  for (const plan of plans) {
    assertPlan(plan);
    if (!groups.has(plan.ownerId)) groups.set(plan.ownerId, []);
    groups.get(plan.ownerId).push(plan);
  }
  return [...groups.entries()].map(([ownerId, records]) => ({
    ownerId,
    planCount: records.length,
    openCount: records.filter(plan => plan.status === 'OPEN' || plan.status === 'IN_PROGRESS').length,
    completedCount: records.filter(plan => plan.status === 'COMPLETED').length,
    cancelledCount: records.filter(plan => plan.status === 'CANCELLED').length
  })).sort((a, b) => b.openCount - a.openCount || a.ownerId.localeCompare(b.ownerId));
}

module.exports = {
  PLAN_STATES,
  TASK_STATES,
  createSupportPlan,
  startSupportPlan,
  updateTaskStatus,
  completeSupportPlan,
  cancelSupportPlan,
  listOverdueTasks,
  summarizeSupportPlans,
  groupPlansByOwner
};
