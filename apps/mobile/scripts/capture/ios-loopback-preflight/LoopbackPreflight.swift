import Foundation
import SwiftUI

private struct Reply: Decodable {
    let token: String
    let mode: String
}

private final class NoRedirect: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest: URLRequest, completionHandler: @escaping @Sendable (URLRequest?) -> Void) {
        completionHandler(nil)
    }
}

@main struct LoopbackPreflight: App {
    var body: some Scene {
        WindowGroup { ProbeScreen() }
    }
}

private struct ProbeScreen: View {
    @State private var outcome = "Starting synthetic preflight"

    var body: some View {
        Text(outcome)
            .accessibilityIdentifier("loopback-preflight")
            .task { await probe() }
    }

    @MainActor private func probe() async {
        do {
            guard let port = Bundle.main.object(forInfoDictionaryKey: "PreflightPort") as? Int,
                  (1024...65535).contains(port),
                  let token = Bundle.main.object(forInfoDictionaryKey: "PreflightToken") as? String,
                  token.count == 32, token.allSatisfy({ "0123456789abcdef".contains($0) }),
                  let url = URL(string: "http://127.0.0.1:\(port)/synthetic/\(token)"),
                  url.host == "127.0.0.1" else { throw URLError(.badURL) }
            let config = URLSessionConfiguration.ephemeral
            config.httpShouldSetCookies = false
            config.httpCookieAcceptPolicy = .never
            config.urlCache = nil
            config.connectionProxyDictionary = [:]
            config.timeoutIntervalForRequest = 4
            config.timeoutIntervalForResource = 6
            let session = URLSession(configuration: config, delegate: NoRedirect(), delegateQueue: nil)
            defer { session.invalidateAndCancel() }
            let (bytes, raw) = try await session.data(from: url)
            guard let response = raw as? HTTPURLResponse, response.url == url,
                  response.statusCode == 200, bytes.count < 256 else { throw URLError(.badServerResponse) }
            let reply = try JSONDecoder().decode(Reply.self, from: bytes)
            guard reply.token == token, reply.mode == "synthetic-loopback-only"
            else { throw URLError(.cannotDecodeContentData) }
            outcome = "Synthetic loopback passed"
            let docs = try FileManager.default.url(for: .documentDirectory, in: .userDomainMask,
                                                  appropriateFor: nil, create: true)
            try bytes.write(to: docs.appendingPathComponent("loopback-proof.json"), options: .atomic)
        } catch {
            outcome = "Synthetic loopback failed"
        }
    }
}
