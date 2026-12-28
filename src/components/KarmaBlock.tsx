import {
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { karmaLines } from "../lib/karma";
import type { Karma } from "../lib/types";
import { colors, space, typography } from "../theme/tokens";
import { Card } from "./Card";

export interface KarmaBlockProps {
  karma: Karma;
  /** Título opcional encima de las tres líneas. */
  title?: string;
  style?: StyleProp<ViewStyle>;
}

/** Bloque de karma con desglose de inicial, entregado, recibido y total. */
export function KarmaBlock({ karma, title = "Karma", style }: KarmaBlockProps) {
  const [initial, granted, received, total] = karmaLines(karma);

  return (
    <Card style={style}>
      <View style={styles.header}>
        <MaterialIcons
          color={colors.negro}
          name="volunteer-activism"
          size={22}
        />
        <Text style={styles.title}>{title}</Text>
      </View>
      <View style={styles.lines}>
        <Text style={styles.line}>{initial}</Text>
        <Text style={styles.line}>{granted}</Text>
        <Text style={styles.line}>{received}</Text>
        <Text style={[styles.line, styles.total]}>{total}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  title: {
    ...typography.bodyStrong,
    color: colors.negro,
  },
  lines: {
    gap: space.xs,
  },
  line: {
    ...typography.body,
    color: colors.gris5,
  },
  total: {
    ...typography.bodyStrong,
    color: colors.negro,
    marginTop: space.xs,
  },
});
