/* Generated from the v1 content, now maintained here. */
import type { GlossaryTerm } from "@/platform/types";

export const glossary: GlossaryTerm[] = [
 {
  "term": "Address space",
  "module": "memory",
  "def": "The range of memory addresses a process can use. Each process gets its own, mapped to physical RAM by the MMU.",
  "lesson": "address-spaces"
 },
 {
  "term": "Aging",
  "module": "scheduling",
  "def": "Gradually raising the priority of processes that have waited a long time, to prevent starvation.",
  "lesson": "priority-and-mlfq"
 },
 {
  "term": "ASLR",
  "module": "security",
  "def": "Address Space Layout Randomization: loading stack, heap and libraries at random addresses to hinder exploits.",
  "lesson": "memory-attacks"
 },
 {
  "term": "Banker’s algorithm",
  "module": "concurrency",
  "def": "Deadlock avoidance algorithm that grants a request only if the system stays in a safe state.",
  "lesson": "deadlock"
 },
 {
  "term": "Belady’s anomaly",
  "module": "memory",
  "def": "With FIFO replacement, adding frames can increase page faults.",
  "lesson": "page-replacement"
 },
 {
  "term": "Bootloader",
  "module": "foundations",
  "def": "Small program loaded by firmware that loads the kernel into memory and starts it.",
  "lesson": "power-on-to-login"
 },
 {
  "term": "Buffer",
  "module": "io",
  "def": "Memory holding data in transit between two parties working at different speeds.",
  "lesson": "buffering-and-caching"
 },
 {
  "term": "cgroups",
  "module": "virtualization",
  "def": "Linux control groups: limit and account CPU, memory and I/O for groups of processes.",
  "lesson": "containers"
 },
 {
  "term": "Compare-and-swap",
  "module": "concurrency",
  "def": "Atomic instruction that updates memory only if it still holds an expected value.",
  "lesson": "race-conditions"
 },
 {
  "term": "Container",
  "module": "virtualization",
  "def": "Isolated group of processes sharing the host kernel, built from namespaces and cgroups.",
  "lesson": "containers"
 },
 {
  "term": "Context switch",
  "module": "processes",
  "def": "Saving the state of the running process and restoring another, so the CPU can switch between them.",
  "lesson": "pcb-and-context-switch"
 },
 {
  "term": "Critical section",
  "module": "concurrency",
  "def": "Code that accesses shared data and must not be run by more than one thread at a time.",
  "lesson": "race-conditions"
 },
 {
  "term": "Deadlock",
  "module": "concurrency",
  "def": "A set of processes each waiting for a resource held by another, so none can proceed.",
  "lesson": "deadlock"
 },
 {
  "term": "Demand paging",
  "module": "memory",
  "def": "Loading pages into memory only when they are first accessed.",
  "lesson": "virtual-memory"
 },
 {
  "term": "Device driver",
  "module": "io",
  "def": "Kernel code that knows how to operate a particular device and exposes a standard interface.",
  "lesson": "device-drivers"
 },
 {
  "term": "DMA",
  "module": "io",
  "def": "Direct Memory Access: a device copies data to or from RAM without the CPU moving each byte.",
  "lesson": "how-devices-talk"
 },
 {
  "term": "exec()",
  "module": "processes",
  "def": "System call that replaces the current program with a new one in the same process.",
  "lesson": "creating-processes"
 },
 {
  "term": "FCFS",
  "module": "scheduling",
  "def": "First-Come, First-Served: run processes in arrival order until each finishes.",
  "lesson": "fcfs-and-sjf"
 },
 {
  "term": "File descriptor",
  "module": "files",
  "def": "Small integer a process uses to refer to an open file, socket or pipe.",
  "lesson": "files-and-directories"
 },
 {
  "term": "fork()",
  "module": "processes",
  "def": "Unix system call that creates a child process as a copy of the caller.",
  "lesson": "creating-processes"
 },
 {
  "term": "Fragmentation",
  "module": "memory",
  "def": "Wasted memory: external (holes between blocks) or internal (unused space inside a block).",
  "lesson": "paging"
 },
 {
  "term": "Hypervisor",
  "module": "virtualization",
  "def": "Software that creates and runs virtual machines. Type 1 runs on bare metal; Type 2 on a host OS.",
  "lesson": "hypervisors"
 },
 {
  "term": "Inode",
  "module": "files",
  "def": "On-disk structure holding a file’s metadata and block locations (but not its name).",
  "lesson": "inodes"
 },
 {
  "term": "Interrupt",
  "module": "foundations",
  "def": "Signal from hardware that makes the CPU pause and run a kernel handler.",
  "lesson": "interrupts"
 },
 {
  "term": "Journaling",
  "module": "files",
  "def": "Writing intended changes to a log first so the file system can recover after a crash.",
  "lesson": "journaling"
 },
 {
  "term": "Kernel",
  "module": "foundations",
  "def": "The core of the operating system, running in privileged mode and managing all resources.",
  "lesson": "what-is-an-os"
 },
 {
  "term": "Kernel mode",
  "module": "foundations",
  "def": "Privileged CPU mode in which all instructions and memory are accessible.",
  "lesson": "user-and-kernel-mode"
 },
 {
  "term": "LRU",
  "module": "memory",
  "def": "Least Recently Used: evict the page that has not been used for the longest time.",
  "lesson": "page-replacement"
 },
 {
  "term": "Microkernel",
  "module": "foundations",
  "def": "Kernel design with minimal code in kernel mode; services run as user-space servers.",
  "lesson": "kernel-designs"
 },
 {
  "term": "MLFQ",
  "module": "scheduling",
  "def": "Multilevel Feedback Queue: processes move between priority queues based on behaviour.",
  "lesson": "priority-and-mlfq"
 },
 {
  "term": "MMU",
  "module": "memory",
  "def": "Memory Management Unit: hardware that translates virtual addresses to physical ones.",
  "lesson": "address-spaces"
 },
 {
  "term": "Multitasking",
  "module": "foundations",
  "def": "Rapidly switching the CPU between processes so they appear to run at once.",
  "lesson": "what-is-an-os"
 },
 {
  "term": "Mutex",
  "module": "concurrency",
  "def": "Lock that allows only one thread at a time into a critical section.",
  "lesson": "locks-and-mutexes"
 },
 {
  "term": "Namespace",
  "module": "virtualization",
  "def": "Linux feature giving processes their own view of PIDs, mounts, network and more.",
  "lesson": "containers"
 },
 {
  "term": "Page",
  "module": "memory",
  "def": "Fixed-size block of virtual memory, commonly 4 KB.",
  "lesson": "paging"
 },
 {
  "term": "Page fault",
  "module": "memory",
  "def": "Trap raised when a process touches a page not currently in physical memory.",
  "lesson": "virtual-memory"
 },
 {
  "term": "Page table",
  "module": "memory",
  "def": "Per-process structure mapping virtual page numbers to physical frames.",
  "lesson": "page-tables-and-tlb"
 },
 {
  "term": "PCB",
  "module": "processes",
  "def": "Process Control Block: the kernel’s record of a process’s state, registers and resources.",
  "lesson": "pcb-and-context-switch"
 },
 {
  "term": "PID",
  "module": "processes",
  "def": "Process ID, a number that uniquely identifies a running process.",
  "lesson": "what-is-a-process"
 },
 {
  "term": "Preemption",
  "module": "scheduling",
  "def": "Taking the CPU away from a running process, usually on a timer interrupt.",
  "lesson": "round-robin"
 },
 {
  "term": "Process",
  "module": "processes",
  "def": "A program in execution, with its own address space, registers and resources.",
  "lesson": "what-is-a-process"
 },
 {
  "term": "Race condition",
  "module": "concurrency",
  "def": "Bug where the result depends on the unpredictable timing of threads.",
  "lesson": "race-conditions"
 },
 {
  "term": "Round Robin",
  "module": "scheduling",
  "def": "Scheduling where each process runs for a fixed quantum in circular order.",
  "lesson": "round-robin"
 },
 {
  "term": "Sandbox",
  "module": "security",
  "def": "Restricted environment that limits what a possibly compromised program can do.",
  "lesson": "sandboxing"
 },
 {
  "term": "Semaphore",
  "module": "concurrency",
  "def": "Integer with atomic wait and signal operations, used for mutual exclusion and signalling.",
  "lesson": "semaphores"
 },
 {
  "term": "SJF",
  "module": "scheduling",
  "def": "Shortest Job First: run the process with the shortest next CPU burst.",
  "lesson": "fcfs-and-sjf"
 },
 {
  "term": "Starvation",
  "module": "scheduling",
  "def": "A process waits indefinitely because others are always chosen first.",
  "lesson": "priority-and-mlfq"
 },
 {
  "term": "System call",
  "module": "foundations",
  "def": "A request from a program to the kernel, the only safe way into kernel mode.",
  "lesson": "system-calls"
 },
 {
  "term": "Thrashing",
  "module": "memory",
  "def": "The system spends most of its time paging instead of doing useful work.",
  "lesson": "virtual-memory"
 },
 {
  "term": "Thread",
  "module": "processes",
  "def": "A path of execution within a process; threads share memory but have their own stacks.",
  "lesson": "threads"
 },
 {
  "term": "Time quantum",
  "module": "scheduling",
  "def": "The maximum time a process runs before being preempted in Round Robin.",
  "lesson": "round-robin"
 },
 {
  "term": "TLB",
  "module": "memory",
  "def": "Translation Lookaside Buffer: a small cache of recent address translations.",
  "lesson": "page-tables-and-tlb"
 },
 {
  "term": "Trap",
  "module": "foundations",
  "def": "Synchronous interrupt caused by the running instruction, e.g. a system call or fault.",
  "lesson": "interrupts"
 },
 {
  "term": "User mode",
  "module": "foundations",
  "def": "Restricted CPU mode in which applications run.",
  "lesson": "user-and-kernel-mode"
 },
 {
  "term": "VFS",
  "module": "files",
  "def": "Virtual File System: kernel layer giving one interface over many file system types.",
  "lesson": "virtual-file-system"
 },
 {
  "term": "Virtual machine",
  "module": "virtualization",
  "def": "A software-simulated computer running its own operating system.",
  "lesson": "what-is-virtualization"
 },
 {
  "term": "Virtual memory",
  "module": "memory",
  "def": "Giving each process a large private address space, backed by RAM and disk.",
  "lesson": "virtual-memory"
 },
 {
  "term": "Zombie process",
  "module": "processes",
  "def": "A finished process whose exit status has not yet been collected by its parent.",
  "lesson": "creating-processes"
 }
];
