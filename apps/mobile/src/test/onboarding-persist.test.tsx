/**
 * Leaving the tour must SAVE the completion, not only hold it in memory:
 * a reopened app routes from the stored user and would tour them again.
 */
import { describe, expect, it, jest } from "@jest/globals";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { fireEvent, render, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { useSession } from "@/auth/session";
import OnboardingScreen from "../../app/onboarding";

jest.mock("expo-router", () => ({ useRouter: () => ({ replace: jest.fn() }) }));
jest.mock("@/api/client", () => ({
  ...(jest.requireActual("@/api/client") as object),
  post: jest.fn(async () => ({})),
}));
jest.mock("@/haptics", () => ({ haptics: {} }));
jest.mock("@/features/onboarding/OnboardingArt", () => ({ OnboardingArt: () => null }));

describe("onboarding tour completion", () => {
  it("is written to the stored user when the tour is skipped", async () => {
    useSession.setState({
      user: { id: "u1", role: "STUDENT", onboardingCompletedAt: null } as never,
    });
    const write = jest.spyOn(AsyncStorage, "setItem");
    const { getByLabelText } = await render(
      <SafeAreaProvider>
        <QueryClientProvider client={new QueryClient()}>
          <OnboardingScreen />
        </QueryClientProvider>
      </SafeAreaProvider>,
    );
    fireEvent.press(getByLabelText("تخطي المقدمة"));
    await waitFor(() => {
      const saved = write.mock.calls
        .map(([, value]) => JSON.parse(String(value)) as { onboardingCompletedAt?: string })
        .find((u) => u?.onboardingCompletedAt);
      expect(saved).toBeDefined();
    });
  });
});
