import SwiftUI
import Security

enum MongoObjectIdFormat: String, CaseIterable, Identifiable {
    case hex = "24-char Hex"
    case uppercase = "UPPERCASE"
    case shell = "ObjectId(\"...\")"

    var id: String { rawValue }
}

struct MongoObjectIdInfo {
    let hex: String
    let timestampSeconds: UInt32
    let date: Date
    let isoDate: String
    let randomHex: String
    let counterHex: String
    let counter: UInt32
}

final class MongoObjectIdGenerator {
    static let shared = MongoObjectIdGenerator()

    private let lock = NSLock()
    private let processRandom: [UInt8]
    private var counter: UInt32

    private static let isoFormatter: ISO8601DateFormatter = {
        let formatter = ISO8601DateFormatter()
        formatter.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return formatter
    }()

    private init() {
        let seed = Self.secureRandomBytes(count: 8)
        self.processRandom = Array(seed[0..<5])
        self.counter = (UInt32(seed[5]) << 16) | (UInt32(seed[6]) << 8) | UInt32(seed[7])
    }

    private static func secureRandomBytes(count: Int) -> [UInt8] {
        var bytes = [UInt8](repeating: 0, count: count)
        let status = SecRandomCopyBytes(kSecRandomDefault, count, &bytes)
        if status != errSecSuccess {
            var rng = SystemRandomNumberGenerator()
            for i in 0..<count {
                bytes[i] = UInt8.random(in: 0...255, using: &rng)
            }
        }
        return bytes
    }

    func generate(date: Date = Date()) -> String {
        let clamped = max(0, min(floor(date.timeIntervalSince1970), Double(UInt32.max)))
        let timestamp = UInt32(clamped)

        lock.lock()
        let currentCounter = counter
        counter = (counter &+ 1) & 0x00FF_FFFF
        lock.unlock()

        var bytes = [UInt8](repeating: 0, count: 12)
        bytes[0] = UInt8((timestamp >> 24) & 0xFF)
        bytes[1] = UInt8((timestamp >> 16) & 0xFF)
        bytes[2] = UInt8((timestamp >> 8) & 0xFF)
        bytes[3] = UInt8(timestamp & 0xFF)
        bytes[4] = processRandom[0]
        bytes[5] = processRandom[1]
        bytes[6] = processRandom[2]
        bytes[7] = processRandom[3]
        bytes[8] = processRandom[4]
        bytes[9] = UInt8((currentCounter >> 16) & 0xFF)
        bytes[10] = UInt8((currentCounter >> 8) & 0xFF)
        bytes[11] = UInt8(currentCounter & 0xFF)

        return bytes.map { String(format: "%02x", $0) }.joined()
    }

    func generateBatch(count: Int, date: Date = Date()) -> [String] {
        let safeCount = max(1, min(count, 100))
        return (0..<safeCount).map { _ in generate(date: date) }
    }

    static func format(_ hex: String, as format: MongoObjectIdFormat) -> String {
        let lower = normalize(hex).lowercased()
        switch format {
        case .hex:
            return lower
        case .uppercase:
            return lower.uppercased()
        case .shell:
            return "ObjectId(\"\(lower)\")"
        }
    }

    static func normalize(_ input: String) -> String {
        let trimmed = input.trimmingCharacters(in: .whitespacesAndNewlines)
        let lower = trimmed.lowercased()
        if lower.hasPrefix("objectid(") && lower.hasSuffix(")") {
            let startIdx = trimmed.index(trimmed.startIndex, offsetBy: 9)
            let endIdx = trimmed.index(before: trimmed.endIndex)
            let inner = trimmed[startIdx..<endIdx].trimmingCharacters(in: .whitespacesAndNewlines)
            if (inner.hasPrefix("\"") && inner.hasSuffix("\"")) || (inner.hasPrefix("'") && inner.hasSuffix("'")) {
                return String(inner.dropFirst().dropLast())
            }
        }
        return trimmed
    }

