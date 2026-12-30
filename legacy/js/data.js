/* =========================================================
   Brand, icons, modules and the flagship lesson.
   ========================================================= */
window.BRAND = {
  name: 'Kernel Atlas',
  tagline: 'Operating System Concepts',
  handle: '@yourhandle',          // change to your own X handle
  link: 'https://x.com/'          // link opened by the "Created by" badge
};

window.ICONS = {
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z',
  copy: 'M8 8h11v11H8zM5 16V5h11',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  fork: 'M7 4v5a5 5 0 0 0 5 5 5 5 0 0 1 5 5v1M17 4v5a5 5 0 0 1-3 4.6M7 20v-6',
  memory: 'M3 7h18v10H3zM7 10v4M11 10v4M15 10v4M6 17v3M18 17v3',
  drive: 'M3 13h18v6H3zM5 13l3-8h8l3 8M7 16h.01M11 16h.01',
  folder: 'M3 6h6l2 2h10v11H3z',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z',
  box: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12 4 7.5',
  puzzle: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  layers: 'M12 3 3 8l9 5 9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5',
  cpu: 'M7 7h10v10H7zM10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4',
  clock: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M12 7v5l3 2',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7z',
  phone: 'M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4a2 2 0 0 1-2 2A17 17 0 0 1 3 6a2 2 0 0 1 2-2',
  map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15M15 6v15',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6',
  bell: 'M6 16v-5a6 6 0 1 1 12 0v5l2 2H4zM10 21h4',
  power: 'M12 3v9M6.5 6.5a8 8 0 1 0 11 0',
  key: 'M14 10a4 4 0 1 0-1 2.6L21 21M17 17l2-2',
  code: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
  gear: 'M12 9a3 3 0 1 0 0 6 3 3 0 1 0 0-6M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  globe: 'M12 3a9 9 0 1 0 0 18 9 9 0 1 0 0-18M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  flag: 'M5 21V4h11l-2 4 2 4H5',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  swap: 'M4 8h13l-4-4M20 16H7l4 4',
  queue: 'M3 7h4v10H3zM10 7h4v10h-4zM17 7h4v10h-4z',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21a8 8 0 0 1 16 0',
  check: 'M5 12l5 5 9-10',
  stack: 'M4 6h16M4 12h16M4 18h16',
  search: 'M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M20 20l-4.2-4.2',
  warn: 'M12 3 2 20h20zM12 10v4M12 17h.01',
  tree: 'M12 3v5M12 8H6v5M12 8h6v5M6 13v3M18 13v3M4 16h4v4H4zM16 16h4v4h-4z'
};

/* Modules: n, name, icon. Lessons are attached in lessons.js */
window.COURSE = {
  modules: [
    { id: 'foundations', n: '01', name: 'Foundations', icon: 'home', lessons: [] },
    { id: 'processes', n: '02', name: 'Processes & Threads', icon: 'copy', lessons: [] },
    { id: 'scheduling', n: '03', name: 'CPU Scheduling', icon: 'calendar', lessons: [] },
    { id: 'concurrency', n: '04', name: 'Concurrency', icon: 'fork', lessons: [] },
    { id: 'memory', n: '05', name: 'Memory', icon: 'memory', lessons: [] },
    { id: 'io', n: '06', name: 'I/O & Storage', icon: 'drive', lessons: [] },
    { id: 'files', n: '07', name: 'File Systems', icon: 'folder', lessons: [] },
    { id: 'security', n: '08', name: 'Protection & Security', icon: 'shield', lessons: [] },
    { id: 'virtualization', n: '09', name: 'Virtualization', icon: 'box', lessons: [] },
    { id: 'together', n: '10', name: 'Putting It All Together', icon: 'puzzle', lessons: [] }
  ]
};

