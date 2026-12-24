// System monitor (View → System Monitor, or the System tab on the office's right edge): this Mac's
// CPU, memory and network, in the style of Activity Monitor's CPU block. The page draws it and
// remembers whether it is open (as it does for the chat); it tells the app, which samples only while
// it is. A sample is a few kernel calls, no process is started, and it rides on the app's 2-second
// timer. The numbers go to the page and nowhere else: never to the shared room, never to a file.

import Cocoa

final class Monitor {
    static let keep = 60                                   // samples kept while the window is out of sight: the graph's width
    private(set) var on = false
    private var pending: [[String: Any]] = []              // taken, not yet given to the page
    private let host = mach_host_self()                    // once: every call takes another port reference
    private var lastAt: TimeInterval = 0                   // uptime, which stands still while the Mac sleeps
    private var lastCPU: host_cpu_load_info?
    private var lastNet: [String: (down: UInt64, up: UInt64)] = [:]

    /// Start from here: the first sample covers the time since this call.
    func start() {
        on = true; pending = []
        lastAt = ProcessInfo.processInfo.systemUptime; lastCPU = cpuTicks(); lastNet = netBytes()
    }
    func stop() { on = false; pending = []; lastCPU = nil; lastNet = [:] }

    /// CPU and network over the time since the last sample, memory as it is now.
    func sample() {
        guard on else { return }
        let now = ProcessInfo.processInfo.systemUptime, dt = now - lastAt
        guard dt >= 0.5, let c = cpuTicks() else { return }   // too short to say anything: the next one covers it
        var s: [String: Any] = ["at": Date().timeIntervalSince1970]
        if let p = lastCPU {
            // the tick counters are 32-bit and wrap; user includes "nice" time, as in Activity Monitor
            let sys = Double(c.cpu_ticks.1 &- p.cpu_ticks.1), idle = Double(c.cpu_ticks.2 &- p.cpu_ticks.2)
            let user = Double(c.cpu_ticks.0 &- p.cpu_ticks.0) + Double(c.cpu_ticks.3 &- p.cpu_ticks.3)
            let all = sys + idle + user
            if all > 0 { s["sys"] = sys / all * 100; s["user"] = user / all * 100; s["idle"] = idle / all * 100 }
        }
        var load = [0.0, 0.0, 0.0]
        if getloadavg(&load, 3) > 0 { s["load"] = load[0] }
        s["cores"] = ProcessInfo.processInfo.activeProcessorCount
        s.merge(memory()) { $1 }
        // per interface, so one that appears or restarts does not count its whole history as traffic
        let net = netBytes()
        var down = 0.0, up = 0.0
        for (name, n) in net {
            guard let p = lastNet[name] else { continue }
            if n.down > p.down { down += Double(n.down - p.down) }
            if n.up > p.up { up += Double(n.up - p.up) }
        }
        s["down"] = down / dt; s["up"] = up / dt
        lastAt = now; lastCPU = c; lastNet = net
        pending.append(s)
        if pending.count > Monitor.keep { pending.removeFirst(pending.count - Monitor.keep) }
    }

    func drain() -> [[String: Any]] { defer { pending = [] }; return pending }

    // ---- the kernel's counters ----

    private func cpuTicks() -> host_cpu_load_info? {
        var info = host_cpu_load_info()
        var n = mach_msg_type_number_t(MemoryLayout<host_cpu_load_info>.stride / MemoryLayout<integer_t>.stride)
        let ok = withUnsafeMutablePointer(to: &info) { p in
            p.withMemoryRebound(to: integer_t.self, capacity: Int(n)) { host_statistics(host, HOST_CPU_LOAD_INFO, $0, &n) }
        }
        return ok == KERN_SUCCESS ? info : nil
    }

