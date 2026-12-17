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
vm.runInNewContext(readFileSync(new URL('../client.js', import.meta.url), 'utf8'), { window });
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
console.log('Session panel sections, counts, empty state and fallback passed.');