    static func parse(_ input: String) -> MongoObjectIdInfo? {
        let normalized = normalize(input)
        guard normalized.count == 24 else { return nil }
        let hex = normalized.lowercased()
        guard hex.allSatisfy({ $0.isHexDigit }) else { return nil }

        let tsHex = String(hex.prefix(8))
        let randHex = String(hex.dropFirst(8).prefix(10))
        let cntHex = String(hex.suffix(6))

        guard let ts = UInt32(tsHex, radix: 16),
              let cnt = UInt32(cntHex, radix: 16) else {
            return nil
        }

        let date = Date(timeIntervalSince1970: TimeInterval(ts))
        return MongoObjectIdInfo(
            hex: hex,
            timestampSeconds: ts,
            date: date,
            isoDate: isoFormatter.string(from: date),
            randomHex: randHex,
            counterHex: cntHex,
            counter: cnt
        )
    }
}

struct ObjectIdGeneratorView: View {
    @EnvironmentObject var appState: AppState

    @State private var format: MongoObjectIdFormat = .hex
    @State private var count: Double = 5
    @State private var useCustomDate: Bool = false
    @State private var customDate: Date = Date()
    @State private var rawIds: [String] = []
    @State private var inspectInput: String = ""

    private var formattedIds: [String] {
        rawIds.map { MongoObjectIdGenerator.format($0, as: format) }
    }