/* ---------- Flagship lesson (exactly as in the reference) ---------- */
window.LESSON_ONE = {
  id: 'what-is-an-os',
  title: 'What Is an Operating System?',
  sub: 'The layer that sits under every app, handing out processor time, memory and devices so many programs can share one machine.',
  min: 8,
  learn: [
    ['Why every computer needs an OS', 1],
    ['The layer it occupies between software and hardware', 2],
    ['How apps request its services', 3],
    ['What it manages: processor time, RAM, storage and devices', 6],
    ['How the rest of the course fits together', 7]
  ],
  steps: [
    {
      label: 'Meet the OS', icon: 'eye',
      title: 'The program behind every program',
      body: [
        'Every app you open, from a browser to a game, runs on top of one special program: the **operating system**. You rarely see it, but it is always working.',
        'It starts when the computer boots and keeps running until shutdown, quietly deciding who gets the **CPU**, how **memory** is split, and which app may touch which **device**.'
      ],
      focus: ['os'], cam: 'core', anim: 'flow',
      widget: [{ t: 'chips', title: 'Operating systems you already use', items: [['Windows', 'Desktops & laptops', '#7FA7D9'], ['macOS', 'Apple computers', '#B9AEA6'], ['Linux', 'Servers, Android', '#F2C46D'], ['iOS / Android', 'Phones & tablets', '#8DBF8A']] }]
    },
    {
      label: 'The middle layer', icon: 'layers',
      title: 'The layer in the middle',
      body: [
        'A computer is built in layers. **Apps** sit at the top, the **hardware** sits at the bottom, and the OS sits in between, running in **kernel space**.',
        'Apps never drive the hardware directly. They ask the OS, and the OS talks to the CPU, memory and devices for them. That keeps every app simple and every device safe to share.'
      ],
      focus: ['user', 'os', 'cpu', 'mem', 'io'], cam: 'core', anim: 'flow',
      flows: [['user', 'os', 'cpu'], ['user', 'os', 'mem'], ['user', 'os', 'io']],
      widget: [{ t: 'layers', rows: [['Apps', ['Browser', 'Music', 'Editor']], ['Operating system', ['Kernel'], true], ['Hardware', ['CPU', 'RAM', 'Disk']]] }]
    },
    {
      label: 'System calls', icon: 'phone',
      title: 'Asking the OS for help',
      body: [
        'When an app needs something only the OS can do (open a file, send data over the network, draw a window) it makes a **system call**. Control jumps from the app into the kernel.',
        'The kernel checks the request, does the work, and hands back a result. To the app it looks just like calling an ordinary function.'
      ],
      focus: ['user', 'os'], cam: 'core', anim: 'syscall',
      widget: [{ t: 'calls', items: [['open("notes.txt")', 'fd 3'], ['read(3, buf, 4096)', '4096 bytes'], ['write(1, "hi\\n", 3)', '3'], ['fork()', 'pid 4182']] }]
    },
    {
      label: 'Multitasking', icon: 'bolt',
      title: 'Sharing one CPU in turns',
      body: [
        'A program that is running is called a **process**. One CPU core can only work on a single process at any moment, so the rest line up in the scheduler’s ready queue.',
        'Each process gets a brief **time slice**. A hardware timer ends the slice, the OS saves the process, moves it to the end of the line and loads the next. Swapping this quickly creates the illusion of everything happening together: **multitasking**.'
      ],
      focus: ['proc', 'sched', 'cpu', 'os'], cam: 'core', anim: 'multitask',
      widget: [
        { t: 'timeline', items: ['P1', 'P2', 'P3', 'P1', 'P2', 'P3', 'P1'], head: ['CPU core', 'time →'], cap: ['each block ≈ one time slice', '1 core'] },
        { t: 'stat', v: '1000s', c: 'context switches every second on an ordinary laptop' }
      ]
    },
    {
      label: 'Sharing memory', icon: 'memory',
      title: 'Sharing memory',
      body: [
        'Every process believes it has memory all to itself. In reality, the OS hands out pieces of the same **RAM** and keeps a map of who owns what.',
        'If a process reaches for memory that is not its own, the hardware raises an alarm and the OS steps in. One buggy app cannot scribble over another.'
      ],
      focus: ['mem', 'os', 'proc'], cam: 'core', anim: 'memory',
      widget: [{ t: 'mem', parts: [['OS', 18, '#3E978C'], ['P1', 26, '#8CC9C0'], ['P2', 20, '#F2C46D'], ['P3', 14, '#EDE3D9'], ['free', 22, 'transparent']], cap: ['0 GB', 'RAM', '16 GB'] }]
    },
    {
      label: 'Files & devices', icon: 'drive',
      title: 'Files and devices',
      body: [
        'Disks, screens, keyboards and network cards all speak different languages. The OS hides that behind **device drivers** and simple ideas like **files**.',
        'Saving a photo, printing a page or reading a key press all look alike to an app: open, read, write, close.'
      ],
      focus: ['io', 'os'], cam: 'core', anim: 'io',
      widget: [{ t: 'chips', items: [['Disk', 'SSD or hard drive', '#B9AEA6'], ['Display', 'pixels on screen', '#9DB3C9'], ['Keyboard', 'key presses in', '#F2C46D'], ['Network', 'packets in & out', '#8DBF8A']] }]
    },
    {
      label: 'Course map', icon: 'map',
      title: 'The map of the course',
      body: [
        'That is the whole job: run **processes**, share the **CPU**, divide **memory**, drive **devices**, store **files** and keep everything **protected**.',
        'Each module zooms into one part of this picture. Carry on with Foundations, or jump to whatever you are curious about.'
      ],
      focus: [], cam: 'all', anim: 'flow',
      widget: [{ t: 'map' }]
    }
  ]
};
