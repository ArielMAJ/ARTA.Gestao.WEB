import { Image, View } from "react-native";
import { useTheme } from "@/lib/theme";

/** The mark of the app, while there is nothing to show yet. */
export function Opening() {
  const theme = useTheme();
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: theme.ground,
      }}
    >
      <Image
        source={require("../../assets/icon.png")}
        accessibilityLabel="ARTA Gestão de Serviços"
        style={{ width: 84, height: 84, borderRadius: 19 }}
      />
    </View>
  );
}
