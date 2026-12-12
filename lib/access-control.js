'use strict';

/**
 * LearnSphere authorization policy engine.
 *
 * This module deliberately separates identity, role assignment, resource
 * attributes, and policy evaluation. It is framework-independent so the
 * same decisions can be reused by HTTP handlers, background jobs, and tests.
 * It does not authenticate users or issue credentials.
 */

const ACTIONS = Object.freeze([
  'workspace:read', 'workspace:update', 'workspace:delete',
  'course:create', 'course:read', 'course:update', 'course:archive',
  'learner:create', 'learner:read', 'learner:update', 'learner:deactivate',
  'enrollment:create', 'enrollment:read', 'enrollment:update', 'enrollment:cancel',
  'lesson:create', 'lesson:read', 'lesson:update', 'lesson:publish',
  'assessment:create', 'assessment:read', 'assessment:update', 'assessment:publish',
  'submission:read', 'submission:grade', 'submission:reopen',
  'grade:read', 'grade:publish', 'grade:appeal:review',
  'report:read', 'report:export',
  'user:invite', 'user:role:assign', 'audit:read'
]);

const ROLE_PERMISSIONS = Object.freeze({
  learner: [
    'workspace:read', 'course:read', 'learner:read',
    'enrollment:read', 'lesson:read', 'assessment:read',
    'submission:read', 'grade:read'
  ],
  instructor: [
    'workspace:read', 'course:read', 'learner:read',
    'enrollment:read', 'lesson:create', 'lesson:read', 'lesson:update',
    'lesson:publish', 'assessment:create', 'assessment:read',
    'assessment:update', 'assessment:publish', 'submission:read',
    'submission:grade', 'submission:reopen', 'grade:read',
    'grade:publish', 'report:read'
  ],
  coordinator: [
    'workspace:read', 'course:create', 'course:read', 'course:update',
    'course:archive', 'learner:create', 'learner:read', 'learner:update',
    'learner:deactivate', 'enrollment:create', 'enrollment:read',
    'enrollment:update', 'enrollment:cancel', 'lesson:create',
    'lesson:read', 'lesson:update', 'lesson:publish',
    'assessment:create', 'assessment:read', 'assessment:update',
    'assessment:publish', 'submission:read', 'submission:grade',
    'grade:read', 'grade:publish', 'report:read', 'report:export',
    'audit:read'
  ],
  administrator: ACTIONS
});

const RESOURCE_OWNER_FIELDS = Object.freeze({
  course: ['ownerId', 'instructorId', 'createdBy'],
  learner: ['userId', 'id'],
  enrollment: ['learnerId', 'studentId'],
  lesson: ['instructorId', 'createdBy'],
  assessment: ['instructorId', 'createdBy'],
  submission: ['learnerId', 'studentId'],
  grade: ['learnerId', 'studentId']
});

function asNonEmptyString(value, name) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(name + ' must be a non-empty string');
  }
  return value.trim();
}

function normalizeRoles(roles) {
  if (!Array.isArray(roles)) throw new TypeError('roles must be an array');
  const unique = [...new Set(roles.map(role => asNonEmptyString(role, 'role')))];
  for (const role of unique) {
    if (!Object.hasOwn(ROLE_PERMISSIONS, role)) {
      throw new RangeError('Unknown LearnSphere role: ' + role);
    }
  }
  return unique;
}

function createPrincipal(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('principal must be an object');
  }
  const id = asNonEmptyString(input.id, 'principal.id');
  const workspaceId = asNonEmptyString(input.workspaceId, 'principal.workspaceId');
  const roles = normalizeRoles(input.roles || []);
  const permissions = new Set();
  for (const role of roles) {
    for (const permission of ROLE_PERMISSIONS[role]) permissions.add(permission);
  }
  for (const permission of input.permissions || []) {
    if (!ACTIONS.includes(permission)) {
      throw new RangeError('Unknown permission: ' + permission);
    }
    permissions.add(permission);
  }
  return Object.freeze({
    id,
    workspaceId,
    roles: Object.freeze(roles),
    permissions: Object.freeze([...permissions]),
    active: input.active !== false,
    attributes: Object.freeze({ ...(input.attributes || {}) })
  });
}

