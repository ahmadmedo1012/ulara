import { router } from "expo-router";
import { MessagesUI } from "@/features/messages/MessagesUI";

/** /teacher/messages — the shared DM inbox (pushed: back + safe areas). */
export default function Messages() {
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/teacher/dashboard");
  };
  return <MessagesUI onBack={goBack} />;
}
