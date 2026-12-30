/* =========================================================
   Module 07 · File Systems
   ========================================================= */
import * as THREE from 'three';
import { defineLesson, type Module } from '@/platform/types';
import type { Actor, StepCtx } from '@/engine/director';
import * as M from '@/engine/models';
import type { V3 } from '@/engine/models';
import { PAL, mat } from '@/engine/materials';
import { box, fsTree, ftable, cellAt, blockGrid, terraces, beats, arrowLayer, type BoxParts } from '../kits/iofs';

type BoxActor = Actor<BoxParts>;
const DARK = '#1D2321';
const range = (n: number) => Array.from({ length: n }, (_, i) => i);

/** a downward cone used as a pointer / read cursor */
function cursorModel(color: string) {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.55, 24), mat(color));
  c.rotation.x = Math.PI; c.position.y = 0.3; c.castShadow = true;
  g.add(c);
  return { obj: g, parts: {} };
}

/* =========================================================
   1. Files & directories
   ========================================================= */
const BYTES = ['b', 'u', 'y', '␣', 'm', 'i', 'l', 'k'];
const filesDirs = defineLesson({
  id: 'files-and-directories',
  title: 'Files & Directories',
  sub: 'Names, paths and the tree you see in every file browser.',
  min: 8,
  learn: [
    ['What a file is: bytes plus metadata', 1],
    ['How directories form a tree', 2],
    ['How a path is followed one name at a time', 3],
    ['open, read, seek and close, and the file offset', 4],
    ['What a file descriptor really is', 5]
  ],
  scene: b => {
    const T = fsTree(b, [
      { id: 'root', label: '/', dir: true, at: [-9, -7], desc: 'The root directory: the top of the whole tree. Every absolute path starts here.' },
      { id: 'etc', label: 'etc', dir: true, at: [-12.2, -4], parent: 'root', desc: 'System settings live here.' },
      { id: 'home', label: 'home', dir: true, at: [-9, -4], parent: 'root', desc: 'One directory per user.' },
      { id: 'usr', label: 'usr', dir: true, at: [-5.8, -4], parent: 'root', desc: 'Installed programs and libraries.' },
      { id: 'ana', label: 'ana', dir: true, at: [-10.6, -1], parent: 'home', desc: 'Ana’s home directory.' },
      { id: 'bob', label: 'bob', dir: true, at: [-7.4, -1], parent: 'home', desc: 'Bob’s home directory.' },
      { id: 'notes', label: 'notes.txt', at: [-11.8, 2], parent: 'ana', desc: 'A file: 8 bytes of text plus its metadata.' },
      { id: 'photo', label: 'photo.jpg', at: [-9.4, 2], parent: 'ana', desc: 'Another file. To the OS it is just bytes too.' }
    ], { iso: true, scale: 1.2 });
    // the contents of notes.txt
    const FX = 3.0, FZ = -4.0;
    const fileplat = b.add('fileplat', M.platform(9.6, 2.3, { label: 'notes.txt: the bytes' }), { at: [FX, 0, FZ], name: 'Contents of notes.txt', desc: 'A file’s data is just a numbered sequence of bytes. What they mean is up to the program.' });
    const bx = (i: number) => FX - 3.71 + i * 1.06;
    const bytes: BoxActor[] = BYTES.map((ch, i) => b.add(`by${i}`, box(ch, PAL.paper, { w: 0.95, d: 1.1, h: 0.42, name: String(i), nameColor: DARK, textH: 0.42 }), { at: [bx(i), 0.32, FZ - 0.1], name: `Byte ${i}: “${ch === '␣' ? 'space' : ch}”`, desc: 'One byte of the file. Its number is its offset: how far it is from the start.' }));
    const meta = b.add('meta', ftable([['size', '8 bytes'], ['owner', 'ana'], ['permissions', 'rw-r--r--'], ['modified', '21 Dec, 19:36']], { cw: [2.6, 3.2], ch: 0.7, title: 'metadata' }), { at: [FX, 0, -8.0], name: 'Metadata', desc: 'Facts about the file that the OS keeps next to the bytes: size, owner, permissions, times.' });
    // a program, its descriptor table and the kernel's open-file table
    const editor = b.add('editor', M.appWindow('doc', { title: 'editor', w: 1.5, h: 1.6 }), { at: [-2.2, 0, 1.4], name: 'Editor (a process)', desc: 'A running program that wants to read notes.txt.' });
    const fds = b.add('fds', ftable([['fd', 'refers to'], ['0', 'keyboard'], ['1', 'screen'], ['2', 'screen'], ['3', '—']], { cw: [0.9, 2.4], ch: 0.7, header: true, title: 'editor’s fd table' }), { at: [1.6, 0, 0.6], name: 'File descriptor table', desc: 'One per process. A file descriptor is just a row number in this table.' });
    const oft = b.add('oft', ftable([['#', 'file', 'offset'], ['', '—', '—']], { cw: [0.7, 2.2, 1.3], ch: 0.7, header: true, title: 'kernel: open files' }), { at: [6.4, 0, 1.65], name: 'Open-file table (kernel)', desc: 'Every open() makes an entry here: which file, the current offset, and the access mode.' });
    const kbd = b.add('kbd', M.keyboard(), { at: [-0.6, 0, 4.6], scale: 0.8, name: 'Keyboard', desc: 'fd 0, standard input, usually reads from here.' });
    const screen = b.add('screen', M.monitor(), { at: [2.8, 0, 4.4], scale: 0.8, name: 'Screen', desc: 'fd 1 and fd 2, standard output and standard error, usually write here.' });
    const cursor = b.add('cursor', cursorModel(PAL.accent), { at: [bx(0), 1.05, FZ - 0.1], name: 'File offset', desc: 'Where the next read or write will happen. The kernel moves it forward after every read.', hidden: true });
    b.arrow([[3.45, 0.3, 2.0], [4.05, 0.3, 2.0]], { color: PAL.accentSoft, r: 0.045 });
    b.arrow([[6.4, 0.3, 0.75], [6.4, 0.3, -2.75]], { color: PAL.accentSoft, r: 0.045 });
    b.onReset(() => {
      bytes.forEach((x, i) => x.parts.set(BYTES[i], PAL.paper));
      meta.parts.restore(); fds.parts.restore(); oft.parts.restore();
      screen.parts.setScreen('lines');
    });
    const byteIds = bytes.map((_, i) => `by${i}`);
    const treeIds = ['root', 'etc', 'home', 'usr', 'ana', 'bob', 'notes', 'photo'];
    const curAt = (i: number): V3 => [bx(Math.min(i, 8)) - (i >= 8 ? 0 : 0), 1.05, FZ - 0.1];
    return { T, fileplat, bytes, meta, editor, fds, oft, kbd, screen, cursor, byteIds, treeIds, curAt, bx };
  },
  steps: [
    {
      label: 'Files', icon: 'folder', title: 'What a file is',
      body: ['A **file** is a named sequence of bytes plus **metadata**: its size, owner, permissions and timestamps.', 'The OS does not care what the bytes mean. A text file, a photo and a program all look the same to it; only the program that reads them knows how to interpret them.'],
      widget: [{ t: 'code', code: '$ stat notes.txt\n  Size: 8       Blocks: 8\nAccess: (0644/-rw-r--r--)  Uid: ana\nModify: 2026-12-21 19:36' }],
      focus: ['fileplat', 'by0', 'by1', 'by2', 'by3', 'by4', 'by5', 'by6', 'by7', 'meta'],
      async play(ctx, a) {
        const names = ['size', 'owner', 'permissions', 'modified'];
        await ctx.loop(async () => {
          a.bytes.forEach((x, i) => x.parts.set(BYTES[i], PAL.paper));
          ctx.caption('<b>notes.txt</b> is just a row of bytes, numbered from 0');
          await a.fileplat.pulse(1, 0.03);
          for (let i = 0; i < 8; i++) {
            ctx.caption(`Byte <b>${i}</b> holds “${BYTES[i] === '␣' ? 'a space' : BYTES[i]}”`);
            a.bytes[i].parts.set(BYTES[i], PAL.p2);
            await a.bytes[i].pulse(1, 0.1);
          }
          ctx.caption('Together they spell “buy milk”. But the OS never looks at that: to it, these are <b>8 bytes</b>');
          await ctx.wait(1600);
          for (let r = 0; r < 4; r++) {
            a.meta.parts.mark(r, PAL.p2);
            ctx.caption(`Next to the bytes the OS keeps <b>metadata</b>: the <b>${names[r]}</b>`);
            await ctx.wait(900);
            a.meta.parts.mark(r, null);
          }
          await ctx.wait(500);
        }, 300);
      }
    },
    {
      label: 'Directories', icon: 'tree', title: 'The directory tree',
      body: ['A **directory** (a folder) is itself a small file: a list of names, each pointing to a file or to another directory.', 'Directories inside directories make a **tree**. It starts at the **root**, written `/` on Linux and macOS, or `C:\\` on Windows.'],
      widget: [{ t: 'code', code: '/\n├── etc/\n├── home/\n│   ├── ana/\n│   │   ├── notes.txt\n│   │   └── photo.jpg\n│   └── bob/\n└── usr/' }],
      focus: ['root', 'etc', 'home', 'usr', 'ana', 'bob', 'notes', 'photo'],
      async play(ctx, a) {
        const visits: [string, string, string][] = [
          ['root', '/', 'etc · home · usr'],
          ['home', '/home', 'ana · bob'],
          ['ana', '/home/ana', 'notes.txt · photo.jpg'],
          ['bob', '/home/bob', '(empty)'],
          ['usr', '/usr', 'bin · lib · share']
        ];
        await ctx.loop(async i => {
          const [id, path, list] = visits[i % visits.length];
          const node = a.T.nodes.get(id)!;
          ctx.caption(`<b>${path}</b> is a directory: a list of names → ${list}`);
          await node.glow(1, 200);
          const t = ctx.tag(`<b>${path}</b> contains: ${list}`, a.T.top(id, 1.1), { cls: 'mono' });
          await node.pulse(1, 0.08);
          await ctx.wait(1900);
          t.remove();
          await node.glow(0, 200);
        }, 200);
      }
    },
    {
      label: 'Paths', icon: 'search', title: 'Following a path',
      body: ['A **path** like `/home/ana/notes.txt` is a list of names. The OS follows it **one name at a time**: start at the root, look up `home` there, then `ana` inside home, then `notes.txt` inside ana.', 'If any name is missing, the lookup stops with “No such file or directory”. A path that starts at `/` is **absolute**; one that does not is **relative** to the current directory.'],
      widget: [{ t: 'list', items: ['Start at the root `/`', 'Look up `home` in `/`', 'Look up `ana` in `home`', 'Look up `notes.txt` in `ana`'], cycle: true }],
      focus: ['root', 'etc', 'home', 'usr', 'ana', 'bob', 'notes', 'photo'],
      async play(ctx, a) {
        const beat = beats(ctx);
        const [px, pz] = a.T.W(-9, -9.4);
        const pathTag = ctx.tag('', [px, 1.2, pz], { cls: 'big mono' });
        await ctx.loop(async i => {
          const bad = i % 2 === 1;
          const parts = ['home', 'ana', bad ? 'todo.txt' : 'notes.txt'];
          const ids = ['root', 'home', 'ana', 'notes'];
          const show = (k: number) => pathTag.set('/' + parts.map((p, j) => (j === k ? `<b style="color:var(--accent)">${p}</b>` : p)).join('/'));
          const walker = ctx.spawn(M.token('', PAL.accent2, { size: 0.5 }), a.T.top('root', 0.45));
          beat(0); show(-1);
          ctx.caption(`Resolve <b>/${parts.join('/')}</b>: start at the root`);
          await a.T.nodes.get('root')!.glow(1, 200);
          await ctx.wait(900);
          for (let k = 0; k < 3; k++) {
            beat(k + 1); show(k);
            const dirId = ids[k];
            const look = ctx.tag(`look up “${parts[k]}”`, a.T.top(dirId, 1.2), { cls: 'mono' });
            ctx.caption(`Look up <b>${parts[k]}</b> in the directory <b>${dirId === 'root' ? '/' : a.T.nodes.get(dirId)!.name.split(' ')[0]}</b>`);
            await ctx.wait(900);
            if (bad && k === 2) {
              look.set('“todo.txt”: not found ✗'); look.cls('bad');
              ctx.caption('There is no <b>todo.txt</b> in ana: the lookup stops with <b>ENOENT</b>, “No such file or directory”');
              await a.T.nodes.get('ana')!.pulse(2, 0.08);
              await ctx.wait(2200);
              look.remove();
              break;
            }
            look.set(`“${parts[k]}” found ✓`); look.cls('ok');
            await walker.hop(a.T.top(ids[k + 1], 0.45), 700, 1.0);
            await a.T.nodes.get(ids[k + 1])!.glow(1, 200);
            look.remove();
          }
          if (!bad) {
            ctx.caption('Found it: <b>notes.txt</b> was reached in 3 lookups, one per name');
            await a.T.nodes.get('notes')!.pulse(2, 0.1);
            await ctx.wait(1800);
          }
          walker.obj.removeFromParent();
          for (const id of ids) a.T.nodes.get(id)!.setGlow(0);
        }, 300);
      }
    },
    {
      label: 'Operations', icon: 'list', title: 'What you can do with files',
      body: ['A program first **opens** a file and gets back a small number, the **file descriptor**. Then it **reads**, **writes** and **seeks** using that number, and finally **closes** it.', 'The kernel remembers the **offset** for each open file: where the next read or write happens. Every read moves it forward; `lseek` moves it anywhere you like.'],
      widget: [{ t: 'calls', items: [['open("notes.txt", O_RDWR)', 'fd 3'], ['read(3, buf, 3)', '"buy"'], ['lseek(3, 4, SEEK_SET)', 'offset 4'], ['read(3, buf, 4)', '"milk"'], ['close(3)', '0']] }],
      focus: ['editor', 'fds', 'oft', 'fileplat', 'by0', 'by1', 'by2', 'by3', 'by4', 'by5', 'by6', 'by7', 'cursor'],
      async play(ctx, a) {
        const beat = beats(ctx);
        const row3 = cellAt(a.fds, 4, 1), entry = cellAt(a.oft, 1, 1);
        const readBytes = async (from: number, n: number) => {
          for (let i = from; i < from + n; i++) {
            a.bytes[i].parts.set(BYTES[i], PAL.p2);
            await a.cursor.moveTo(a.curAt(i + 1), 260);
            a.oft.parts.set(1, 2, String(i + 1));
          }
        };
        await ctx.loop(async () => {
          a.bytes.forEach((x, i) => x.parts.set(BYTES[i], PAL.paper));
          a.fds.parts.restore(); a.oft.parts.restore();
          a.cursor.show(false); a.cursor.obj.position.set(...a.curAt(0));
          beat(0); ctx.caption('<b>open("notes.txt")</b>: the kernel finds the file and makes an open-file entry');
          await ctx.send([a.editor, row3, entry], { label: 'open', color: PAL.p2, speed: 50, size: 0.7 });
          a.oft.parts.set(1, 0, '1'); a.oft.parts.set(1, 1, 'notes.txt'); a.oft.parts.set(1, 2, '0'); a.oft.parts.mark(1, PAL.p2);
          a.cursor.show(true); await a.cursor.pulse(1, 0.2);
          a.fds.parts.set(4, 1, '→ open file #1'); a.fds.parts.mark(4, PAL.p2);
          ctx.caption('The editor gets back <b>fd 3</b>: the first free row in its descriptor table');
          await ctx.send([row3, a.editor], { label: 'fd 3', color: PAL.paper, speed: 50, size: 0.7 });
          await ctx.wait(500);
          beat(1); ctx.caption('<b>read(3, buf, 3)</b>: read 3 bytes from the offset. The offset moves forward');
          await ctx.send([a.editor, row3, entry], { label: 'read', color: PAL.p2, speed: 55, size: 0.6 });
          await readBytes(0, 3);
          await ctx.send([a.bytes[1], a.editor], { label: 'buy', color: PAL.p2, speed: 50, size: 0.7 });
          await ctx.wait(400);
          beat(2); ctx.caption('<b>lseek(3, 4)</b>: jump the offset straight to byte 4. Nothing is read');
          await ctx.send([a.editor, row3, entry], { label: 'seek', color: PAL.p4, speed: 55, size: 0.6 });
          await a.cursor.moveTo(a.curAt(4), 500);
          a.oft.parts.set(1, 2, '4');
          await ctx.wait(500);
          beat(3); ctx.caption('<b>read(3, buf, 4)</b>: 4 more bytes from offset 4: “milk”');
          await ctx.send([a.editor, row3, entry], { label: 'read', color: PAL.p2, speed: 55, size: 0.6 });
          await readBytes(4, 4);
          await ctx.send([a.bytes[5], a.editor], { label: 'milk', color: PAL.p2, speed: 50, size: 0.7 });
          await ctx.wait(400);
          beat(4); ctx.caption('<b>close(3)</b>: the entry is freed and fd 3 can be reused');
          await ctx.send([a.editor, row3], { label: 'close', color: PAL.line, speed: 55, size: 0.6 });
          a.fds.parts.restore(); a.oft.parts.restore(); a.cursor.show(false);
          await ctx.wait(1800);
        }, 300);
      }
    },
    {
      label: 'Descriptors', icon: 'key', title: 'File descriptors',
      body: ['A **file descriptor** is just a row number in the process’s descriptor table. The row points to an entry in the kernel’s open-file table, which points to the actual file.', 'Every process starts with three already open: **0** standard input, **1** standard output and **2** standard error. That is why the first file you open usually gets fd **3**. A keyboard, a screen and a file are all used the same way.'],
      widget: [{ t: 'calls', items: [['read(0, buf, 1)', 'a key press'], ['write(1, "hi", 2)', 'text on screen'], ['read(3, buf, 8)', 'notes.txt']] }],
      focus: ['editor', 'fds', 'oft', 'kbd', 'screen', 'fileplat', 'by0', 'by1', 'by2', 'by3', 'by4', 'by5', 'by6', 'by7'],
      async play(ctx, a) {
        const beat = beats(ctx);
        a.oft.parts.set(1, 0, '1'); a.oft.parts.set(1, 1, 'notes.txt'); a.oft.parts.set(1, 2, '0');
        a.fds.parts.set(4, 1, '→ open file #1');
        await ctx.loop(async i => {
          const k = i % 3;
          beat(k);
          if (k === 0) {
            ctx.caption('<b>read(0, …)</b>: row 0 of the table leads to the <b>keyboard</b>');
            a.fds.parts.mark(1, PAL.p2);
            await ctx.send([a.editor, cellAt(a.fds, 1, 1)], { label: '0', color: PAL.p2, speed: 55, size: 0.55 });
            await a.kbd.pulse(1, 0.06);
            await ctx.send([a.kbd, cellAt(a.fds, 1, 1), a.editor], { label: 'k', color: PAL.p4, speed: 50, size: 0.55 });
          } else if (k === 1) {
            ctx.caption('<b>write(1, "hi")</b>: row 1 leads to the <b>screen</b>');
            a.fds.parts.mark(2, PAL.p2);
            await ctx.send([a.editor, cellAt(a.fds, 2, 1), a.screen], { label: 'hi', color: PAL.p2, speed: 50, size: 0.6 });
            a.screen.parts.setScreen('boot');
            await a.screen.pulse(1, 0.05);
          } else {
            ctx.caption('<b>read(3, …)</b>: row 3 → open file #1 → the bytes of <b>notes.txt</b>');
            a.fds.parts.mark(4, PAL.p2); a.oft.parts.mark(1, PAL.p2);
            await ctx.send([a.editor, cellAt(a.fds, 4, 1), cellAt(a.oft, 1, 1), a.bytes[7]], { label: '3', color: PAL.p2, speed: 55, size: 0.55 });
            await ctx.send([a.bytes[3], a.editor], { label: 'buy milk', color: PAL.p2, speed: 50, size: 0.8 });
          }
          await ctx.wait(700);
          if (k === 2) { ctx.caption('Keyboard, screen or file: the same calls, always through the <b>descriptor table</b>'); await ctx.wait(1400); }
          [1, 2, 3, 4].forEach(r => a.fds.parts.mark(r, null)); a.oft.parts.mark(1, null);
          a.screen.parts.setScreen('lines');
        }, 300);
      }
    }
  ]
});

