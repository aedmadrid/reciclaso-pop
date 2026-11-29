import { StyleSheet, Text, View } from "react-native";
import { karmaLines } from "../lib/karma";
import type { Karma } from "../lib/types";
import { colors, space, typography } from "../theme/tokens";
import { Card } from "./Card";

export interface KarmaBlockProps {
  karma: Karma;
  /** Título opcional encima de las tres líneas. */
  title?: string;
}

/** Bloque de karma con las tres líneas exactas del SPEC. */
export function KarmaBlock({ karma, title = "Karma" }: KarmaBlockProps) {
  const [granted, received, total] = karmaLines(karma);

  return (
    <Card title={title}>
      <View style={styles.lines}>
        <Text style={styles.line}>{granted}</Text>
        <Text style={styles.line}>{received}</Text>
        <Text style={[styles.line, styles.total]}>{total}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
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