    private var inspectedInfo: MongoObjectIdInfo? {
        let trimmed = inspectInput.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return nil }
        return MongoObjectIdGenerator.parse(trimmed)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 16) {
                ToolHeaderView(tool: .objectIdGen) {
                    format = .hex
                    count = 5
                    useCustomDate = false
                    customDate = Date()
                    inspectInput = ""
                    generate()
                }

                // Controls
                VStack(alignment: .leading, spacing: 12) {
                    HStack(spacing: 16) {
                        Picker("Format", selection: $format) {
                            ForEach(MongoObjectIdFormat.allCases) { f in
                                Text(f.rawValue).tag(f)
                            }
                        }
                        .pickerStyle(.segmented)
                        .frame(maxWidth: 340)

                        HStack {
                            Text("Count: \(Int(count))")
                            Stepper("", value: $count, in: 1...50)
                                .onChange(of: count) { _ in generate() }
                        }

                        Spacer()

                        Button(action: generate) {
                            Label("Generate New", systemImage: "arrow.clockwise")
                        }
                        .buttonStyle(.borderedProminent)
                    }

                    Divider()

                    HStack(spacing: 12) {
                        Toggle("Custom Timestamp", isOn: $useCustomDate)
                            .onChange(of: useCustomDate) { _ in generate() }

                        if useCustomDate {
                            DatePicker("", selection: $customDate, displayedComponents: [.date, .hourAndMinute])
                                .labelsHidden()
                                .onChange(of: customDate) { _ in generate() }

                            Button("Now") {
                                customDate = Date()
                                generate()
                            }
                            .buttonStyle(.bordered)
                        }
                        Spacer()
                    }
                }
                .padding()
                .background(Color.secondary.opacity(0.06))
                .cornerRadius(10)

                // Results
                VStack(alignment: .leading, spacing: 8) {
                    HStack {
                        Text("Generated ObjectIds (\(rawIds.count))")
                            .font(.headline)
                            .foregroundColor(.secondary)
                        Spacer()
                        HStack(spacing: 12) {
                            Label("Timestamp (4B)", systemImage: "circle.fill")
                                .font(.caption)
                                .foregroundColor(.blue)
                            Label("Random (5B)", systemImage: "circle.fill")
                                .font(.caption)
                                .foregroundColor(.green)
                            Label("Counter (3B)", systemImage: "circle.fill")
                                .font(.caption)
                                .foregroundColor(.orange)
                        }
                        Button("Copy All") {
                            appState.copyAndToast(
                                formattedIds.joined(separator: "\n"),
                                message: "Copied all \(formattedIds.count) ObjectIds!"
                            )
                        }
                        .disabled(formattedIds.isEmpty)
                    }

                    ForEach(Array(rawIds.enumerated()), id: \.offset) { idx, rawHex in
                        let displayHex = format == .uppercase ? rawHex.uppercased() : rawHex
                        let tsPart = String(displayHex.prefix(8))
                        let randPart = String(displayHex.dropFirst(8).prefix(10))
                        let counterPart = String(displayHex.suffix(6))
                        let copyValue = formattedIds[idx]

                        HStack(spacing: 10) {
                            Group {
                                if format == .shell {
                                    Text("ObjectId(\"")
                                        .foregroundColor(.secondary)
                                    + Text(tsPart).foregroundColor(.blue)
                                    + Text(randPart).foregroundColor(.green)
                                    + Text(counterPart).foregroundColor(.orange)
                                    + Text("\")")
                                        .foregroundColor(.secondary)
                                } else {
                                    Text(tsPart).foregroundColor(.blue)
                                    + Text(randPart).foregroundColor(.green)
                                    + Text(counterPart).foregroundColor(.orange)
                                }
                            }
                            .font(.system(.body, design: .monospaced))
                            .textSelection(.enabled)

                            Spacer()

                            Button("Inspect") {
                                inspectInput = rawHex
                            }
                            .buttonStyle(.borderless)
                            .font(.caption)

                            Button(action: {
                                appState.copyAndToast(copyValue)
                            }) {
                                Image(systemName: "doc.on.doc")
                            }
                            .buttonStyle(.borderless)
                        }
                        .padding(10)
                        .background(Color(NSColor.controlBackgroundColor))
                        .cornerRadius(6)
                        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.secondary.opacity(0.2), lineWidth: 1))
                    }
                }

                // Inspector
                VStack(alignment: .leading, spacing: 10) {
                    Text("ObjectId Inspector")
                        .font(.headline)
                        .foregroundColor(.secondary)

                    HStack {
                        TextField("Paste 24-char ObjectId or ObjectId(\"...\")", text: $inspectInput)
                            .textFieldStyle(.roundedBorder)
                            .font(.system(.body, design: .monospaced))
                        if !inspectInput.isEmpty {
                            Button("Clear") { inspectInput = "" }
                                .buttonStyle(.bordered)
                        }
                    }

                    if !inspectInput.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                        if let info = inspectedInfo {
                            LazyVGrid(columns: [GridItem(.flexible()), GridItem(.flexible())], spacing: 10) {
                                inspectorTile(label: "Created (UTC)", value: info.isoDate, accent: .blue)
                                inspectorTile(label: "Unix Timestamp (s)", value: "\(info.timestampSeconds) (0x\(info.hex.prefix(8)))", accent: .blue)
                                inspectorTile(label: "Random Value (5B)", value: info.randomHex, accent: .green)
                                inspectorTile(label: "Counter (3B)", value: "\(info.counterHex) (\(info.counter))", accent: .orange)
                            }
                        } else {
                            Text("Invalid MongoDB ObjectId — expected a 24-character hex string.")
                                .font(.caption)
                                .foregroundColor(.red)
                        }
                    }
                }
                .padding()
                .background(Color.secondary.opacity(0.06))
                .cornerRadius(10)
            }
            .padding(20)
        }
        .onAppear {
            if rawIds.isEmpty { generate() }
        }
    }

    @ViewBuilder
    private func inspectorTile(label: String, value: String, accent: Color) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            Text(label)
                .font(.caption)
                .fontWeight(.semibold)
                .foregroundColor(accent)
            Text(value)
                .font(.system(.callout, design: .monospaced))
                .textSelection(.enabled)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(10)
        .background(Color(NSColor.controlBackgroundColor))
        .cornerRadius(6)
        .overlay(RoundedRectangle(cornerRadius: 6).stroke(Color.secondary.opacity(0.18), lineWidth: 1))
    }

    private func generate() {
        let targetDate = useCustomDate ? customDate : Date()
        rawIds = MongoObjectIdGenerator.shared.generateBatch(count: Int(count), date: targetDate)
    }
}
