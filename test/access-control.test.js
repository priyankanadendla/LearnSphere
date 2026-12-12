'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  createPrincipal, evaluatePolicy, assertAllowed, ownsResource,
  compareRolePermissions, explainRole
} = require('../lib/access-control');

function principal(overrides = {}) {
  return createPrincipal({
    id: 'user-1', workspaceId: 'school-a', roles: ['instructor'], ...overrides
  });
}

test('principal creation validates identity, workspace, and roles', () => {
  assert.throws(() => createPrincipal({ id: '', workspaceId: 'a', roles: [] }), /principal.id/);
  assert.throws(() => createPrincipal({ id: 'u', workspaceId: 'a', roles: ['root'] }), /Unknown LearnSphere role/);
  assert.deepEqual(principal().roles, ['instructor']);
});

test('permissions are aggregated from assigned roles without duplication', () => {
  const value = principal({ roles: ['learner', 'instructor', 'learner'] });
  assert.equal(new Set(value.permissions).size, value.permissions.length);
  assert.equal(value.permissions.includes('submission:grade'), true);
  assert.equal(value.permissions.includes('user:role:assign'), false);
});

test('custom permission grants must belong to the known action catalog', () => {
  const value = principal({ roles: [], permissions: ['report:read'] });
  assert.equal(value.permissions.includes('report:read'), true);
  assert.throws(() => principal({ roles: [], permissions: ['database:drop'] }), /Unknown permission/);
});

test('inactive principals are denied even if their role grants the action', () => {
  const value = principal({ active: false });
  assert.equal(evaluatePolicy({ principal: value, action: 'course:read' }).allowed, false);
});

test('unknown actions are denied by default', () => {
  assert.equal(evaluatePolicy({ principal: principal(), action: 'course:export-all' }).reason, 'UNKNOWN_ACTION');
});

test('workspace boundaries prevent cross-workspace resource access', () => {
  const decision = evaluatePolicy({
    principal: principal(),
    action: 'course:read',
    resource: { workspaceId: 'school-b' }
  });
  assert.equal(decision.allowed, false);
  assert.equal(decision.reason, 'WORKSPACE_BOUNDARY');
});

test('matching workspace allows an explicitly granted action', () => {
  const decision = evaluatePolicy({
    principal: principal(),
    action: 'course:read',
    resource: { workspaceId: 'school-a' }
  });
  assert.equal(decision.allowed, true);
});

test('ownership can be required for instructor-managed resources', () => {
  const value = principal();
  const owned = { workspaceId: 'school-a', instructorId: 'user-1' };
  const other = { workspaceId: 'school-a', instructorId: 'user-2' };
  assert.equal(evaluatePolicy({ principal: value, action: 'lesson:update', resource: owned, resourceType: 'lesson', context: { requireOwnership: true } }).allowed, true);
  assert.equal(evaluatePolicy({ principal: value, action: 'lesson:update', resource: other, resourceType: 'lesson', context: { requireOwnership: true } }).reason, 'RESOURCE_OWNERSHIP_REQUIRED');
});

test('administrator bypasses resource ownership but not workspace isolation', () => {
  const value = principal({ roles: ['administrator'] });
  assert.equal(evaluatePolicy({ principal: value, action: 'course:update', resource: { workspaceId: 'school-a' }, resourceType: 'course', context: { requireOwnership: true } }).allowed, true);
  assert.equal(evaluatePolicy({ principal: value, action: 'course:update', resource: { workspaceId: 'school-b' } }).allowed, false);
});

test('read-only context blocks mutations while preserving reads', () => {
  const value = principal({ roles: ['administrator'] });
  assert.equal(evaluatePolicy({ principal: value, action: 'course:read', context: { readOnly: true } }).allowed, true);
  assert.equal(evaluatePolicy({ principal: value, action: 'course:update', context: { readOnly: true } }).reason, 'READ_ONLY_CONTEXT');
});

test('suspended workspaces deny operations', () => {
  assert.equal(evaluatePolicy({ principal: principal(), action: 'course:read', context: { suspended: true } }).reason, 'WORKSPACE_SUSPENDED');
});

test('assertAllowed throws a structured forbidden error', () => {
  assert.throws(() => assertAllowed({ principal: principal(), action: 'user:invite' }), error => {
    assert.equal(error.statusCode, 403);
    assert.equal(error.code, 'LEARN_SPHERE_ACCESS_DENIED');
    return true;
  });
});

test('ownership checks do not guess unknown resource types', () => {
  assert.equal(ownsResource(principal(), { instructorId: 'user-1' }, 'unknown'), false);
});

test('role explanation and comparison expose least-privilege differences', () => {
  assert.equal(explainRole('learner').permissionCount > 0, true);
  const comparison = compareRolePermissions('learner', 'instructor');
  assert.equal(comparison.onlyRight.includes('submission:grade'), true);
  assert.equal(comparison.shared.includes('course:read'), true);
});