    /// Bytes. "Used" is Activity Monitor's Memory Used: app memory + wired + compressed.
    private func memory() -> [String: Any] {
        var o: [String: Any] = ["total": Double(ProcessInfo.processInfo.physicalMemory)]
        var vm = vm_statistics64()
        var n = mach_msg_type_number_t(MemoryLayout<vm_statistics64>.stride / MemoryLayout<integer_t>.stride)
        let ok = withUnsafeMutablePointer(to: &vm) { p in
            p.withMemoryRebound(to: integer_t.self, capacity: Int(n)) { host_statistics64(host, HOST_VM_INFO64, $0, &n) }
        }
        if ok == KERN_SUCCESS {
            let app = max(0, Double(vm.internal_page_count) - Double(vm.purgeable_count))
            o["used"] = (app + Double(vm.wire_count) + Double(vm.compressor_page_count)) * Double(vm_kernel_page_size)
        }
        var swap = xsw_usage(), size = MemoryLayout<xsw_usage>.size
        if sysctlbyname("vm.swapusage", &swap, &size, nil, 0) == 0 { o["swap"] = Double(swap.xsu_used) }
        // 1 normal, 2 warning, 4 critical: the green, yellow and red of Activity Monitor's pressure graph
        var level: Int32 = 0; size = MemoryLayout<Int32>.size
        if sysctlbyname("kern.memorystatus_vm_pressure_level", &level, &size, nil, 0) == 0 { o["pressure"] = Int(level) }
        return o
    }

    /// Each network port's byte counters (64-bit: getifaddrs' wrap at 4 GB). Only en…, the Wi-Fi and
    /// Ethernet ports: a VPN's traffic also passes through one of them and would count twice.
    private func netBytes() -> [String: (down: UInt64, up: UInt64)] {
        var mib: [Int32] = [CTL_NET, PF_ROUTE, 0, 0, NET_RT_IFLIST2, 0], len = 0
        guard sysctl(&mib, 6, nil, &len, nil, 0) == 0, len > 0 else { return [:] }
        len += 1024                                        // an interface may appear between the two calls
        var buf = [UInt8](repeating: 0, count: len), out: [String: (down: UInt64, up: UInt64)] = [:]
        guard sysctl(&mib, 6, &buf, &len, nil, 0) == 0 else { return [:] }
        buf.withUnsafeBytes { raw in
            var at = 0
            while at + MemoryLayout<if_msghdr>.size <= len {
                let h = raw.loadUnaligned(fromByteOffset: at, as: if_msghdr.self)
                guard h.ifm_msglen > 0 else { break }
                if Int32(h.ifm_type) == RTM_IFINFO2, at + MemoryLayout<if_msghdr2>.size <= len {
                    let m = raw.loadUnaligned(fromByteOffset: at, as: if_msghdr2.self)
                    var name = [CChar](repeating: 0, count: Int(IF_NAMESIZE))
                    if if_indextoname(UInt32(m.ifm_index), &name) != nil {
                        let s = String(cString: name)
                        if s.hasPrefix("en") { out[s] = (m.ifm_data.ifi_ibytes, m.ifm_data.ifi_obytes) }
                    }
                }
                at += Int(h.ifm_msglen)
            }
        }
        return out
    }
}

extension AppDelegate {
    /// View → System Monitor: the page opens or closes the panel, and answers with `setMonitor`.
    @objc func toggleMonitor(_ sender: Any?) {
        web.evaluateJavaScript("window.toggleMonitor && toggleMonitor()", completionHandler: nil)
    }

    /// The page says whether the panel is open, when it loads and at each change.
    func setMonitor(_ on: Bool) {
        monitorItem.state = on ? .on : .off
        guard on != monitor.on else { return }
        if !on { monitor.stop(); return }
        monitor.start()
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in self?.monitor.sample(); self?.pushMonitor() }   // the first numbers soon
    }

    /// The samples the page has not seen yet; they wait while the window is out of sight.
    func pushMonitor() {
        guard monitor.on, window.isVisible, !window.isMiniaturized, window.occlusionState.contains(.visible) else { return }
        let s = monitor.drain()
        guard !s.isEmpty, let d = try? JSONSerialization.data(withJSONObject: s), let json = String(data: d, encoding: .utf8) else { return }
        web.evaluateJavaScript("window.updateMonitor && updateMonitor(\(json))", completionHandler: nil)
    }
}
