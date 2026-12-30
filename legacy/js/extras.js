/* =========================================================
   Exercises (quizzes), glossary and cheat sheets.
   q: question, o: options, a: answer index, w: why
   ========================================================= */
window.QUIZ = {
  foundations: [
    { q: 'Which part of the system decides which program gets the CPU next?', o: ['The BIOS', 'The kernel’s scheduler', 'The hard disk controller', 'The compiler'], a: 1, w: 'The **scheduler** is part of the kernel. Firmware only runs at boot.' },
    { q: 'An app wants to read a file. What does it do?', o: ['Talks to the disk controller directly', 'Makes a system call', 'Disables interrupts', 'Switches the CPU to kernel mode itself'], a: 1, w: 'Apps run in user mode and must ask the kernel through a **system call**.' },
    { q: 'Why does the OS program a hardware timer?', o: ['To keep the clock on screen correct', 'So the kernel regains control even if a program never yields', 'To speed up the CPU', 'To save power'], a: 1, w: 'The **timer interrupt** is what makes preemptive multitasking possible.' },
    { q: 'Which is the first user-space process started by the Linux kernel?', o: ['bash', 'init / systemd (PID 1)', 'the login screen', 'GRUB'], a: 1, w: 'After initialising, the kernel starts **PID 1**, which starts everything else.' },
    { q: 'What is the main drawback of a monolithic kernel?', o: ['It is slow', 'A bug in any part (like a driver) can crash the whole system', 'It cannot run on x86', 'It does not support files'], a: 1, w: 'Everything runs in kernel mode, so there is **no isolation** between kernel parts.' }
  ],
  processes: [
    { q: 'What is the difference between a program and a process?', o: ['There is none', 'A process is a program in execution, with its own state', 'A program is always larger', 'A process is stored on disk'], a: 1, w: 'A program is a passive file; a **process** is it running, with memory, registers and open files.' },
    { q: 'A running process requests disk I/O. Which state does it move to?', o: ['Ready', 'Waiting (blocked)', 'Terminated', 'New'], a: 1, w: 'It cannot continue until the I/O finishes, so it is **waiting**.' },
    { q: 'What does fork() return in the child process?', o: ['The parent’s PID', '-1', '0', 'The child’s PID'], a: 2, w: 'fork returns **0** in the child and the child’s PID in the parent.' },
    { q: 'Which is NOT shared between threads of the same process?', o: ['Heap', 'Global variables', 'Open files', 'Stack'], a: 3, w: 'Each thread has its **own stack** and registers.' },
    { q: 'What is saved during a context switch?', o: ['The whole RAM', 'Only the program file', 'CPU registers and program counter, into the PCB', 'Nothing'], a: 2, w: 'The kernel saves the **CPU context** into the process control block.' }
  ],
  scheduling: [
    { q: 'Jobs arrive at 0 with bursts 24, 3, 3. Average waiting time under FCFS?', o: ['3', '10', '17', '27'], a: 2, w: 'Waits are 0, 24, 27 → (0 + 24 + 27) / 3 = **17**.' },
    { q: 'Same jobs under SJF (non-preemptive). Average waiting time?', o: ['3', '5', '9', '17'], a: 0, w: 'Order 3, 3, 24 → waits 0, 3, 6 → **3**.' },
    { q: 'What happens to Round Robin if the quantum is extremely large?', o: ['It becomes SJF', 'It becomes FCFS', 'It starves short jobs only', 'It stops working'], a: 1, w: 'No job is ever preempted, so it behaves like **FCFS**.' },
    { q: 'What problem does aging solve in priority scheduling?', o: ['Deadlock', 'Starvation of low-priority processes', 'Thrashing', 'Convoy effect'], a: 1, w: 'Aging gradually raises the priority of waiting processes so they eventually run.' },
    { q: 'Why do schedulers prefer to keep a process on the same core?', o: ['Licensing', 'Its data is still in that core’s cache', 'Cores have different instruction sets', 'To save interrupts'], a: 1, w: 'That is **processor affinity**: warm caches make the process run faster.' }
  ],
  concurrency: [
    { q: 'Two threads each run count++ 1,000 times without a lock. Possible final value?', o: ['Always 2000', 'Anything from 2 to 2000', 'Always 1000', '0'], a: 1, w: 'Lost updates can happen in many interleavings; the result is **not deterministic**.' },
    { q: 'Which is NOT one of the four conditions for deadlock?', o: ['Mutual exclusion', 'Hold and wait', 'Preemption', 'Circular wait'], a: 2, w: 'The condition is **no** preemption. Allowing preemption breaks deadlock.' },
    { q: 'A semaphore initialised to 1 can be used as…', o: ['A timer', 'A mutex', 'A page table', 'A pipe'], a: 1, w: 'A binary semaphore allows one holder at a time, like a **mutex**.' },
    { q: 'In producer–consumer, what must a producer do when the buffer is full?', o: ['Overwrite the oldest item', 'Wait until a slot is free', 'Exit', 'Double the buffer'], a: 1, w: 'It waits on the `empty` semaphore until a consumer frees a slot.' },
    { q: 'What does a compare-and-swap instruction guarantee?', o: ['That memory is encrypted', 'That read-compare-write happens atomically', 'That the cache is flushed', 'That interrupts are disabled'], a: 1, w: 'CAS performs the whole check-and-update as **one atomic step**.' }
  ],
  memory: [
    { q: 'Page size is 4 KB. Logical address 0x3A7C has which page number?', o: ['0x3', '0xA', '0x3A', '0x7C'], a: 0, w: '4 KB = 0x1000, so the page number is the address ÷ 0x1000 = **0x3**, offset 0xA7C.' },
    { q: 'What does the TLB cache?', o: ['File data', 'Recent virtual-to-physical translations', 'Instructions', 'Network packets'], a: 1, w: 'The **TLB** caches page-table entries to avoid walking the tables.' },
    { q: 'What is thrashing?', o: ['CPU overheating', 'Spending most time swapping pages instead of working', 'A disk failure', 'A type of deadlock'], a: 1, w: 'When the working set does not fit, the system **thrashes** between RAM and disk.' },
    { q: 'Which replacement algorithm can suffer from Belady’s anomaly?', o: ['LRU', 'Optimal', 'FIFO', 'All of them'], a: 2, w: '**FIFO** can get more faults with more frames. Stack algorithms like LRU and OPT cannot.' },
    { q: 'Paging eliminates which problem?', o: ['Internal fragmentation', 'External fragmentation', 'Page faults', 'Context switches'], a: 1, w: 'Any page fits any frame, so there are no unusable holes: no **external** fragmentation.' }
  ],
  io: [
    { q: 'What does DMA let a device do?', o: ['Run user code', 'Copy data to memory without the CPU moving each byte', 'Bypass permissions', 'Change the page table'], a: 1, w: '**Direct memory access** moves whole blocks and interrupts once at the end.' },
    { q: 'A keyboard is usually which kind of device?', o: ['Block', 'Character', 'Network', 'Virtual'], a: 1, w: 'It delivers a stream of bytes: a **character** device.' },
    { q: 'Head at 53; requests 98, 183, 37, 122, 14, 124, 65, 67. Which algorithm serves 65 first?', o: ['FCFS', 'SSTF', 'C-SCAN toward 0', 'None'], a: 1, w: '**SSTF** picks the closest: 65 (distance 12).' },
    { q: 'What is the page cache?', o: ['A cache of page tables', 'Spare RAM holding recently used file data', 'The CPU L1 cache', 'A swap partition'], a: 1, w: 'The OS keeps file data in RAM so repeated reads skip the disk.' },
    { q: 'What does fsync() do?', o: ['Deletes a file', 'Forces buffered writes to reach the disk', 'Syncs the clock', 'Defragments the disk'], a: 1, w: 'Without it, writes may sit in the page cache for a while.' }
  ],
  files: [
    { q: 'What does a Unix inode NOT contain?', o: ['File size', 'Permissions', 'The file name', 'Block pointers'], a: 2, w: 'Names live in **directories**, which map names to inode numbers.' },
    { q: 'You delete the original file. Which link still works?', o: ['Symbolic link', 'Hard link', 'Both', 'Neither'], a: 1, w: 'A **hard link** points at the inode, which survives while any link remains.' },
    { q: 'Which allocation method makes random access slow?', o: ['Contiguous', 'Linked', 'Indexed', 'Extents'], a: 1, w: 'You must follow the chain block by block in **linked** allocation.' },
    { q: 'Why do file systems keep a journal?', o: ['To compress data', 'To recover quickly and consistently after a crash', 'To encrypt files', 'To speed up reads'], a: 1, w: 'Replaying a short **journal** avoids a full disk check.' },
    { q: 'What does the VFS layer provide?', o: ['A single API over many file systems', 'Virtual RAM', 'A firewall', 'GPU drivers'], a: 0, w: 'The **virtual file system** lets ext4, FAT, NFS and others look the same to apps.' }
  ],
  security: [
    { q: 'What do the permissions 640 mean?', o: ['Everyone can read', 'Owner rw, group r, others none', 'Owner rwx, group rw', 'Only root can read'], a: 1, w: '6 = rw, 4 = r, 0 = none for owner, group, others.' },
    { q: 'What does ASLR do?', o: ['Encrypts memory', 'Randomises where code and data are loaded', 'Blocks system calls', 'Speeds up paging'], a: 1, w: 'Attackers can no longer predict addresses.' },
    { q: 'Which describes the principle of least privilege?', o: ['Give admin to trusted apps', 'Give each program only the access it needs', 'Disable all permissions', 'Use longer passwords'], a: 1, w: 'Limit damage by limiting **rights**.' },
    { q: 'In mandatory access control, who sets the rules?', o: ['Each file owner', 'A system-wide policy', 'The app itself', 'The user at runtime'], a: 1, w: 'With **MAC**, even root is bound by the policy.' },
    { q: 'What does seccomp restrict?', o: ['Network speed', 'Which system calls a process may make', 'Disk quota', 'CPU frequency'], a: 1, w: 'It filters **system calls**, a key sandboxing tool.' }
  ],
  virtualization: [
    { q: 'A Type 1 hypervisor runs…', o: ['As an app on Windows', 'Directly on the hardware', 'Inside a container', 'In the browser'], a: 1, w: '**Bare-metal** hypervisors like ESXi and Xen own the hardware.' },
    { q: 'What do containers share with the host?', o: ['Nothing', 'The kernel', 'The BIOS only', 'Their own guest kernel'], a: 1, w: 'Containers are isolated process groups on the **same kernel**.' },
    { q: 'Which Linux features build containers?', o: ['Inodes and journals', 'Namespaces and cgroups', 'Semaphores', 'Page cache'], a: 1, w: '**Namespaces** isolate what you see, **cgroups** limit what you use.' },
    { q: 'What is “trap and emulate”?', o: ['A debugging trick', 'Running guest privileged instructions so they trap to the hypervisor, which emulates them', 'A page replacement policy', 'A disk scheduler'], a: 1, w: 'That is how classic virtualization keeps control of the hardware.' },
    { q: 'Nested paging (EPT/NPT) speeds up what?', o: ['Disk I/O', 'Two-level address translation for VMs', 'Network packets', 'Boot time'], a: 1, w: 'The MMU walks both the guest and host page tables in hardware.' }
  ],
  together: [
    { q: 'You double-click an app. Which happens first?', o: ['The CPU runs the app’s first instruction', 'The kernel creates a new process', 'The page cache is cleared', 'The disk scheduler runs'], a: 1, w: 'A **process** (PCB, address space) must exist before anything can run.' },
    { q: 'A process calls read() and the data is not cached. What does the CPU do meanwhile?', o: ['Waits idle', 'Runs another ready process', 'Reboots', 'Polls the disk'], a: 1, w: 'The process is **waiting**, so the scheduler runs someone else.' },
    { q: 'How does a keypress reach the kernel?', o: ['Polling every second', 'A hardware interrupt', 'A system call', 'A page fault'], a: 1, w: 'The keyboard controller raises an **interrupt**.' },
    { q: 'Why do browsers use multiple processes?', o: ['To use more RAM', 'Isolation: one crashed or hacked tab does not take down the rest', 'Licensing', 'To avoid threads'], a: 1, w: 'They reuse the OS’s **process isolation**.' },
    { q: 'Which tool shows the system calls a program makes on Linux?', o: ['top', 'strace', 'df', 'chmod'], a: 1, w: '`strace` traces **system calls** and signals.' }
  ]
};

