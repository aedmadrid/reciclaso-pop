import { Tabs } from "expo-router";
import { StyleSheet, View, type ColorValue } from "react-native";
import { colors, fonts } from "../../theme/tokens";

function TabMark({ color }: { color: ColorValue }) {
  return <View style={[styles.mark, { backgroundColor: color }]} />;
}

function tabIcon(color: ColorValue, focused: boolean) {
  return (
    <View style={[styles.iconWrap, focused && styles.iconActive]}>
      <TabMark color={color} />
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.negro,
        tabBarInactiveTintColor: colors.gris4,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
        tabBarItemStyle: styles.tabItem,
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Feed",
          tabBarIcon: ({ color, focused }) => tabIcon(color, focused),
        }}
      />
      <Tabs.Screen
        name="publicar"
        options={{
          title: "Publicar",
          tabBarIcon: ({ color, focused }) => tabIcon(color, focused),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: "Perfil",
          tabBarIcon: ({ color, focused }) => tabIcon(color, focused),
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
