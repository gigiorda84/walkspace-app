import SwiftUI

/// Blocking screen shown when the backend answers 426: this app version is no longer supported
struct UpdateRequiredView: View {
    private var strings: LocalizedStrings { LocalizedStrings.shared }
    private let appStoreURL = URL(string: "itms-apps://apps.apple.com/app/id6757606425")!

    var body: some View {
        VStack(spacing: 16) {
            Spacer()
            Text(strings.updateRequiredTitle)
                .font(.title2)
                .fontWeight(.bold)
                .foregroundColor(.brandCream)
                .multilineTextAlignment(.center)
            Text(strings.updateRequiredMessage)
                .font(.body)
                .foregroundColor(.brandCream)
                .multilineTextAlignment(.center)
            Spacer()
            Button(action: { UIApplication.shared.open(appStoreURL) }) {
                Text(strings.updateButton)
                    .font(.headline)
                    .foregroundColor(.white)
                    .frame(maxWidth: .infinity)
                    .frame(height: 56)
                    .background(Color.brandYellow)
                    .clipShape(Capsule())
            }
        }
        .padding(32)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Color.brandPurple.ignoresSafeArea())
    }
}

/// Covers the view with UpdateRequiredView once the backend has asked for an update
struct UpdateRequiredOverlay: ViewModifier {
    @ObservedObject private var updateState = AppUpdateState.shared

    func body(content: Content) -> some View {
        ZStack {
            content
            if updateState.updateRequired {
                UpdateRequiredView()
            }
        }
    }
}

extension View {
    func updateRequiredOverlay() -> some View {
        modifier(UpdateRequiredOverlay())
    }
}