window.GLOSSARY = [
  ['Address space', 'memory', 'The range of memory addresses a process can use. Each process gets its own, mapped to physical RAM by the MMU.', 'address-spaces'],
  ['Aging', 'scheduling', 'Gradually raising the priority of processes that have waited a long time, to prevent starvation.', 'priority-and-mlfq'],
  ['ASLR', 'security', 'Address Space Layout Randomization: loading stack, heap and libraries at random addresses to hinder exploits.', 'memory-attacks'],
  ['Banker’s algorithm', 'concurrency', 'Deadlock avoidance algorithm that grants a request only if the system stays in a safe state.', 'deadlock'],
  ['Belady’s anomaly', 'memory', 'With FIFO replacement, adding frames can increase page faults.', 'page-replacement'],
  ['Bootloader', 'foundations', 'Small program loaded by firmware that loads the kernel into memory and starts it.', 'power-on-to-login'],
  ['Buffer', 'io', 'Memory holding data in transit between two parties working at different speeds.', 'buffering-and-caching'],
  ['cgroups', 'virtualization', 'Linux control groups: limit and account CPU, memory and I/O for groups of processes.', 'containers'],
  ['Compare-and-swap', 'concurrency', 'Atomic instruction that updates memory only if it still holds an expected value.', 'race-conditions'],
  ['Container', 'virtualization', 'Isolated group of processes sharing the host kernel, built from namespaces and cgroups.', 'containers'],
  ['Context switch', 'processes', 'Saving the state of the running process and restoring another, so the CPU can switch between them.', 'pcb-and-context-switch'],
  ['Critical section', 'concurrency', 'Code that accesses shared data and must not be run by more than one thread at a time.', 'race-conditions'],
  ['Deadlock', 'concurrency', 'A set of processes each waiting for a resource held by another, so none can proceed.', 'deadlock'],
  ['Demand paging', 'memory', 'Loading pages into memory only when they are first accessed.', 'virtual-memory'],
  ['Device driver', 'io', 'Kernel code that knows how to operate a particular device and exposes a standard interface.', 'device-drivers'],
  ['DMA', 'io', 'Direct Memory Access: a device copies data to or from RAM without the CPU moving each byte.', 'how-devices-talk'],
  ['exec()', 'processes', 'System call that replaces the current program with a new one in the same process.', 'creating-processes'],
  ['FCFS', 'scheduling', 'First-Come, First-Served: run processes in arrival order until each finishes.', 'fcfs-and-sjf'],
  ['File descriptor', 'files', 'Small integer a process uses to refer to an open file, socket or pipe.', 'files-and-directories'],
  ['fork()', 'processes', 'Unix system call that creates a child process as a copy of the caller.', 'creating-processes'],
  ['Fragmentation', 'memory', 'Wasted memory: external (holes between blocks) or internal (unused space inside a block).', 'paging'],
  ['Hypervisor', 'virtualization', 'Software that creates and runs virtual machines. Type 1 runs on bare metal; Type 2 on a host OS.', 'hypervisors'],
  ['Inode', 'files', 'On-disk structure holding a file’s metadata and block locations (but not its name).', 'inodes'],
  ['Interrupt', 'foundations', 'Signal from hardware that makes the CPU pause and run a kernel handler.', 'interrupts'],
  ['Journaling', 'files', 'Writing intended changes to a log first so the file system can recover after a crash.', 'journaling'],
  ['Kernel', 'foundations', 'The core of the operating system, running in privileged mode and managing all resources.', 'what-is-an-os'],
  ['Kernel mode', 'foundations', 'Privileged CPU mode in which all instructions and memory are accessible.', 'user-and-kernel-mode'],
  ['LRU', 'memory', 'Least Recently Used: evict the page that has not been used for the longest time.', 'page-replacement'],
  ['Microkernel', 'foundations', 'Kernel design with minimal code in kernel mode; services run as user-space servers.', 'kernel-designs'],
  ['MLFQ', 'scheduling', 'Multilevel Feedback Queue: processes move between priority queues based on behaviour.', 'priority-and-mlfq'],
  ['MMU', 'memory', 'Memory Management Unit: hardware that translates virtual addresses to physical ones.', 'address-spaces'],
  ['Multitasking', 'foundations', 'Rapidly switching the CPU between processes so they appear to run at once.', 'what-is-an-os'],
  ['Mutex', 'concurrency', 'Lock that allows only one thread at a time into a critical section.', 'locks-and-mutexes'],
  ['Namespace', 'virtualization', 'Linux feature giving processes their own view of PIDs, mounts, network and more.', 'containers'],
  ['Page', 'memory', 'Fixed-size block of virtual memory, commonly 4 KB.', 'paging'],
  ['Page fault', 'memory', 'Trap raised when a process touches a page not currently in physical memory.', 'virtual-memory'],
  ['Page table', 'memory', 'Per-process structure mapping virtual page numbers to physical frames.', 'page-tables-and-tlb'],
  ['PCB', 'processes', 'Process Control Block: the kernel’s record of a process’s state, registers and resources.', 'pcb-and-context-switch'],
  ['PID', 'processes', 'Process ID, a number that uniquely identifies a running process.', 'what-is-a-process'],
  ['Preemption', 'scheduling', 'Taking the CPU away from a running process, usually on a timer interrupt.', 'round-robin'],
  ['Process', 'processes', 'A program in execution, with its own address space, registers and resources.', 'what-is-a-process'],
  ['Race condition', 'concurrency', 'Bug where the result depends on the unpredictable timing of threads.', 'race-conditions'],
  ['Round Robin', 'scheduling', 'Scheduling where each process runs for a fixed quantum in circular order.', 'round-robin'],
  ['Sandbox', 'security', 'Restricted environment that limits what a possibly compromised program can do.', 'sandboxing'],
  ['Semaphore', 'concurrency', 'Integer with atomic wait and signal operations, used for mutual exclusion and signalling.', 'semaphores'],
  ['SJF', 'scheduling', 'Shortest Job First: run the process with the shortest next CPU burst.', 'fcfs-and-sjf'],
  ['Starvation', 'scheduling', 'A process waits indefinitely because others are always chosen first.', 'priority-and-mlfq'],
  ['System call', 'foundations', 'A request from a program to the kernel, the only safe way into kernel mode.', 'system-calls'],
  ['Thrashing', 'memory', 'The system spends most of its time paging instead of doing useful work.', 'virtual-memory'],
  ['Thread', 'processes', 'A path of execution within a process; threads share memory but have their own stacks.', 'threads'],
  ['Time quantum', 'scheduling', 'The maximum time a process runs before being preempted in Round Robin.', 'round-robin'],
  ['TLB', 'memory', 'Translation Lookaside Buffer: a small cache of recent address translations.', 'page-tables-and-tlb'],
  ['Trap', 'foundations', 'Synchronous interrupt caused by the running instruction, e.g. a system call or fault.', 'interrupts'],
  ['User mode', 'foundations', 'Restricted CPU mode in which applications run.', 'user-and-kernel-mode'],
  ['VFS', 'files', 'Virtual File System: kernel layer giving one interface over many file system types.', 'virtual-file-system'],
  ['Virtual machine', 'virtualization', 'A software-simulated computer running its own operating system.', 'what-is-virtualization'],
  ['Virtual memory', 'memory', 'Giving each process a large private address space, backed by RAM and disk.', 'virtual-memory'],
  ['Zombie process', 'processes', 'A finished process whose exit status has not yet been collected by its parent.', 'creating-processes']
];

