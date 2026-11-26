import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTitleWeight } from "../theme/title";
import { colors, space, typography } from "../theme/tokens";

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

/** Estado vacío con el tono editorial de la AEDM. */
export function EmptyState({ title, description, action }: EmptyStateProps) {
  const titleWeight = useTitleWeight();

  return (
    <View style={styles.wrap}>
      <View style={styles.mark} />
      <Text style={[styles.title, { fontWeight: titleWeight }]}>{title}</Text>
      {description ? <Text style={styles.description}>{description}</Text> : null}
      {action ? <View style={styles.action}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: space.lg,
    gap: space.sm,
  },
  mark: {
    width: 28,
    height: 28,
    backgroundColor: colors.verde,
    marginBottom: space.xs,
  },
  title: {
    ...typography.h2,
    fontSize: 24,
    lineHeight: 30,
    textAlign: "center",
    color: colors.negro,
  },
  description: {
    ...typography.body,
    textAlign: "center",
    color: colors.gris4,
    maxWidth: 320,
  },
  action: {
    marginTop: space.sm,
    alignSelf: "stretch",
  },
});
