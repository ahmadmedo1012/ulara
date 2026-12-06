import { View } from "react-native";
import { router } from "expo-router";
import { sp } from "@/design/tokens";
import { Screen } from "@/components/ui/screen";
import { T } from "@/components/ui/text";
import { Button } from "@/components/ui/pressables";
import { Error404 } from "@/components/art";
import { useTheme } from "@/design/theme";

export default function NotFound() {
  const { name } = useTheme();
  return (
    <Screen scroll>
      <View style={{ alignItems: "center", paddingTop: sp[56], gap: sp[12] }}>
        <View style={{ width: 240, maxWidth: "100%" }}>
          <Error404 theme={name} title="الصفحة غير موجودة" />
        </View>
        <T variant="body" color="muted" align="center">
          الرابط الذي طلبته غير متاح في التطبيق — عُد إلى لوحتك أو إلى صفحة البداية.
        </T>
        <View style={{ flexDirection: "row", gap: sp[8], marginTop: sp[8] }}>
          <Button label="الرئيسية" kind="primary" onPress={() => router.replace("/")} small />
        </View>
      </View>
    </Screen>
  );
}