window.SYSCALLS = [
  ['fork()', 'Create a child process (copy of the caller).', 'Processes'],
  ['execve(path, argv, envp)', 'Replace the current program with a new one.', 'Processes'],
  ['wait(&status)', 'Wait for a child to finish and collect its status.', 'Processes'],
  ['exit(status)', 'Terminate the calling process.', 'Processes'],
  ['open(path, flags)', 'Open a file and return a file descriptor.', 'Files'],
  ['read(fd, buf, n)', 'Read up to n bytes from a file descriptor.', 'Files'],
  ['write(fd, buf, n)', 'Write n bytes to a file descriptor.', 'Files'],
  ['close(fd)', 'Release a file descriptor.', 'Files'],
  ['lseek(fd, off, whence)', 'Move the file offset.', 'Files'],
  ['mmap(addr, len, prot, …)', 'Map a file or anonymous memory into the address space.', 'Memory'],
  ['brk(addr)', 'Grow or shrink the heap.', 'Memory'],
  ['pipe(fds)', 'Create a one-way channel between processes.', 'IPC'],
  ['socket(domain, type, …)', 'Create a network endpoint.', 'Network'],
  ['kill(pid, sig)', 'Send a signal to a process.', 'Signals'],
  ['clone(flags, …)', 'Create a thread or process with fine-grained sharing (Linux).', 'Threads']
];

window.FORMULAS = [
  ['Turnaround time', 'Completion − Arrival'],
  ['Waiting time', 'Turnaround − Burst'],
  ['Response time', 'First run − Arrival'],
  ['CPU utilisation', 'Busy time ÷ Total time'],
  ['Effective access time (TLB)', 'h·(t_tlb + t_mem) + (1−h)·(t_tlb + 2·t_mem)'],
  ['Physical address', 'frame × page_size + offset'],
  ['Burst prediction', 'τₙ₊₁ = α·tₙ + (1−α)·τₙ']
];
