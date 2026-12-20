// This specimen replaces dev-gallery.tsx only in the offline QA workflow's
// scratch checkout. Product bundles continue to use the original file.
import { useEffect, useState } from "react";
import { I18nManager, useWindowDimensions, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { Image } from "expo-image";
import { isLoaded } from "expo-font";
import { File, Paths } from "expo-file-system";
import { Badge, Card, Hairline, Screen, T } from "@/components/ui";
import { fontMap } from "@/design/fonts";
import { useTheme } from "@/design/theme";
import { sp } from "@/design/tokens";
import { ltrText } from "@/design/type";

const aliases = Object.keys(fontMap);

export default function NativeTypeQaGallery() {
  const { panel: requested } = useLocalSearchParams<{ panel?: string }>();
  const panel = requested === "image" || requested === "pdf" ? requested : "type";
  const { fontScale } = useWindowDimensions();
  const { name: theme, palette } = useTheme();
  const [imageReady, setImageReady] = useState(false);
  const [pdfState, setPdfState] = useState("idle");
  const loadedFonts = aliases.filter(isLoaded).length;
  const rtl = I18nManager.isRTL;
  const ready = loadedFonts === aliases.length && (panel !== "image" || imageReady);
  const marker = `QA_READY_${panel}_${theme}_${fontScale.toFixed(2)}_${rtl ? "rtl" : "ltr"}_${ready ? "yes" : "no"}`;

  useEffect(() => {
    if (!ready) return;
    // iOS simctl can inspect this route-scoped marker in the fresh app
    // container; Android independently checks the rendered UI hierarchy.
    const state = new File(Paths.document, "native-type-qa.json");
    state.create({ overwrite: true });
    state.write(JSON.stringify({ panel, theme, fontScale, rtl, loadedFonts, expectedFonts: aliases.length, pdfState }));
  }, [ready, panel, theme, fontScale, rtl, loadedFonts, pdfState]);

  useEffect(() => {
    if (!ready || panel !== "pdf") return;
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const fixture = new File(Paths.cache, "ulara-offline-qa.pdf");
          await fixture.write(makePdf());
          setPdfState("requested");
          await File.preview([fixture], { title: "ULARA OFFLINE QA PDF", mimeType: "application/pdf" });
          setPdfState("returned");
        } catch {
          // A missing or failed system viewer must not count as PDF evidence.
          setPdfState("failed");
        }
      })();
    }, 400);
    return () => clearTimeout(timer);
  }, [panel, ready]);

  return (
    <Screen>
      <T variant="xs" accessibilityLabel={marker}>{marker}</T>
      {panel === "type" ? (
        <>
          <T variant="h4" weight="semibold">سِجِلّ الحُضور</T>
          <Card style={{ gap: sp[8] }}>
            <T>حُضورُ الطَّلَبَةِ والتَّقييمات</T>
            <Hairline />
            <View style={{ gap: sp[8], flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
              <T>دَرَجَةُ المُقَرَّر</T>
              <T variant="mono" style={ltrText}>09 / 20</T>
            </View>
            <Hairline />
            <View style={{ gap: sp[8], flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" }}>
              <Badge label="حاضر" tone="mint" />
              <T variant="mono" style={ltrText}>14 / 20</T>
            </View>
            <T variant="sm">الحضور: ٠٩ · رمز الشعبة: C-20</T>
          </Card>
        </>
      ) : panel === "image" ? (
        <>
          <T variant="h4">معاينة الصورة</T>
          <Card>
            <Image accessibilityLabel="QA 3:1 image fit" source={require("../assets/images/native-type-qa.png")}
              style={{ width: "100%", aspectRatio: 1, backgroundColor: palette.royalSoft }}
              contentFit="contain" onDisplay={() => setImageReady(true)} />
          </Card>
          <T>الصورة بنسبة ٣ إلى ١ داخل إطار مربّع.</T>
        </>
      ) : (
        <>
          <T variant="h4">معاينة المستند</T>
          <Card><T>ULARA OFFLINE QA PDF</T><T>{`QA_PDF_${pdfState}`}</T></Card>
        </>
      )}
    </Screen>
  );
}

// A local test page with no user data, filesystem imports, or API dependency.
function makePdf(): string {
  const drawing = "0.89 0.92 1 rg 32 230 332 98 re f\n0.1 0.16 0.36 rg BT /F1 22 Tf 52 276 Td (ULARA OFFLINE QA) Tj ET\n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 396 480] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${drawing.length} >>\nstream\n${drawing}endstream`,
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const offset = pdf.length;
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = pdf.length;
  return pdf + `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` +
    offsets.map(offset => `${String(offset).padStart(10, "0")} 00000 n \n`).join("") +
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
}