function hasPermission(principal, action) {
  if (!principal || principal.active !== true) return false;
  if (!ACTIONS.includes(action)) return false;
  return principal.permissions.includes(action);
}

function sameWorkspace(principal, resource) {
  return Boolean(
    principal && resource &&
    typeof resource.workspaceId === 'string' &&
    principal.workspaceId === resource.workspaceId
  );
}

function ownsResource(principal, resource, resourceType) {
  const fields = RESOURCE_OWNER_FIELDS[resourceType];
  if (!fields) return false;
  return fields.some(field => resource[field] === principal.id);
}

function evaluatePolicy(input) {
  const { principal, action, resource = null, resourceType = null, context = {} } = input || {};
  const reasons = [];
  if (!principal || principal.active !== true) {
    return { allowed: false, reason: 'INACTIVE_OR_MISSING_PRINCIPAL', reasons: ['INACTIVE_OR_MISSING_PRINCIPAL'] };
  }
  if (!ACTIONS.includes(action)) {
    return { allowed: false, reason: 'UNKNOWN_ACTION', reasons: ['UNKNOWN_ACTION'] };
  }
  if (!hasPermission(principal, action)) {
    return { allowed: false, reason: 'PERMISSION_NOT_GRANTED', reasons: ['PERMISSION_NOT_GRANTED'] };
  }
  if (action.startsWith('workspace:')) {
    return { allowed: true, reason: 'WORKSPACE_PERMISSION', reasons: [] };
  }
  if (resource && !sameWorkspace(principal, resource)) {
    return { allowed: false, reason: 'WORKSPACE_BOUNDARY', reasons: ['WORKSPACE_BOUNDARY'] };
  }
  if (resource && context.requireOwnership === true &&
      !principal.roles.includes('administrator') &&
      !ownsResource(principal, resource, resourceType)) {
    return { allowed: false, reason: 'RESOURCE_OWNERSHIP_REQUIRED', reasons: ['RESOURCE_OWNERSHIP_REQUIRED'] };
  }
  if (context.readOnly === true && /:(create|update|delete|archive|publish|grade|cancel|deactivate)$/.test(action)) {
    return { allowed: false, reason: 'READ_ONLY_CONTEXT', reasons: ['READ_ONLY_CONTEXT'] };
  }
  if (context.suspended === true) {
    return { allowed: false, reason: 'WORKSPACE_SUSPENDED', reasons: ['WORKSPACE_SUSPENDED'] };
  }
  return { allowed: true, reason: 'POLICY_GRANTED', reasons };
}

function assertAllowed(input) {
  const decision = evaluatePolicy(input);
  if (!decision.allowed) {
    const error = new Error('Access denied: ' + decision.reason);
    error.code = 'LEARN_SPHERE_ACCESS_DENIED';
    error.statusCode = 403;
    error.decision = decision;
    throw error;
  }
  return decision;
}

function listPermissions(principal) {
  if (!principal || !Array.isArray(principal.permissions)) return [];
  return [...principal.permissions].sort();
}

function explainRole(role) {
  if (!Object.hasOwn(ROLE_PERMISSIONS, role)) {
    throw new RangeError('Unknown LearnSphere role: ' + role);
  }
  return {
    role,
    permissions: [...ROLE_PERMISSIONS[role]],
    permissionCount: ROLE_PERMISSIONS[role].length
  };
}

function compareRolePermissions(leftRole, rightRole) {
  const left = new Set(explainRole(leftRole).permissions);
  const right = new Set(explainRole(rightRole).permissions);
  return {
    leftRole,
    rightRole,
    shared: [...left].filter(permission => right.has(permission)).sort(),
    onlyLeft: [...left].filter(permission => !right.has(permission)).sort(),
    onlyRight: [...right].filter(permission => !left.has(permission)).sort()
  };
}

module.exports = {
  ACTIONS,
  ROLE_PERMISSIONS,
  createPrincipal,
  hasPermission,
  sameWorkspace,
  ownsResource,
  evaluatePolicy,
  assertAllowed,
  listPermissions,
  explainRole,
  compareRolePermissions
};
