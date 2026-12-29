// Replay user messages through the input projection and render the panel rows.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const routes = new Map();
const root = new URL('../', import.meta.url);
const host = await import(new URL('index.js', root));
await host.apply({sessionProjections: {register: async route => routes.set(route.key, route)}});
const input = routes.get('taskSidebarInputs');
const fromText = (previous, seq, text) => input.apply(previous, {
  seq, type: 'user/message', surfaceOp: 'append',
  data: {source: {kind: 'user'}, content: [{type: 'text', text}]},
});
const blank = input.init({}, 0);
assert.equal(fromText(blank, 0, '@alice @name @团队成员 @dev-team alice@example.com'), blank);
const first = fromText(blank, 1, '请看：@报告.pdf、@附件.pdf，@"工作 资料.md"；@Dockerfile。@.gitignore');
const paths = value => input.wire.viewSchema.parse(input.wire.view(value)).references.map(row => row.path);
assert.deepEqual(paths(first), ['报告.pdf', '附件.pdf', '工作 资料.md', 'Dockerfile', '.gitignore']);
const second = fromText(first, 2, '@LICENSE,@Makefile;@README @.python-version @app.properties @Dockerfile @Dockerfile @C:\\work\\src\\');
assert.deepEqual(paths(second), ['LICENSE', 'Makefile', 'README', '.python-version', 'app.properties',
  'Dockerfile', 'C:\\work\\src\\', '报告.pdf', '附件.pdf', '工作 资料.md', '.gitignore']);
assert.equal(input.stateVersion, 8);
assert.deepEqual(paths(fromText(blank, 1,
  '请看（@报告（最终版）.pdf）、@src/[id]/page.tsx,@a,b.csv，@文件，副本.pdf，麻烦核对。[@dir/t(1,[b]).txt] @"a b, [x].md"')),
  ['报告（最终版）.pdf', 'src/[id]/page.tsx', 'a,b.csv', '文件，副本.pdf', 'dir/t(1,[b]).txt', 'a b, [x].md']);
assert.deepEqual(paths(fromText(blank, 2, `@${'x'.repeat(401)}.md @file.txt（说明） @C:\\a(b)\\[d]\\f,g.md`)),
  ['file.txt', 'C:\\a(b)\\[d]\\f,g.md']);

const caps = routes.get('taskSidebarCapabilities');
assert.equal(caps.stateVersion, 5);
const manual = (seq, name) => ({seq, type: 'user/message', surfaceOp: 'append',
  data: {source: {kind: 'skill-invocation', form: 'instructions', name}}});
const inherited = caps.apply(caps.init({}, 2), {seq: 0, type: 'user/message', surfaceOp: 'append',
  data: {source: {kind: 'skill-catalog', form: 'catalog', entries: [{name: 'example', description: 'demo'}]}}});
assert.equal(caps.apply(inherited, manual(1, 'example')), inherited);
assert.equal(caps.apply(inherited, {...manual(2, 'example'), surfaceOp: 'replace'}), inherited);
assert.equal(caps.apply(inherited, {seq: 2, type: 'user/message', surfaceOp: 'append',
  data: {source: {kind: 'user'}, content: [{type: 'text', text: '/example'}]}}), inherited);
let used = caps.apply(inherited, manual(2, 'example'));
used = caps.apply(used, manual(3, 'user-only'));
used = caps.apply(used, {seq: 4, type: 'tool/call', data: {name: 'skill', arguments: '{"name":"example"}'}});
assert.deepEqual(caps.wire.viewSchema.parse(caps.wire.view(used)).skills,
  [{name: 'example', description: 'demo', count: 2}, {name: 'user-only', count: 1}]);
const image = {attachmentId: 'image', name: 'photo.png', mediaType: 'image/png', bytes: 20, width: 2, height: 5};
const event = (seq, kind = 'user') => ({seq, type: 'user/message', data: {source: {kind}, content: [
  {type: 'file', attachment: {attachmentId: 'same', name: 'report.pdf', bytes: 12}},
  {type: 'image', attachment: image},
  {type: 'text', text: '@"notes.txt"'},
]}});
let state = input.init({}, 3);
assert.equal(input.apply(state, event(2)), state);
assert.equal(input.apply(state, event(5, 'retry')), state);
state = input.apply(state, event(6));
state = input.apply(state, event(9));
const wire = input.wire.viewSchema.parse(input.wire.view(state));
assert.deepEqual(wire.attachments.find(item => item.kind === 'file'), {key: 'file:same', kind: 'file', name: 'report.pdf', bytes: 12});
assert.equal(wire.attachments.length, 2);
assert.equal(wire.attachments.find(item => item.kind === 'image').imageRef.attachmentId, 'image');
assert.deepEqual(wire.references, [{path: 'notes.txt'}]);
// This projection is consumed by the session panel, never the closed-session list.
assert.equal(input.wire.summary, false);

