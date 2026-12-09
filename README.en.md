# dsh-linux-top

English | [简体中文](README.md)

A read-only Linux system monitor for the DSH Web GUI, similar to htop or the
Windows Task Manager. It samples the host's `/proc` and `/sys` on the Host and
renders the result in the browser.

## What it shows

- CPU: total and per-core usage, user/system/iowait split, load average, model.
- Memory: used/available, buffers/cached, Swap.
- Network: per-interface receive and transmit rates and totals.
- Storage: per-mount capacity and physical-device read/write throughput.
- Processes: PID, user, CPU%, memory%, state and command line, sortable and
  searchable. The process list is read-only; this plugin never ends processes.
- Themes: follows the DSH appearance by default; the toolbar switches between
  Light, Dark, Midnight, Warm and High contrast. A theme only recolors this
  monitor page, never the rest of DSH; the choice is saved in this browser and
  applies to both the full page and the compact sidebar view.

## Where to find it

- **Full page**: click the monitor icon in the left sidebar.
- **Compact view**: click the monitor button in a session header; the view opens
  in the right sidebar and offers a shortcut back to the full page.

## Permissions and limits

The snapshot route requires a live owner session; anonymous or non-owner
requests are refused. The plugin only reads `/proc`, `/sys` and filesystem
statistics. It runs no shell commands, writes no files, sends nothing to a
remote service, and registers no model-facing tool.

Sampling runs on the Host with a short cache, so several open panels share one
read. Only Linux hosts are supported; inside a container the view describes the
container's namespaces. Process CPU percentages are relative to the whole
machine (about 100% in total), matching the Windows Task Manager, not a single
core.

The first snapshot has no earlier counters to compare with, so it is honest
about what it does not know: the CPU card waits for the second sample, and
network/disk rates and process CPU shares show a dash instead of a made-up
zero. A section whose `/proc` file cannot be read shows a warning in its card
rather than reported zeros. A refused or failed read retries with a growing
delay, and a live panel keeps the last good sample visible while it says so.

## Install

From GitHub:

```sh
dsh plugin add github:zhouinfo/dsh-linux-top
# a specific profile: dsh plugin --profile web add github:zhouinfo/dsh-linux-top
```

That installs from source; there is no build step and no npm publish involved.
Alternatively install this directory as a local bundle from **Plugins** >
**Add plugin**, or with the plugin manager's `install_bundle` action and this
directory as the target. The bundle inserts one Host row, `dsh-linux-top`, and reloads with the
profile.

## Disable or remove

Disable the `dsh-linux-top` row to remove the snapshot route and every UI
entry; remove the bundle to uninstall it.
