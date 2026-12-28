import { Tabs } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { StyleSheet, type ColorValue } from "react-native";
import type { ComponentProps } from "react";
import { useDesktop } from "../../lib/responsive";
import { openPublishDialog } from "../../lib/publishState";
import { colors, fonts } from "../../theme/tokens";

type IconName = ComponentProps<typeof MaterialIcons>["name"];

function tabIcon(name: IconName) {
  return ({ color }: { color: ColorValue }) => (
    <MaterialIcons color={color as string} name={name} size={24} />
  );
}

export default function TabsLayout() {
  const desktop = useDesktop();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.negro,
        tabBarInactiveTintColor: colors.gris4,
        tabBarStyle: styles.tabBarHidden,
        tabBarLabelStyle: styles.tabLabel,
        tabBarItemStyle: styles.tabItem,
        tabBarHideOnKeyboard: true,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Feed",
          tabBarIcon: tabIcon("grid-view"),
        }}
      />
      <Tabs.Screen
        name="publicar"
        listeners={{
          tabPress: (event) => {
            event.preventDefault();
            openPublishDialog();
          },
        }}
        options={{
          title: "Publicar",
          tabBarIcon: tabIcon("add-circle-outline"),
        }}
      />
      <Tabs.Screen
        name="perfil"
        options={{
          title: "Perfil",
          tabBarIcon: tabIcon("person-outline"),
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
  tabBarHidden: {
    display: "none",
  },
  tabLabel: {
    fontFamily: fonts.main,
    fontSize: 13,
  },
  tabItem: {
    paddingTop: 4,
  },
});
