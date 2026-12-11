import { router } from "expo-router";
import { MessagesUI } from "@/features/messages/MessagesUI";

/** /student/messages — the shared DM inbox (pushed: back + safe areas). */
export default function Messages() {
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/student/dashboard");
  };
  return <MessagesUI onBack={goBack} />;
}