/* =========================================================
   2. Allocating blocks
   ========================================================= */
const allocBlocks = defineLesson({
  id: 'allocating-blocks',
  title: 'Allocating Blocks',
  sub: 'Contiguous, linked and indexed: where file data lives on disk.',
  min: 8,
  learn: [
    ['Contiguous allocation and external fragmentation', 1],
    ['Linked allocation and the FAT', 2],
    ['Indexed allocation: the idea behind inodes', 3]
  ],
  scene: b => {
    const G = blockGrid(b, 'b', 24, 8, [2.2, 0, 0], { w: 1.1, d: 1.1, gap: 0.14, label: 'Disk: 24 blocks', name: 'The disk', desc: 'A disk is a long row of numbered, fixed-size blocks. The file system decides which blocks each file uses.' });
    const dir = b.add('dir', ftable([['file', 'start', 'length'], ['', '', ''], ['', '', ''], ['', '', ''], ['', '', ''], ['', '', '']], { cw: [1.6, 1.3, 1.3], ch: 0.58, header: true, title: 'directory' }), { at: [-7.0, 0, 0], name: 'Directory', desc: 'For every file it records where on the disk the data starts (and, depending on the method, how to find the rest).' });
    const fat = b.add('fat', ftable([['block', 'next'], ['9', '16'], ['16', '1'], ['1', '10'], ['10', 'end']], { cw: [1.2, 1.2], ch: 0.58, header: true, title: 'FAT' }), { at: [-7.3, 0, -4.7], name: 'File allocation table (FAT)', desc: 'All the “next block” links kept together in one table, so the chain can be followed in RAM instead of on the disk.' });
    const idx = b.add('idx', ftable([['entry', 'block'], ['0', '9'], ['1', '16'], ['2', '1'], ['3', '10'], ['4', '—']], { cw: [1.2, 1.2], ch: 0.58, header: true, title: 'index block 4' }), { at: [-7.3, 0, 4.9], name: 'Index block', desc: 'One block that lists every data block of the file, in order.' });
    const A = arrowLayer(b);
    b.onReset(() => { dir.parts.restore(); fat.parts.restore(); idx.parts.restore(); });
    const cell = (i: number) => G.cells[i];
    const setDir = (r: number, vals: string[]) => vals.forEach((v, c) => dir.parts.set(r, c, v));
    return { G, dir, fat, idx, A, cell, setDir };
  },
  steps: [
    {
      label: 'Contiguous', icon: 'stack', title: 'Contiguous allocation',
      body: ['The simplest plan: store each file in **one run of neighbouring blocks**. The directory only needs the start block and the length, and reading is fast because the data is all in one place.', 'The trouble starts when files are deleted: free space breaks into **holes** between files. Soon there is plenty of free space in total, but no single gap big enough for a new file. That is **external fragmentation**. Files also cannot grow if a neighbour is in the way.'],
      widget: [{ t: 'mem', parts: [['free', 17, 'transparent'], ['b.jpg', 25, '#F2C46D'], ['free', 12, 'transparent'], ['e.mp3', 29, '#9DB3C9'], ['f', 8, '#D9B8E0'], ['free', 9, 'transparent']], cap: ['block 0', 'disk after two deletes', 'block 23'] }],
      focus: ['dir', 'b', ...range(24).map(i => 'b' + i)],
      async play(ctx, a) {
        const files: [string, number, number, string][] = [['a.txt', 0, 4, PAL.p1], ['b.jpg', 4, 6, PAL.p2], ['c.md', 10, 3, PAL.p5], ['e.mp3', 13, 7, PAL.p4], ['f.gif', 20, 2, PAL.p6]];
        await ctx.loop(async () => {
          a.G.reset(); a.dir.parts.restore();
          for (let f = 0; f < files.length; f++) {
            const [name, start, len, col] = files[f];
            ctx.caption(`Save <b>${name}</b>: ${len} blocks in a row, starting at block ${start}`);
            a.setDir(f + 1, [name, String(start), String(len)]);
            for (let i = start; i < start + len; i++) { a.cell(i).set(name.split('.')[0], col); await ctx.wait(70); }
            await ctx.wait(250);
          }
          ctx.caption('Reading <b>b.jpg</b> is easy: start at 4, read 6 blocks straight through');
          a.dir.parts.mark(2, PAL.p2);
          for (let i = 4; i < 10; i++) { await a.cell(i).actor.glow(1, 80); }
          await ctx.wait(700);
          for (let i = 4; i < 10; i++) a.cell(i).actor.setGlow(0);
          a.dir.parts.mark(2, null);
          ctx.caption('Now delete <b>a.txt</b> and <b>c.md</b>. Their blocks become free <b>holes</b>');
          for (const r of [1, 3]) a.dir.parts.mark(r, PAL.line);
          await ctx.wait(500);
          for (const [s, n] of [[0, 4], [10, 3]]) for (let i = s; i < s + n; i++) a.cell(i).free();
          a.setDir(1, ['', '', '']); a.setDir(3, ['', '', '']);
          a.dir.parts.mark(1, null); a.dir.parts.mark(3, null);
          await ctx.wait(1200);
          ctx.caption('A new file <b>g.png</b> needs <b>5 blocks in a row</b>. Is there a gap that big?');
          const holes: [number, number][] = [[0, 4], [10, 3], [22, 2]];
          const t = ctx.tag('', [2.2, 2.4, -3.2], { cls: 'big' });
          for (const [s, n] of holes) {
            t.set(`gap at ${s}: ${n} blocks ✗`); t.cls('bad');
            for (let i = s; i < s + n; i++) a.cell(i).set('', PAL.danger);
            await ctx.wait(800);
            for (let i = s; i < s + n; i++) a.cell(i).free();
          }
          t.set('9 blocks free, but no 5 in a row');
          ctx.caption('<b>9 blocks are free</b>, yet g.png does not fit anywhere: <b>external fragmentation</b>');
          await ctx.wait(2800);
          t.remove();
        }, 300);
      }
    },
    {
      label: 'Linked', icon: 'arrow', title: 'Linked allocation',
      body: ['Another plan: let a file use **any free blocks**, wherever they are, and store in each block the number of the **next** one. The directory only needs the first block. No holes are wasted and files grow easily.', 'But to reach the 4th part of a file you must follow the chain from the start, block by block. **FAT** (used on USB sticks and SD cards) speeds this up by keeping all the “next” links together in one table that is loaded into RAM.'],
      widget: [{ t: 'states', items: ['blk 9', 'blk 16', 'blk 1', 'blk 10', 'end'], cycle: true }],
      focus: ['dir', 'fat', 'b', ...range(24).map(i => 'b' + i)],
      async play(ctx, a) {
        const beat = beats(ctx);
        const chain = [9, 16, 1, 10];
        const others = [0, 2, 3, 5, 6, 11, 12, 17, 18, 19, 21];
        await ctx.loop(async () => {
          a.G.reset(); a.A.clear(); a.dir.parts.restore();
          a.dir.parts.set(0, 1, 'first'); a.dir.parts.set(0, 2, '');
          others.forEach(i => a.cell(i).set('', PAL.line));
          ctx.caption('Grey blocks belong to other files. <b>notes</b> takes whatever blocks are free');
          a.setDir(1, ['notes', '9', '']);
          for (let k = 0; k < 4; k++) {
            const b0 = chain[k], nxt = chain[k + 1];
            a.cell(b0).set(nxt !== undefined ? `→${nxt}` : 'end', PAL.p2);
            await a.cell(b0).actor.pulse(1, 0.1);
            if (nxt !== undefined) a.A.arc(a.cell(b0).pos(0.1), a.cell(nxt).pos(0.1), { color: PAL.accent2, h: 0.9 });
            await ctx.wait(350);
          }
          ctx.caption('Each block ends with the number of the <b>next</b> block. The directory knows only the first one: 9');
          await ctx.wait(1500);
          ctx.caption('To read the <b>4th part</b> you must start at block 9 and follow every link');
          const walker = ctx.spawn(M.token('', PAL.accent, { size: 0.45 }), a.cell(9).pos(0.2));
          const hops = ctx.tag('', [2.2, 2.4, -3.2], { cls: 'big' });
          for (let k = 0; k < 4; k++) {
            beat(k);
            hops.set(`disk reads: ${k + 1}`);
            if (k) await walker.hop(a.cell(chain[k]).pos(0.2), 650, 1.1);
            await a.cell(chain[k]).actor.glow(1, 150);
            await ctx.wait(350);
          }
          beat(4);
          ctx.caption('4 disk reads just to reach part 4. Random access is <b>slow</b>');
          await ctx.wait(1400);
          walker.obj.removeFromParent(); hops.remove();
          chain.forEach(c => a.cell(c).actor.setGlow(0));
          ctx.caption('<b>FAT</b> keeps all the links in one small table, read once into RAM. Following it costs no disk reads');
          for (let r = 1; r <= 4; r++) { a.fat.parts.mark(r, PAL.p2); beat(r - 1); await ctx.wait(600); }
          await ctx.wait(1400);
          for (let r = 1; r <= 4; r++) a.fat.parts.mark(r, null);
        }, 300);
      }
    },
    {
      label: 'Indexed', icon: 'list', title: 'Indexed allocation',
      body: ['Keep one extra block per file, the **index block**, that lists **all** of its data blocks in order. The directory points to the index block.', 'To reach any part, look it up in the index and go straight there: fast random access and no fragmentation. Growing a file just adds a line to the index. This is the idea behind Unix **inodes** and the **extents** of modern file systems.'],
      widget: [{ t: 'table', head: ['Method', 'Random access', 'Growth'], rows: [['Contiguous', 'Fast', 'Hard'], ['Linked', 'Slow', 'Easy'], ['Indexed', 'Fast', 'Easy']] }],
      focus: ['dir', 'idx', 'b', ...range(24).map(i => 'b' + i)],
      async play(ctx, a) {
        const data = [9, 16, 1, 10];
        const others = [0, 2, 3, 5, 6, 11, 12, 17, 18, 19, 21];
        await ctx.loop(async i => {
          a.G.reset(); a.A.clear(); a.dir.parts.restore(); a.idx.parts.restore();
          a.dir.parts.set(0, 1, 'index'); a.dir.parts.set(0, 2, '');
          others.forEach(k => a.cell(k).set('', PAL.line));
          ctx.caption('<b>notes</b> gets an <b>index block</b> (block 4) that lists all its data blocks');
          a.setDir(1, ['notes', '4', '']);
          a.cell(4).set('index', PAL.accent2);
          await a.cell(4).actor.pulse(1, 0.12);
          for (let k = 0; k < 4; k++) {
            a.cell(data[k]).set(`part ${k}`, PAL.p2);
            a.idx.parts.mark(k + 1, PAL.p2);
            a.A.arc(a.cell(4).pos(0.1), a.cell(data[k]).pos(0.1), { color: PAL.accent2, h: 1.0 + k * 0.15 });
            await ctx.wait(450);
            a.idx.parts.mark(k + 1, null);
          }
          await ctx.wait(700);
          const want = [3, 1, 2][i % 3];
          ctx.caption(`Need <b>part ${want}</b>? Read entry ${want} of the index → block ${data[want]}. One step, no chain to follow`);
          a.idx.parts.mark(want + 1, PAL.p2);
          await ctx.send([a.cell(4).actor, a.cell(data[want]).actor], { color: PAL.accent, speed: 60 });
          await a.cell(data[want]).actor.glow(1, 150);
          await ctx.wait(1500);
          a.cell(data[want]).actor.setGlow(0); a.idx.parts.mark(want + 1, null);
          ctx.caption('The file grows: take any free block (20) and <b>add one line</b> to the index');
          a.cell(20).set('part 4', PAL.p2);
          a.idx.parts.set(5, 1, '20'); a.idx.parts.mark(5, PAL.p2);
          a.A.arc(a.cell(4).pos(0.1), a.cell(20).pos(0.1), { color: PAL.accent2, h: 1.6 });
          await a.cell(20).actor.pulse(1, 0.12);
          await ctx.wait(2400);
        }, 300);
      }
    }
  ]
});

