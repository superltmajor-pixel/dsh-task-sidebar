import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const slot = 'conversation.session.panel.section';
const pending = new Map(), registered = new Map();
let plugin, labels;
const React = {
  createElement: (component, props, ...children) => ({ component, props, children }),
  useSyncExternalStore: (_, snapshot) => snapshot(),
};
const window = { __ModuleLoader__: { load: entry => { plugin = entry.factory(() => React); } } };
const client = readFileSync(new URL('../client.js', import.meta.url), 'utf8');
vm.runInNewContext(client, { window });
// DSH 0.4 registers each remote as a flat Cordis service. Calling apply()
// directly in a test would otherwise bypass an unsatisfied loader dependency.
assert.ok(plugin.inject.includes('remote:skills'));
assert.ok(!plugin.inject.some(key => key.startsWith('remote.')));
const lookupKeys = [...client.matchAll(/ctx\.get\(['"](remote[^'"]+)['"]\)/g)].map(match => match[1]);
assert.deepEqual(new Set(lookupKeys), new Set(['remote:settings', 'remote:mcpManager', 'remote:workspaceFiles']));
const t = key => labels.zh[key];
plugin.apply({
  effect: fn => fn(), sidebarRightTabs: { register() {} },
  locale: { register: (_, copy) => { labels = copy; }, bind: () => t },
  slots: {
    inject: (name, fn) => pending.set(name, fn),
    register(options, render) {
      const key = options.name + '/' + (options.id ?? options.key);
      assert.ok(!registered.has(key));
      registered.set(key, { options, render });
      return () => registered.delete(key);
    },
  },
});
pending.get('conversation.session.header.utilities')();
const header = [...registered.values()][0].render;
assert.ok(header({}));
for (let pass = 0; pass < 2; pass++) {
  const cleanup = [...pending.get(slot)(), ...pending.get(slot + '.actions')()];
  assert.equal(header({}), null);
  assert.equal(registered.size, 9);
  const empty = { t, sessionId: 's', useSessionStatus: f => f(new Map()), useProjection: () => undefined };
  const data = { taskSidebarInputs: { references: [{}], attachments: [{}] },
    taskSidebarCapabilities: { skills: [{}] }, taskSidebarOutputs: { files: [{}], more: true } };
  const full = { ...empty, useProjection: key => data[key],
    useSessionStatus: f => f(new Map([['s', { pendingInteraction: { kind: 'question' } }]])) };
  for (const [group, title, count] of [['attention','待你处理','1'], ['input','输入','2'],
    ['capability','技能与连接器','1'], ['output','输出','1+']]) {
    const id = '/task-panel-' + group;
    const body = registered.get(slot + id), action = registered.get(slot + '.actions' + id);
    assert.equal(body.options.label(), title);
    assert.equal(body.render(empty), null);
    assert.equal(action.render(empty), null);
    assert.equal(body.render(full).props.section, group);
    assert.equal(action.render(full).children[0], count);
  }
  cleanup.reverse().forEach(dispose => dispose());
  assert.equal(registered.size, 1);
  assert.ok(header({}));
}

// A docked panel stays mounted after dismissOverlay. Exercise the actual lookup
// handler without unmounting between clicks, including a superseded lookup.
const source = client.match(/^          async function openSkill\(name\) \{[\s\S]*?^          \}/m)[0];
const skillLookup = {current: null}, opened = [];
let request;
const catalog = {ok: true, value: {skills: [{name: 'demo', path: '/work/demo/SKILL.md'}]}};
const ctx = {
  sessions: {using: (id, options, run) => run({binding: {session: {getSnapshot: () => ({openState: 'open'})}}})},
  remote: {skills: {list: async () => catalog}},
  sidebarRight: {openResource: address => opened.push(address)},
};
const openSkill = vm.runInNewContext(`(${source})`, {
  ctx, skillLookup, AbortController, activeInSidebar: true, isOpen: () => true, close: () => {},
  sessionId: 's', cwd: '/work', setSkillRequest: value => { request = value; },
  ...vm.runInNewContext(client.slice(client.indexOf('    function fileAddress('),
    client.indexOf('    function imageAddress(')) + '\n({fileAddress, fileLocation})'),
});
for (let i = 0; i < 2; i++) {
  const opening = openSkill('demo');
  assert.equal(request.status, 'skillOpening');
  await opening;
  assert.equal(request, undefined);
  assert.equal(skillLookup.current, null);
}
assert.deepEqual(opened, Array(2).fill('dsh-resource://file/session/s//work/demo/SKILL.md'));
const stale = openSkill('demo');
await openSkill('missing');
await stale;
assert.equal(request.status, 'skillUnavailable');
assert.equal(opened.length, 2);
ctx.sessions.binding = () => ({session: {projections: {faceOf: () => ({getSnapshot: () => ({id: 'ssh-1', cwd: '/remote'})})}}});
catalog.value.skills[0].path = 'C:\\my skills\\demo\\SKILL.md';
await openSkill('demo');
assert.equal(opened[2], 'dsh-resource://file/session/s/C:/my%20skills/demo/SKILL.md');
catalog.value.skills[0].path = 'relative/SKILL.md';
await openSkill('demo');
assert.equal(request.status, 'skillUnavailable');
assert.equal(opened.length, 3);
ctx.remote.skills.list = async () => ({ok: false});
await openSkill('demo');
assert.equal(request.status, 'skillFailed');
console.log('Session panel sections, fallback and docked skill lookup passed.');
