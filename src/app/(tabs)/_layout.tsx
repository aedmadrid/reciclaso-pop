import { Redirect, Tabs } from "expo-router";
import { StyleSheet, View, type ColorValue } from "react-native";
import { useSession } from "../../store/session";
import { colors, fonts } from "../../theme/tokens";

function TabMark({ color }: { color: ColorValue }) {
  return <View style={[styles.mark, { backgroundColor: color }]} />;
}

export default function TabsLayout() {
  const { status, token } = useSession();

  if (status === "loading") return null;
  if (!token) return <Redirect href="/entrar" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.negro,
        tabBarInactiveTintColor: colors.gris4,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        tabBarItemStyle: styles.tabItem,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Inicio",
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconWrap, focused && styles.iconActive]}>
              <TabMark color={color} />
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="webs"
        options={{
          title: "Webs",
          tabBarIcon: ({ color, focused }) => (
            <View style={[styles.iconWrap, focused && styles.iconActive]}>
              <TabMark color={color} />
            </View>
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.blanco,
    borderTopColor: colors.gris2,
    borderTopWidth: 1,
  },
  tabLabel: {
    fontFamily: fonts.main,
    fontSize: 13,
  },
  tabItem: {
    paddingTop: 4,
  },
  iconWrap: {
    width: 18,
    height: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  iconActive: {
    borderBottomWidth: 2,
    borderBottomColor: colors.verde,
    paddingBottom: 2,
  },
  mark: {
    width: 8,
    height: 8,
  },
});