/* =========================================================
   3. Inodes
   ========================================================= */
const INO_ROWS: string[][] = [
  ['inode 12', ''], ['type', 'regular file'], ['mode', 'rw-r--r--'], ['owner', 'ana'], ['links', '1'], ['size', '12 KB'],
  ['direct 0', '→ 20'], ['direct 1', '→ 21'], ['direct 2', '→ 27'], ['direct 3 … 11', '—'],
  ['single indirect', '—'], ['double indirect', '—'], ['triple indirect', '—']
];
const inodes = defineLesson({
  id: 'inodes',
  title: 'Inodes',
  sub: 'The Unix way to describe a file.',
  min: 8,
  learn: [
    ['What an inode stores, and what it does not', 1],
    ['Direct and indirect block pointers', 2],
    ['Hard links versus symbolic links', 3]
  ],
  scene: b => {
    const dir = b.add('dir', ftable([['name', 'inode'], ['notes.txt', '12'], ['photo.jpg', '31'], ['', ''], ['', '']], { cw: [2.3, 1.2], ch: 0.66, header: true, title: 'directory ana/' }), { at: [-8.4, 0, -1.4], name: 'Directory ana/', desc: 'A directory is just a table of names and inode numbers. The name lives here, not in the inode.' });
    const ino = b.add('ino', ftable(INO_ROWS, { cw: [2.3, 2.0], ch: 0.56, header: true, title: 'inode table' }), { at: [-2.4, 0, -0.6], name: 'Inode 12', desc: 'Everything about the file except its name: type, permissions, owner, link count, size, and where its blocks are.' });
    const G = blockGrid(b, 'k', 16, 4, [4.4, 0, -0.9], { w: 1.05, d: 1.05, gap: 0.14, label: 'Disk blocks 20–35', name: 'Disk blocks', desc: 'The data area of the disk, in 4 KB blocks.', num: i => String(20 + i) });
    const soft = b.add('soft', box('“notes.txt”', PAL.p6, { w: 3.0, d: 1.3, h: 0.42, name: 'inode 77: symlink', textH: 0.4 }), { at: [-8.4, 0, 3.0], name: 'Inode 77 (a symbolic link)', desc: 'A tiny file whose content is a path. Opening it means: go and look up that path instead.', hidden: true });
    b.add('ptrarea', M.platform(3.8, 7.6, { label: 'pointer blocks' }), { at: [10.6, 0, -3.6], name: 'Pointer blocks', desc: 'Blocks that hold nothing but block numbers. Indirect pointers lead here.' });
    const A = arrowLayer(b);
    const blk = (n: number) => G.cells[n - 20];
    b.onReset(() => {
      dir.parts.restore(); ino.parts.restore();
      [20, 21, 27].forEach((n, k) => blk(n).set(`notes ${k}`, PAL.p2));
      [23, 24, 25].forEach(n => blk(n).set('photo', PAL.p4));
    });
    const row = (r: number) => cellAt(ino, r, 1, 0.25);
    return { dir, ino, G, soft, A, blk, row };
  },
  steps: [
    {
      label: 'The inode', icon: 'list', title: 'Everything but the name',
      body: ['On Unix-like systems every file has an **inode**: a small record with the file’s **metadata** (type, permissions, owner, size, times) and the **locations of its data blocks**.', 'One thing is missing: the **name**. Names live in directories, which simply map each name to an inode number. Opening a file means: find the name, get the number, read that inode.'],
      widget: [{ t: 'table', head: ['Inode field', 'Example'], rows: [['Number', '12'], ['Mode', '-rw-r--r--'], ['Links', '1'], ['Size', '12 KB'], ['Blocks', '20, 21, 27']] }],
      focus: ['dir', 'ino', 'k', ...range(16).map(i => 'k' + i)],
      async play(ctx, a) {
        const fields = ['type', 'mode', 'owner', 'links', 'size'];
        await ctx.loop(async () => {
          a.A.clear();
          ctx.caption('<b>open("notes.txt")</b>: first look the name up in the directory');
          a.dir.parts.mark(1, PAL.p2);
          await ctx.wait(900);
          ctx.caption('The directory says: notes.txt is <b>inode 12</b>');
          await ctx.send([cellAt(a.dir, 1, 1), cellAt(a.ino, 0, 0)], { label: '12', color: PAL.p2, speed: 55, size: 0.6 });
          a.ino.parts.mark(0, PAL.p2);
          for (let r = 1; r <= 5; r++) {
            a.ino.parts.mark(r, PAL.p2);
            ctx.caption(`Inode 12 holds the <b>${fields[r - 1]}</b>: ${INO_ROWS[r][1]}`);
            await ctx.wait(650);
            a.ino.parts.mark(r, null);
          }
          ctx.caption('…and <b>pointers</b> to the blocks that hold the data');
          for (let k = 0; k < 3; k++) {
            const n = [20, 21, 27][k];
            a.ino.parts.mark(6 + k, PAL.p2);
            a.A.arc(a.row(6 + k), a.blk(n).pos(0.1), { color: PAL.accent2, h: 1.2 });
            await a.blk(n).actor.glow(1, 200);
            await ctx.wait(500);
          }
          ctx.caption('Notice what is <b>not</b> in the inode: the name “notes.txt”. Only the directory has it');
          a.dir.parts.markCell(1, 0, PAL.p5);
          await ctx.wait(2200);
          a.dir.parts.mark(1, null); a.ino.parts.restore();
          [20, 21, 27].forEach(n => a.blk(n).actor.setGlow(0));
        }, 300);
      }
    },
    {
      label: 'Pointers', icon: 'tree', title: 'Direct and indirect blocks',
      body: ['A classic inode has **12 direct** pointers: enough for 12 blocks, 48 KB. Small files, which are most files, need nothing more.', 'For bigger files the inode has a **single indirect** pointer to a block full of pointers (1024 of them), a **double indirect** pointer to a block of pointer blocks, and a **triple indirect** one. Small files stay fast and huge files are still possible.'],
      widget: [{ t: 'states', items: ['12 direct: 48 KB', 'single: + 4 MB', 'double: + 4 GB', 'triple: + 4 TB'], cycle: true }],
      focus: ['ino', 'ptrarea', 'k', ...range(16).map(i => 'k' + i)],
      async play(ctx, a) {
        const beat = beats(ctx);
        const temp: THREE.Object3D[] = [];
        const clearTemp = () => temp.splice(0).forEach(o => o.removeFromParent());
        const pbox = (label: string, at: V3, col = PAL.accent2) => { const s = ctx.spawn(box(label, col, { w: 1.3, d: 0.9, h: 0.36, textH: 0.3 }), at); temp.push(s.obj); return s; };
        const arc = (p: V3, q: V3, h = 0.9) => temp.push(a.A.arc(p, q, { color: PAL.accent2, h }));
        const tag = ctx.tag('', [-2.4, 0.6, 4.4], { cls: 'big' });
        await ctx.loop(async i => {
          const k = i % 4;
          beat(k);
          if (k === 0) {
            a.A.clear(); clearTemp(); a.ino.parts.restore();
            a.blk(30).free(); [31, 32, 33].forEach(n => a.blk(n).free());
            ctx.caption('<b>12 direct pointers</b> point straight at data blocks');
            for (const r of [6, 7, 8, 9]) a.ino.parts.mark(r, PAL.p2);
            for (const [r, n] of [[6, 20], [7, 21], [8, 27]]) { a.A.arc(a.row(r), a.blk(n).pos(0.1), { color: PAL.accent2, h: 1.2 }); await ctx.wait(300); }
            tag.set('12 direct × 4 KB = 48 KB');
            await ctx.wait(2200);
          } else if (k === 1) {
            ctx.caption('The file grows past 48 KB. The <b>single indirect</b> pointer leads to block 30…');
            a.ino.parts.set(9, 1, 'all used'); a.ino.parts.set(10, 1, '→ 30'); a.ino.parts.set(5, 1, '60 KB');
            a.ino.parts.mark(10, PAL.p2);
            a.blk(30).set('pointers', PAL.accent2);
            a.A.arc(a.row(10), a.blk(30).pos(0.1), { color: PAL.accent, h: 1.4 });
            await a.blk(30).actor.pulse(1, 0.12);
            ctx.caption('…a block that holds <b>nothing but pointers</b>: up to 1024 more data blocks');
            for (const n of [31, 32, 33]) { a.blk(n).set('notes', PAL.p2); a.A.arc(a.blk(30).pos(0.1), a.blk(n).pos(0.1), { color: PAL.accent2, h: 0.7 }); await ctx.wait(300); }
            tag.set('+ 1024 × 4 KB = 4 MB');
            await ctx.wait(2200);
          } else if (k === 2) {
            ctx.caption('<b>Double indirect</b>: a block of pointers to <b>blocks of pointers</b>');
            a.ino.parts.set(11, 1, '→ ptr block'); a.ino.parts.mark(11, PAL.p2);
            pbox('ptrs', [10.6, 0.2, -4.6]);
            arc(a.row(11), [10.6, 0.5, -4.6], 1.8);
            await ctx.wait(400);
            for (const [x, z] of [[9.6, -2.2], [11.6, -2.2]] as [number, number][]) {
              pbox('ptrs', [x, 0.2, z]); arc([10.6, 0.5, -4.4], [x, 0.5, z], 0.6);
              for (const dx of [-0.45, 0.45]) { void pbox('', [x + dx, 0.2, z + 2.2], PAL.p2).scaleTo(0.55, 1); arc([x, 0.5, z + 0.2], [x + dx, 0.4, z + 2.0], 0.5); }
              await ctx.wait(400);
            }
            tag.set('+ 1024 × 1024 blocks = 4 GB');
            await ctx.wait(2400);
          } else {
            ctx.caption('<b>Triple indirect</b> adds one more level of pointer blocks: about <b>4 TB</b>');
            a.ino.parts.set(12, 1, '→ ptr block'); a.ino.parts.mark(12, PAL.p2);
            const t2 = pbox('ptrs', [10.6, 0.2, -6.6], PAL.p4);
            arc(a.row(12), [10.6, 0.7, -6.6], 2.0);
            arc([10.6, 0.7, -6.4], [10.6, 0.7, -4.9], 0.5);
            await t2.pulse(1, 0.12);
            tag.set('+ 1024³ blocks ≈ 4 TB');
            ctx.caption('Each extra level costs one more disk read, but only for the far end of huge files');
            await ctx.wait(2800);
          }
        }, 200);
      }
    },
    {
      label: 'Links', icon: 'swap', title: 'Hard and soft links',
      body: ['A **hard link** is simply a second directory entry with the **same inode number**. Both names are equally real; the inode counts how many names point to it.', 'A **symbolic (soft) link** is a tiny separate file that contains a **path**. Delete the original name and the hard link still works, because the inode lives on until its last name is gone. The symlink breaks: its path now leads nowhere.'],
      widget: [{ t: 'code', code: '$ ln notes.txt hard.txt     # same inode\n$ ln -s notes.txt soft.txt  # a path\n$ ls -li\n12 notes.txt\n12 hard.txt\n77 soft.txt -> notes.txt' }],
      focus: ['dir', 'ino', 'soft', 'k', ...range(16).map(i => 'k' + i)],
      async play(ctx, a) {
        const toData = async (from: V3, col: string) => {
          await ctx.send([from, cellAt(a.ino, 0, 0)], { color: col, speed: 55 });
          await ctx.send([cellAt(a.ino, 6, 1), a.blk(20).actor], { color: col, speed: 55 });
          await a.blk(20).actor.pulse(1, 0.12);
        };
        await ctx.loop(async () => {
          a.dir.parts.restore(); a.ino.parts.restore(); a.soft.show(false); a.soft.parts.set('“notes.txt”', PAL.p6);
          ctx.caption('<b>ln notes.txt hard.txt</b>: a new name, pointing at the <b>same inode 12</b>');
          a.dir.parts.set(3, 0, 'hard.txt'); a.dir.parts.set(3, 1, '12'); a.dir.parts.mark(3, PAL.p2);
          await ctx.send([cellAt(a.dir, 3, 1), cellAt(a.ino, 0, 0)], { label: '12', color: PAL.p2, speed: 55, size: 0.55 });
          a.ino.parts.set(4, 1, '2'); a.ino.parts.mark(4, PAL.p2);
          ctx.caption('The inode’s <b>link count</b> goes up to 2. Two names, one file');
          await ctx.wait(1700);
          ctx.caption('<b>ln -s notes.txt soft.txt</b>: a new little file (inode 77) that contains the path “notes.txt”');
          a.dir.parts.set(4, 0, 'soft.txt'); a.dir.parts.set(4, 1, '77'); a.dir.parts.mark(4, PAL.p6);
          a.soft.show(true); await a.soft.pulse(1, 0.1);
          await ctx.wait(1700);
          ctx.caption('Open <b>soft.txt</b>: read the path inside, then look up “notes.txt” again → inode 12');
          await ctx.send([cellAt(a.dir, 4, 1), a.soft], { color: PAL.p6, speed: 55 });
          await ctx.send([a.soft, cellAt(a.dir, 1, 0)], { label: 'notes.txt', color: PAL.p6, speed: 55, size: 0.8 });
          await toData(cellAt(a.dir, 1, 1), PAL.p6);
          await ctx.wait(500);
          ctx.caption('Now <b>rm notes.txt</b>: only the name is removed. The link count drops to 1');
          a.dir.parts.set(1, 0, '(removed)'); a.dir.parts.set(1, 1, ''); a.dir.parts.mark(1, PAL.line);
          a.ino.parts.set(4, 1, '1');
          await ctx.wait(1600);
          ctx.caption('<b>hard.txt</b> still works: it leads to inode 12, which still exists');
          await toData(cellAt(a.dir, 3, 1), PAL.ok);
          const ok = ctx.tag('hard.txt ✓', cellAt(a.dir, 3, 0, 0.8), { cls: 'ok' });
          await ctx.wait(900);
          ctx.caption('<b>soft.txt</b> is broken: the name “notes.txt” it points to is gone');
          await ctx.send([cellAt(a.dir, 4, 1), a.soft], { color: PAL.p6, speed: 55 });
          await ctx.send([a.soft, cellAt(a.dir, 1, 0)], { label: 'notes.txt', color: PAL.danger, speed: 55, size: 0.8 });
          a.soft.parts.set('“notes.txt” ✗', PAL.danger);
          const bad = ctx.tag('soft.txt ✗ dangling', cellAt(a.dir, 4, 0, 0.8), { cls: 'bad' });
          await ctx.wait(2600);
          ok.remove(); bad.remove();
        }, 300);
      }
    }
  ]
});