const client = await readFile(new URL('client.js', root), 'utf8');
assert.doesNotMatch(client, /openSource|sourceUnavailable|uiConversation|loadThrough/);
const h = (type, props, ...children) => ({type, props, children});
const Inputs = vm.runInNewContext(client.slice(client.indexOf('    function Inputs('),
  client.indexOf('    function connectorSettings(')) + '\nInputs', {
  h, Section: 'Section', ItemDetails: 'ItemDetails', ImagePreview: 'ImagePreview',
  FileRow: 'FileRow', ImageIcon: 'ImageIcon', FileIcon: 'FileIcon', LinkIcon: 'LinkIcon', formatBytes: String,
});
const flatten = node => node && typeof node === 'object'
  ? Array.isArray(node) ? node.flatMap(flatten) : [node, ...node.children.flatMap(flatten)] : [];
const opened = [];
const nodes = flatten(Inputs({value: wire, t: String,
  openFile: path => opened.push(path), openImage: item => opened.push(item.name)}));
const file = nodes.find(node => node.props?.title === 'report.pdf');
assert.equal(file.type, 'li');
assert.equal(file.props.onClick, undefined);
nodes.find(node => node.props?.path === 'notes.txt').props.open({});
nodes.find(node => node.type === 'ImagePreview').props.open();
assert.deepEqual(opened, ['notes.txt', 'photo.png']);

const source = client.slice(client.indexOf('          async function openFile('), client.indexOf('          async function openSkill('));
const { fileAddress, fileLocation } = vm.runInNewContext(client.slice(client.indexOf('    function fileAddress('),
  client.indexOf('    function imageAddress(')) + '\n({fileAddress, fileLocation})');
assert.equal(fileLocation(undefined, undefined, 'notes.md'), undefined);
assert.equal(fileLocation(undefined, '/', 'notes.md').path, '/notes.md');
assert.equal(fileLocation(undefined, undefined, 'C:\\work\\notes.md').path, 'C:/work/notes.md');
assert.equal(fileAddress('s', '/', '/a #?.txt', 'ssh:lab/1'),
  'dsh-resource://file/session/s//a%20%23%3F.txt?host=ssh%3Alab%2F1');
// Even absolute paths use the session resource handler. A rejected stat must stop preview.
for (const [options, expected] of [[{}, undefined], [{outside: true}, 'fileUnavailable'],
  [{missing: true}, 'fileUnavailable'], [{changed: true}, 'otherSession']]) {
  let previews = 0;
  const path = options.outside ? '/outside/a' : '/work/a';
  const ctx = {get: () => ({stat: async (id, location) => {
    assert.equal(id, 's'); assert.equal(location.path, path); assert.equal(location.hostId, undefined);
    return {ok: !options.missing && location.path.startsWith('/work/')};
  }}),
    sessions: {binding: () => ({session: {executionWorkingDirectory: () => '/work'}})},
    uiSession: {adapter: {current: {getSnapshot: () => ({key: options.changed ? 'other' : 's'})}}}};
  const openFile = vm.runInNewContext(source + '\nopenFile', {ctx, sessionId: 's', cwd: '/work', AbortController,
    activeInSidebar: true, isOpen: () => true, fileAddress, fileLocation,
    openInSidebar: address => { assert.equal(address(), 'dsh-resource://file/session/s//work/a'); previews++; }});
  assert.equal(await openFile(path, {isConnected: true}), expected);
  assert.equal(previews, expected ? 0 : 1);
}
{
  let statArgs;
  let openedAddress;
  const session = {
    projections: {faceOf: name => ({getSnapshot: () => name === 'workingDirectoryHost' ? {id: 'ssh-1', cwd: '/remote/work'} : null})},
    executionWorkingDirectory: () => '/remote/work',
  };
  const ctx = {get: () => ({stat: async (...args) => { statArgs = args; return {ok: true}; }}),
    sessions: {binding: () => ({session})},
    uiSession: {adapter: {current: {getSnapshot: () => ({key: 's'})}}}};
  const openFile = vm.runInNewContext(source + '\nopenFile', {ctx, sessionId: 's', cwd: '/work', AbortController,
    activeInSidebar: true, isOpen: () => true, fileAddress, fileLocation,
    openInSidebar: address => { openedAddress = address(); }});
  assert.equal(await openFile('/remote/work/a.txt', {isConnected: true}), undefined);
  assert.equal(statArgs[1].path, '/remote/work/a.txt');
  assert.equal(statArgs[1].hostId, 'ssh-1');
  assert.equal(openedAddress, 'dsh-resource://file/session/s//remote/work/a.txt?host=ssh-1');
  openedAddress = undefined;
  const pending = openFile('./draft.txt', {isConnected: true});
  assert.equal(statArgs[1].path, '/remote/work/draft.txt');
  session.projections.faceOf = () => ({getSnapshot: () => ({id: 'ssh-2', cwd: '/remote/work'})});
  assert.equal(await pending, 'fileUnavailable');
  assert.equal(openedAddress, undefined);
}
console.log('Input replay, passive file row, image and reference actions, and file preview branches passed.');
