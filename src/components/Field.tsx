import { useState, type Ref } from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { colors, space, typography } from "../theme/tokens";

export interface FieldProps extends TextInputProps {
  label: string;
  error?: string | null;
  hint?: string;
  containerStyle?: StyleProp<ViewStyle>;
  inputStyle?: StyleProp<TextStyle>;
  inputRef?: Ref<TextInput>;
}

/** Campo de formulario: label + TextInput + mensaje de error. */
export function Field({
  label,
  error,
  hint,
  containerStyle,
  inputStyle,
  inputRef,
  onFocus,
  onBlur,
  multiline,
  ...rest
}: FieldProps) {
  const [focused, setFocused] = useState(false);
  const hasError = Boolean(error);

  return (
    <View style={[styles.wrap, containerStyle]}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        {...rest}
        ref={inputRef}
        multiline={multiline}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        onFocus={(event) => {
          setFocused(true);
          onFocus?.(event);
        }}
        placeholderTextColor={colors.gris3}
        style={[
          styles.input,
          multiline && styles.multiline,
          focused && styles.focused,
          hasError && styles.inputError,
          inputStyle,
        ]}
      />
      {error ? (
        <Text accessibilityLiveRegion="polite" style={styles.error}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 6,
  },
  label: {
    ...typography.label,
    color: colors.negro,
  },
  input: {
    ...typography.body,
    minHeight: 48,
    borderWidth: 1,
    borderColor: colors.gris3,
    borderRadius: 10,
    backgroundColor: colors.blanco,
    color: colors.negro,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  multiline: {
    minHeight: 96,
    textAlignVertical: "top",
  },
  focused: {
    borderColor: colors.negro,
  },
  inputError: {
    borderColor: colors.rojo,
  },
  error: {
    ...typography.caption,
    color: colors.rojo,
  },
  hint: {
    ...typography.caption,
    color: colors.gris4,
  },
});