/* =========================================================
   4. Journaling & crash recovery
   ========================================================= */
const JREC = ['inode 12: used', 'bitmap: 7 = 1', 'ana/ + notes.txt'];
const journaling = defineLesson({
  id: 'journaling',
  title: 'Journaling & Crash Recovery',
  sub: 'Keeping the disk consistent when the power goes out.',
  min: 8,
  learn: [
    ['Why one file operation means several disk writes', 1],
    ['Write-ahead logging: log, commit, apply, checkpoint', 2],
    ['How the journal is replayed (or discarded) after a crash', 3],
    ['Copy-on-write file systems and free snapshots', 4]
  ],
  scene: b => {
    const op = b.add('op', box('create notes.txt', PAL.p2, { w: 3.2, d: 1.4, h: 0.5, name: 'the kernel’s job', textH: 0.38 }), { at: [-8.0, 0, -3.4], name: 'A file operation', desc: 'Creating one file needs several separate writes to different places on the disk.' });
    const power = b.add('power', M.powerButton(), { at: [-8.0, 0, 0.6], name: 'Power', desc: 'Power can fail at any moment, even between two writes.' });
    const disk = b.add('disk', M.platform(11.2, 6.0, { label: 'Disk: file-system structures' }), { at: [2.4, 0, -1.6], name: 'The disk', desc: 'The real, permanent copies of the file-system structures.' });
    const ino = b.add('ino', box('inode 12: free', PAL.paper, { w: 3.6, d: 1.4, h: 0.45, name: 'inode table', nameColor: DARK, textH: 0.38 }), { at: [-0.6, 0.32, -2.9], name: 'Inode table', desc: 'Says whether inode 12 is in use, and what file it describes.' });
    const bm = range(6).map(i => b.add(`bm${i}`, box('0', PAL.paper, { w: 0.7, d: 1.0, h: 0.4, name: String(4 + i), nameColor: DARK, textH: 0.4 }), { at: [3.1 + i * 0.8, 0.32, -2.9], name: `Bitmap bit for block ${4 + i}`, desc: '1 = this block is in use, 0 = free.' }));
    b.tag('free-space bitmap', [2.7, 0.55, -0.35], { cls: 'soft', parent: disk });
    const dirent = b.add('dirent', box('ana/: photo.jpg', PAL.paper, { w: 3.6, d: 1.4, h: 0.45, name: 'directory ana/', nameColor: DARK, textH: 0.38 }), { at: [-0.6, 0.32, 0.0], name: 'Directory ana/', desc: 'The list of names in ana’s directory.' });
    const jplat = b.add('jplat', M.platform(11.2, 2.4, { label: 'Journal (a reserved area of the disk)' }), { at: [2.4, 0, 3.4], name: 'Journal', desc: 'A small log area. Changes are written here first, then to their real places.' });
    const J = range(4).map(i => b.add(`j${i}`, box('', PAL.slabTop, { w: 2.4, d: 1.25, h: 0.4, textH: 0.32 }), { at: [-1.8 + i * 2.6, 0.32, 3.3], name: `Journal record ${i + 1}`, desc: 'One planned change, or the COMMIT mark that says the whole group is complete.' }));
    // copy-on-write area
    const cow = b.add('cow', M.platform(11.2, 5.0, { label: 'A copy-on-write file system' }), { at: [2.4, 0, -9.0], name: 'Copy-on-write disk', desc: 'Blocks are never overwritten in place: changes go to new blocks.' });
    const cb = (id: string, label: string, x: number, z: number, col: string, name: string, desc: string, hidden = false) => b.add(id, box(label, col, { w: 2.0, d: 1.1, h: 0.42, textH: 0.34 }), { at: [x, 0.32, z], name, desc, hidden });
    const sb = cb('sb', 'super → v1', -1.6, -9.2, PAL.accent2, 'Superblock', 'The one fixed place that says which root is current.');
    const r1 = cb('r1', 'root v1', 1.6, -10.3, PAL.p4, 'Root block, version 1', 'Points to the file’s data blocks.');
    const a1 = cb('a1', 'A', 4.8, -10.3, PAL.p2, 'Data block A', 'Unchanged data: shared by both versions.');
    const b1 = cb('b1', 'B', 6.9, -10.3, PAL.p2, 'Data block B', 'The block that is about to change.');
    const r2 = cb('r2', 'root v2', 1.6, -7.8, PAL.p4, 'Root block, version 2', 'A new root pointing at A and the new B′.', true);
    const b2 = cb('b2', 'B′', 6.9, -7.8, PAL.p5, 'New data block B′', 'The changed data, written to a fresh block.', true);
    const A = arrowLayer(b);
    const resetDisk = () => {
      ino.parts.set('inode 12: free', PAL.paper);
      ['1', '1', '0', '0', '1', '0'].forEach((v, i) => bm[i].parts.set(v, v === '1' ? PAL.p4 : PAL.paper));
      dirent.parts.set('ana/: photo.jpg', PAL.paper);
      J.forEach(j => j.parts.set('', PAL.slabTop));
      sb.parts.set('super → v1', PAL.accent2);
    };
    b.onReset(resetDisk);
    const parts = [ino, bm[3], dirent];
    const apply = [() => ino.parts.set('inode 12: used', PAL.p2), () => bm[3].parts.set('1', PAL.p2), () => dirent.parts.set('ana/: notes.txt, photo.jpg', PAL.p2)];
    return { op, power, disk, ino, bm, dirent, jplat, J, cow, sb, r1, a1, b1, r2, b2, A, resetDisk, parts, apply };
  },
  steps: [
    {
      label: 'The problem', icon: 'warn', title: 'Half-finished updates',
      body: ['Creating one file touches several places on the disk: the **inode**, the **free-space bitmap** and the **directory**. The disk can only write them one at a time.', 'If the power fails in between, the structures disagree: the disk is **inconsistent**. Older systems ran `fsck` at boot to scan and repair the entire disk, which could take hours.'],
      widget: [{ t: 'list', items: ['Write the inode', 'Update the bitmap', '⚡ Power cut', 'The directory entry is never written'], cycle: true }],
      focus: ['op', 'power', 'disk', 'ino', 'dirent', 'bm0', 'bm1', 'bm2', 'bm3', 'bm4', 'bm5'],
      async play(ctx, a) {
        const beat = beats(ctx);
        await ctx.loop(async () => {
          a.resetDisk();
          beat(0); ctx.caption('Creating <b>notes.txt</b> needs 3 writes. Write 1: mark <b>inode 12</b> as used');
          await ctx.send([a.op, a.ino], { label: '1', color: PAL.p2, speed: 50, size: 0.55 });
          a.apply[0](); await a.ino.pulse(1, 0.06);
          beat(1); ctx.caption('Write 2: mark <b>block 7</b> as used in the free-space bitmap');
          await ctx.send([a.op, a.bm[3]], { label: '2', color: PAL.p2, speed: 50, size: 0.55 });
          a.apply[1](); await a.bm[3].pulse(1, 0.1);
          beat(2); ctx.caption('<b>⚡ Power cut!</b> Write 3, the directory entry, never happens');
          await crash(ctx, a.power, [a.disk, a.ino, a.dirent, ...a.bm, a.op]);
          beat(3); ctx.caption('After reboot: inode 12 and block 7 are <b>in use</b>, but no directory lists notes.txt');
          const t = ctx.tag('used, but no name points here', a.ino, { cls: 'bad', dy: 1.2 });
          await ctx.wait(2400);
          t.remove();
          ctx.caption('<b>fsck</b> must scan <b>every</b> inode and block on the disk to find the mistake. On a big disk: hours');
          const bar = ctx.spawn({ obj: M.block(0.25, 1.2, 6.0, PAL.accent, [0, 0, 0], { r: 0.05, opacity: 0.55 }) }, [-3.0, 0.75, -1.6]);
          const scan = ctx.tag('fsck: scanning…', [-3.0, 2.0, -1.6], { cls: 'mono' });
          await ctx.tween(3000, k => { const x = -3.0 + k * 10.8; bar.obj.position.x = x; scan.moveTo([x, 2.0, -1.6]); });
          a.ino.parts.set('inode 12: free', PAL.paper); a.bm[3].parts.set('0', PAL.paper);
          scan.set('fsck: fixed 2 errors'); scan.cls('ok');
          ctx.caption('Repaired, but only after reading the <b>whole</b> disk');
          await ctx.wait(2000);
        }, 300);
      }
    },
    {
      label: 'The journal', icon: 'list', title: 'Write-ahead logging',
      body: ['A **journaling** file system (ext4, NTFS, XFS) first writes a description of **all** the planned changes into a **journal**, followed by a **commit** record.', 'Only then does it make the real changes (**apply**). When they are all on disk, the journal entry is marked finished (**checkpoint**) and its space reused.'],
      widget: [{ t: 'states', items: ['Log intent', 'Commit', 'Apply', 'Checkpoint'], cycle: true }],
      focus: ['op', 'disk', 'ino', 'dirent', 'bm0', 'bm1', 'bm2', 'bm3', 'bm4', 'bm5', 'jplat', 'j0', 'j1', 'j2', 'j3'],
      async play(ctx, a) {
        const beat = beats(ctx);
        await ctx.loop(async () => {
          a.resetDisk();
          beat(0); ctx.caption('<b>1 · Log</b>: write every planned change into the journal first');
          for (let k = 0; k < 3; k++) {
            await ctx.send([a.op, a.J[k]], { label: String(k + 1), color: PAL.p4, speed: 50, size: 0.5 });
            a.J[k].parts.set(JREC[k], PAL.p4);
          }
          beat(1); ctx.caption('<b>2 · Commit</b>: one small record that says “this group is complete”');
          await ctx.send([a.op, a.J[3]], { label: '✓', color: PAL.ok, speed: 50, size: 0.5 });
          a.J[3].parts.set('COMMIT', PAL.ok); await a.J[3].pulse(1, 0.1);
          await ctx.wait(600);
          beat(2); ctx.caption('<b>3 · Apply</b>: now copy each change to its real place on the disk');
          for (let k = 0; k < 3; k++) {
            await ctx.send([a.J[k], a.parts[k]], { label: String(k + 1), color: PAL.p2, speed: 50, size: 0.5 });
            a.apply[k]();
          }
          beat(3); ctx.caption('<b>4 · Checkpoint</b>: everything is on disk, so the journal entry can be thrown away');
          await ctx.wait(800);
          a.J.forEach(j => j.parts.set('', PAL.slabTop));
          await ctx.wait(2000);
        }, 300);
      }
    },
    {
      label: 'Crash & replay', icon: 'replay', title: 'Recovering after a crash',
      body: ['After a crash, the file system reads only the **journal**, not the whole disk. A transaction **with** a commit record is **replayed**: its changes are applied again, which is safe even if some were already done.', 'A transaction **without** a commit record is simply **discarded**: the real structures were never touched, so the disk is still in its old, consistent state. Recovery takes seconds instead of hours.'],
      widget: [{ t: 'compare', a: ['Crash after commit', 'Replay the journal: the change completes'], b: ['Crash before commit', 'Discard the entry: as if it never started'] }],
      focus: ['op', 'power', 'disk', 'ino', 'dirent', 'bm0', 'bm1', 'bm2', 'bm3', 'bm4', 'bm5', 'jplat', 'j0', 'j1', 'j2', 'j3'],
      async play(ctx, a) {
        const all = [a.disk, a.ino, a.dirent, ...a.bm, a.op, a.jplat, ...a.J];
        await ctx.loop(async i => {
          a.resetDisk();
          const late = i % 2 === 0;
          ctx.caption(late ? 'Log the three changes and the <b>commit</b>…' : 'Log the changes… (no commit yet)');
          const n = late ? 3 : 2;
          for (let k = 0; k < n; k++) {
            await ctx.send([a.op, a.J[k]], { label: String(k + 1), color: PAL.p4, speed: 55, size: 0.5 });
            a.J[k].parts.set(JREC[k], PAL.p4);
          }
          if (late) {
            await ctx.send([a.op, a.J[3]], { label: '✓', color: PAL.ok, speed: 55, size: 0.5 });
            a.J[3].parts.set('COMMIT', PAL.ok);
            ctx.caption('…and start applying: the inode is written…');
            await ctx.send([a.J[0], a.ino], { label: '1', color: PAL.p2, speed: 55, size: 0.5 });
            a.apply[0]();
          }
          ctx.caption(late ? '<b>⚡ Power cut</b> in the middle of applying!' : '<b>⚡ Power cut</b> before the commit record was written!');
          await crash(ctx, a.power, all);
          ctx.caption('Reboot. The file system reads <b>only the journal</b>…');
          await a.jplat.glow(1, 200);
          await ctx.wait(900);
          if (late) {
            const t = ctx.tag('committed → replay', a.J[3], { cls: 'ok', dy: 1.1 });
            ctx.caption('It finds a <b>committed</b> transaction, so it <b>replays</b> every change in it');
            for (let k = 0; k < 3; k++) {
              await a.J[k].glow(1, 150);
              await ctx.send([a.J[k], a.parts[k]], { label: String(k + 1), color: PAL.p2, speed: 50, size: 0.5 });
              a.apply[k]();
              await a.J[k].glow(0, 150);
            }
            ctx.caption('All three structures agree again: <b>consistent</b>, in seconds');
            t.remove();
          } else {
            const t = ctx.tag('no COMMIT → discard', a.J[1], { cls: 'bad', dy: 1.1 });
            ctx.caption('No commit record: the transaction never counted. <b>Discard</b> it');
            await ctx.all(...a.J.slice(0, 2).map(j => j.fade(0.2, 500)));
            a.J.forEach(j => { j.parts.set('', PAL.slabTop); j.setFade(1); });
            ctx.caption('The real structures were never touched: still the old, <b>consistent</b> disk');
            t.remove();
          }
          await a.jplat.glow(0, 200);
          const ok = ctx.tag('consistent ✓', a.disk, { cls: 'ok', dy: 1.4 });
          await ctx.wait(2400);
          ok.remove();
        }, 300);
      }
    },
    {
      label: 'Copy-on-write', icon: 'copy', title: 'Copy-on-write file systems',
      body: ['**Copy-on-write** file systems like ZFS, Btrfs and APFS never overwrite live data. A change is written to a **new** block, then new copies of the blocks that point to it, up to a new root.', 'Finally one small write switches the **superblock** to the new root. A crash before that leaves the old tree, after it the new one, never a mix. And the old root still describes the old version: a **snapshot**, almost for free.'],
      widget: [{ t: 'compare', a: ['Journaling', 'ext4, NTFS: log, then update in place'], b: ['Copy-on-write', 'ZFS, Btrfs, APFS: never overwrite'], hl: 'b' }],
      focus: ['cow', 'sb', 'r1', 'a1', 'b1', 'r2', 'b2'],
      async play(ctx, a) {
        const P = (x: Actor): V3 => { const p = x.at(); return [p[0], 0.85, p[2]]; };
        await ctx.loop(async () => {
          a.A.clear(); a.r2.show(false); a.b2.show(false); a.sb.parts.set('super → v1', PAL.accent2);
          [a.r1, a.a1, a.b1].forEach(x => x.setGlow(0));
          const sbArrow = a.A.arc(P(a.sb), P(a.r1), { h: 0.6 });
          a.A.arc(P(a.r1), P(a.a1), { h: 0.6 }); a.A.arc(P(a.r1), P(a.b1), { h: 1.0 });
          ctx.caption('The superblock points to <b>root v1</b>, which points to blocks <b>A</b> and <b>B</b>');
          await ctx.wait(1800);
          ctx.caption('Change B. Copy-on-write <b>never overwrites</b> B: it writes the new data to a fresh block <b>B′</b>');
          a.b2.show(true);
          await ctx.send([a.b1, a.b2], { label: 'edit', color: PAL.p5, speed: 55, size: 0.6 });
          await a.b2.pulse(1, 0.1);
          ctx.caption('The root must point at B′, so a new <b>root v2</b> is written too. It shares A with v1');
          a.r2.show(true); await a.r2.pulse(1, 0.1);
          a.A.arc(P(a.r2), P(a.a1), { color: PAL.p4, h: 0.6 }); a.A.arc(P(a.r2), P(a.b2), { color: PAL.p4, h: 0.6 });
          await ctx.wait(1800);
          ctx.caption('One small, <b>atomic</b> write flips the superblock to v2. Before it: old tree. After it: new tree');
          sbArrow.removeFromParent();
          a.A.arc(P(a.sb), P(a.r2), { color: PAL.accent, h: 0.6 });
          a.sb.parts.set('super → v2', PAL.accent); await a.sb.pulse(1, 0.1);
          await ctx.wait(1600);
          ctx.caption('Root v1, A and B are still intact: keep them and you have a <b>snapshot</b> of the old version');
          await ctx.all(a.r1.glow(1, 300), a.b1.glow(1, 300));
          const snap = ctx.tag('snapshot v1', a.r1, { cls: 'ok', dy: 1.0 });
          await ctx.wait(2600);
          snap.remove();
        }, 300);
      }
    }
  ]
});

/** power cut: everything goes dark for a moment, then "reboot" */
async function crash(ctx: StepCtx, power: Actor, things: Actor[]) {
  const t = ctx.tag('⚡ power cut', power, { cls: 'bad', dy: 1.4 });
  await power.pulse(2, 0.12);
  await ctx.all(...things.map(x => x.fade(0.12, 350)));
  await ctx.wait(900);
  t.set('rebooting…');
  await ctx.all(...things.map(x => x.fade(1, 450)));
  t.remove();
}

/* =========================================================
   5. The virtual file system
   ========================================================= */
const vfs = defineLesson({
  id: 'virtual-file-system',
  title: 'The Virtual File System',
  sub: 'One interface over many file systems.',
  min: 7,
  learn: [
    ['How the VFS lets one open() work on any file system', 1],
    ['What mounting does to the directory tree', 2],
    ['Why devices and kernel data can look like files', 3]
  ],
  scene: b => {
    const T = terraces(b, [
      { id: 'apps', label: 'Programs', desc: 'They only ever call open, read, write and close.' },
      { id: 'vfsl', label: 'VFS', color: PAL.accent2, desc: 'The virtual file system layer: one interface, which hands every call to the right file system.' },
      { id: 'fsl', label: 'File systems', color: PAL.p4, desc: 'Each file system knows its own on-disk format (or makes data up, like procfs).' },
      { id: 'dev', label: 'Where the bytes live', color: '#6F7C78', desc: 'Disks, USB sticks, servers, or the kernel itself.' }
    ], { w: 11.4, d: 2.6, rise: 1.2, run: 3.1, at: [3.8, 0, 4.6] });
    const on = T.on;
    const app = (id: string, icon: M.AppIcon, title: string, x: number, desc: string) => b.add(id, M.appWindow(icon, { title, w: 1.3, h: 1.45 }), { at: on('apps', x, 0.2), name: title, desc });
    const editor = app('editor', 'doc', 'editor', -3.4, 'Opens /home/ana/notes.txt.');
    const viewer = app('viewer', 'image', 'photos', 0, 'Opens /media/usb/photos/trip.jpg.');
    const term = app('term', 'term', 'terminal', 3.4, 'Runs cat on all sorts of files.');
    const vbox = b.add('vbox', box('VFS: open · read · write · close', PAL.paper, { w: 10.2, d: 1.5, h: 0.45, textH: 0.46 }), { at: on('vfsl', 0), name: 'VFS interface', desc: 'The same calls for every file system. Linux keeps generic inodes and directory entries (dentries) here.' });
    const F = (id: string, label: string, x: number, desc: string) => b.add(id, box(label, PAL.paper, { w: 2.0, d: 1.5, h: 0.45, textH: 0.42 }), { at: on('fsl', x), name: label, desc });
    const ext4 = F('ext4', 'ext4', -4.4, 'The usual Linux disk file system, with inodes and a journal.');
    const vfat = F('vfat', 'vfat', -2.2, 'FAT, the format of most USB sticks and SD cards.');
    const nfs = F('nfs', 'NFS', 0, 'Network File System: the “disk” is another computer.');
    const procfs = F('procfs', 'procfs', 2.2, 'Not on any disk: the kernel makes up the contents when you read.');
    const devfs = F('devfs', 'devtmpfs', 4.4, 'Files under /dev that stand for devices.');
    const ssd = b.add('ssd', M.ssd(), { at: on('dev', -4.4), scale: 0.5, name: 'SSD', desc: 'Holds the ext4 file system.' });
    const usb = b.add('usb', M.chip('USB', PAL.p6, { w: 1.6, d: 0.9 }), { at: on('dev', -2.2), name: 'USB stick', desc: 'Formatted with FAT.' });
    const nas = b.add('nas', M.chip('server', PAL.p4, { w: 1.8, d: 1.3 }), { at: on('dev', 0), name: 'File server', desc: 'Another computer on the network that shares its files.' });
    const cpu = b.add('cpu', M.cpuChip({ size: 1.2 }), { at: on('dev', 2.2), name: 'The kernel’s own data', desc: 'procfs answers from information the kernel keeps in memory: CPUs, processes, memory use.' });
    const kb = b.add('kb', M.keyboard(), { at: on('dev', 4.4), scale: 0.8, name: 'Keyboard / terminal', desc: 'A device, reachable through a file in /dev.' });
    // the directory tree (screen-aligned) on the left
    const TR = fsTree(b, [
      { id: 'root', label: '/', dir: true, at: [-10, -7.2] },
      { id: 'home', label: 'home', dir: true, at: [-13.4, -4.4], parent: 'root' },
      { id: 'media', label: 'media', dir: true, at: [-11.1, -4.4], parent: 'root' },
      { id: 'proc', label: 'proc', dir: true, at: [-8.8, -4.4], parent: 'root', color: PAL.p3, desc: 'Not a real directory on a disk: procfs is mounted here.' },
      { id: 'dev', label: 'dev', dir: true, at: [-6.5, -4.4], parent: 'root', color: PAL.p3, desc: 'devtmpfs is mounted here: one file per device.' },
      { id: 'ana', label: 'ana', dir: true, at: [-13.4, -1.6], parent: 'home' },
      { id: 'usbdir', label: 'usb', dir: true, at: [-11.1, -1.6], parent: 'media', desc: 'An empty directory, used as a mount point.' },
      { id: 'cpuinfo', label: 'cpuinfo', at: [-8.8, -1.6], parent: 'proc', desc: 'Reading it shows the CPU model. The text is generated on the spot.' },
      { id: 'tty', label: 'tty', at: [-6.5, -1.6], parent: 'dev', desc: 'The terminal device: reading it returns what you type.' },
      { id: 'notes', label: 'notes.txt', at: [-13.4, 1.2], parent: 'ana' },
      { id: 'photos', label: 'photos', dir: true, at: [-11.1, 1.2], parent: 'usbdir', color: PAL.p6, hidden: true, desc: 'A directory on the USB stick.' },
      { id: 'trip', label: 'trip.jpg', at: [-11.1, 4.0], parent: 'photos', hidden: true, desc: 'A file on the USB stick.' }
    ], { iso: true, scale: 1.15 });
    b.onReset(() => { [ext4, vfat, nfs, procfs, devfs].forEach(f => f.parts.set(null, PAL.paper)); });
    return { T, editor, viewer, term, vbox, ext4, vfat, nfs, procfs, devfs, ssd, usb, nas, cpu, kb, TR };
  },
  steps: [
    {
      label: 'VFS', icon: 'layers', title: 'One API, many file systems',
      body: ['Programs use the same few calls for every file: `open`, `read`, `write`, `close`. Underneath, the files may sit on an ext4 SSD, a FAT USB stick or a server across the network.', 'The **virtual file system** (VFS) layer makes that work. It receives every call, works out which file system the path belongs to, and hands the call to that file system’s own code.'],
      widget: [{ t: 'layers', rows: [['Programs', ['open', 'read', 'write']], ['VFS', ['inodes', 'dentries'], true], ['File systems', ['ext4', 'FAT', 'NFS']]] }],
      focus: ['apps', 'vfsl', 'fsl', 'dev', 'editor', 'viewer', 'term', 'vbox', 'ext4', 'vfat', 'nfs', 'procfs', 'devfs', 'ssd', 'usb', 'nas', 'cpu', 'kb'],
      async play(ctx, a) {
        const reqs: [Actor, string, BoxActor, Actor, string][] = [
          [a.editor, '/home/ana/notes.txt', a.ext4, a.ssd, PAL.p2],
          [a.viewer, '/media/usb/photos/trip.jpg', a.vfat, a.usb, PAL.p6],
          [a.term, '/net/share/report.pdf', a.nfs, a.nas, PAL.p4]
        ];
        await ctx.loop(async i => {
          const [app, path, fs, dev, col] = reqs[i % 3];
          ctx.caption(`The <b>${app.name}</b> calls open("${path}"). Same call as always`);
          await ctx.send([app, a.vbox], { label: 'open', color: col, speed: 50, size: 0.65 });
          await a.vbox.pulse(1, 0.04);
          const t = ctx.tag(`${path} → ${fs.parts.value()}`, a.vbox, { cls: 'mono', dy: 1.0 });
          ctx.caption(`The VFS sees the path belongs to <b>${fs.parts.value()}</b> and passes the call down`);
          fs.parts.set(null, col);
          await ctx.send([a.vbox, fs, dev], { color: col, speed: 50 });
          await dev.pulse(1, 0.06);
          ctx.caption(`${fs.parts.value()} speaks its own format. The bytes come back up the same way`);
          await ctx.send([dev, fs, a.vbox, app], { label: 'data', color: col, speed: 45, size: 0.65 });
          t.remove(); fs.parts.set(null, PAL.paper);
          await ctx.wait(500);
        }, 300);
      }
    },
    {
      label: 'Mounting', icon: 'tree', title: 'Mounting',
      body: ['**Mounting** attaches a whole file system to a directory of the existing tree, the **mount point**. Plug in a USB stick and its files may appear under `/media/usb`.', 'From then on, any path that passes through the mount point is answered by the stick’s file system. Unmount it and the directory is empty again. Windows gives each volume a drive letter (`D:`) instead.'],
      widget: [{ t: 'code', code: '$ mount /dev/sdb1 /media/usb\n$ ls /media/usb\nphotos\n$ df -h /media/usb\nFilesystem  Size  Used  Avail\n/dev/sdb1    58G   12G    46G' }],
      focus: ['root', 'home', 'media', 'proc', 'dev', 'ana', 'usbdir', 'cpuinfo', 'tty', 'notes', 'photos', 'trip'],
      async play(ctx, a) {
        const N = (id: string) => a.TR.nodes.get(id)!;
        await ctx.loop(async () => {
          ['photos', 'trip'].forEach(id => { N(id).show(false); a.TR.showWire(id, false); });
          a.vfat.parts.set(null, PAL.paper);
          ctx.caption('<b>/media/usb</b> is just an empty directory on the main disk');
          await N('usbdir').glow(1, 200);
          const t = ctx.tag('empty', a.TR.top('usbdir', 1.0), { cls: 'mono' });
          await ctx.wait(1600);
          ctx.caption('Plug in a <b>USB stick</b>. It carries its own FAT file system with its own tree');
          const [sx, sz] = a.TR.W(-7.4, 2.8), [ex, ez] = a.TR.W(-7.4, 6.5);
          const stick = ctx.spawn(M.chip('USB', PAL.p6, { w: 1.5, d: 0.85 }), [ex, 0, ez], { rot: Math.PI / 4 });
          await stick.hop([sx, 0, sz], 700, 1.0);
          await ctx.wait(600);
          ctx.caption('<b>mount /dev/sdb1 /media/usb</b>: attach the stick’s file system right here');
          a.vfat.parts.set(null, PAL.p6);
          await ctx.send([stick, N('usbdir')], { label: 'mount', color: PAL.p6, speed: 45, size: 0.7 });
          for (const id of ['photos', 'trip']) { N(id).show(true); a.TR.showWire(id, true); await N(id).pulse(1, 0.1); }
          t.set('mount point: vfat'); t.cls('ok');
          ctx.caption('The stick’s own tree now <b>appears</b> under /media/usb');
          await ctx.wait(1500);
          ctx.caption('Follow <b>/media/usb/photos/trip.jpg</b>. Past the mount point, <b>vfat</b> answers the lookups');
          const w = ctx.spawn(M.token('', PAL.accent2, { size: 0.45 }), a.TR.top('root', 0.5));
          for (const id of ['media', 'usbdir', 'photos', 'trip']) {
            if (id === 'photos') w.tint(PAL.p6);
            await w.hop(a.TR.top(id, 0.5), 600, 0.9);
            await N(id).pulse(1, 0.08);
          }
          await ctx.wait(1300);
          w.obj.removeFromParent();
          ctx.caption('<b>umount /media/usb</b>: the stick’s files vanish from the tree, the directory is empty again');
          for (const id of ['trip', 'photos']) { N(id).show(false); a.TR.showWire(id, false); }
          a.vfat.parts.set(null, PAL.paper);
          await stick.hop([ex, 0, ez], 700, 1.0); stick.obj.removeFromParent();
          t.set('empty'); t.cls('ok', false);
          await ctx.wait(2000);
          t.remove(); await N('usbdir').glow(0, 200);
        }, 300);
      }
    },
    {
      label: 'All is a file', icon: 'folder', title: 'Everything is a file',
      body: ['Unix stretches the idea further: **devices**, **pipes** and even **kernel information** show up as files, under `/dev` and `/proc`.', 'Reading `/proc/cpuinfo` does not touch any disk: the kernel writes the text on the spot. Reading `/dev/tty` returns what you type. One set of tools (`cat`, `cp`, `grep`) works on all of them.'],
      widget: [{ t: 'code', code: '$ cat /proc/cpuinfo | grep "model name" | head -1\nmodel name : AMD Ryzen 7 7840U\n$ ls /dev\nnull  sda  tty  urandom  …' }],
      focus: 'all', dim: false,
      async play(ctx, a) {
        const N = (id: string) => a.TR.nodes.get(id)!;
        const reads: [string, string, BoxActor, Actor, string, string][] = [
          ['notes', 'cat /home/ana/notes.txt', a.ext4, a.ssd, 'buy milk', 'bytes stored on the SSD'],
          ['cpuinfo', 'cat /proc/cpuinfo', a.procfs, a.cpu, 'model name', 'text the kernel writes <b>on the spot</b>: no disk at all'],
          ['tty', 'cat /dev/tty', a.devfs, a.kb, 'h i ⏎', 'whatever you <b>type</b> on the keyboard']
        ];
        await ctx.loop(async i => {
          const [node, cmd, fs, src, out, what] = reads[i % 3];
          ctx.caption(`<b>${cmd}</b>: the same open() and read() as for any file`);
          await N(node).glow(1, 200);
          const t = ctx.tag(cmd, a.term, { cls: 'mono', dy: 2.1 });
          await ctx.send([a.term, a.vbox, fs], { label: 'read', color: PAL.p2, speed: 50, size: 0.6 });
          fs.parts.set(null, PAL.p2);
          await ctx.send([fs, src], { color: PAL.p2, speed: 50 });
          await src.pulse(1, 0.06);
          ctx.caption(`What comes back is ${what}`);
          await ctx.send([src, fs, a.vbox, a.term], { label: out, color: PAL.p1, speed: 45, size: 0.8 });
          await ctx.wait(1300);
          t.remove(); fs.parts.set(null, PAL.paper); await N(node).glow(0, 200);
        }, 300);
      }
    }
  ]
});

export const files: Module = {
  id: 'files', n: '07', name: 'File Systems', icon: 'folder',
  lessons: [filesDirs, allocBlocks, inodes, journaling, vfs]
};

