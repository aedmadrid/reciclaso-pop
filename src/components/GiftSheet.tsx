import { useCallback, useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { giftItem, getPerson, messageForError } from "../lib/api";
import { karmaLines } from "../lib/karma";
import type { GiftResult, Item, Person } from "../lib/types";
import { colors, space, typography } from "../theme/tokens";
import { Badge } from "./Badge";
import { Button } from "./Button";
import { Card } from "./Card";
import { Field } from "./Field";
import { Sheet } from "./Sheet";

export interface GiftSheetProps {
  visible: boolean;
  item: Item | null;
  onClose: () => void;
  onGifted: (result: GiftResult) => void;
}

/**
 * Hoja para marcar un material como entregado: busca a la persona por `@usuario`, enseña su
 * karma y pide una confirmación explícita antes de mover el karma.
 */
export function GiftSheet({
  visible,
  item,
  onClose,
  onGifted,
}: GiftSheetProps) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [person, setPerson] = useState<Person | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [gifting, setGifting] = useState(false);
  const [giftError, setGiftError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setQuery("");
    setSearching(false);
    setPerson(null);
    setSearchError(null);
    setGifting(false);
    setGiftError(null);
  }, [item?.id, visible]);

  const search = useCallback(async () => {
    const username = query.trim().replace(/^@+/, "");
    if (!username) {
      setSearchError("Escribe un @usuario.");
      setPerson(null);
      return;
    }

    setSearching(true);
    setSearchError(null);
    setGiftError(null);
    setPerson(null);
    try {
      const found = await getPerson(username);
      setPerson(found);
      if (found.isMe) {
        setSearchError("No puedes entregarte tu propio reciclaje.");
      }
    } catch (error) {
      setSearchError(messageForError(error));
    } finally {
      setSearching(false);
    }
  }, [query]);

  const confirm = useCallback(async () => {
    if (!item || !person?.username || person.isMe) return;

    setGifting(true);
    setGiftError(null);
    try {
      const result = await giftItem(item.id, `@${person.username}`);
      onGifted(result);
      onClose();
    } catch (error) {
      setGiftError(messageForError(error));
    } finally {
      setGifting(false);
    }
  }, [item, onClose, onGifted, person]);

  const receiverName = person?.username ? `@${person.username}` : null;
  const karma = person ? karmaLines(person.karma) : null;

  return (
    <Sheet onClose={onClose} title="Marcar como entregado" visible={visible}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {item ? (
          <View style={styles.intro}>
            <Badge label="Entrega" tone="verde" />
            <Text style={styles.itemTitle}>{item.title}</Text>
          </View>
        ) : null}

        <Field
          autoCapitalize="none"
          autoCorrect={false}
          editable={!searching && !gifting}
          label="Buscar por @usuario"
          onChangeText={(value) => {
            setQuery(value);
            setPerson(null);
            setSearchError(null);
            setGiftError(null);
          }}
          onSubmitEditing={() => {
            void search();
          }}
          placeholder="@usuario"
          returnKeyType="search"
          value={query}
        />

        <Button
          disabled={searching || gifting}
          icon={
            <MaterialIcons color={colors.blanco} name="search" size={22} />
          }
          label="Buscar"
          loading={searching}
          onPress={() => {
            void search();
          }}
          variant="secondary"
        />

        {searchError ? (
          <Text accessibilityLiveRegion="polite" style={styles.error}>
            {searchError}
          </Text>
        ) : null}

        {person && receiverName && karma ? (
          <Card>
            <Text style={styles.personName}>{receiverName}</Text>
            {person.display_name ? (
              <Text style={styles.personMeta}>{person.display_name}</Text>
            ) : null}
            <View style={styles.karma}>
              <Text style={styles.karmaLine}>{karma[0]}</Text>
              <Text style={styles.karmaLine}>{karma[1]}</Text>
              <Text style={[styles.karmaLine, styles.karmaTotal]}>
                {karma[2]}
              </Text>
            </View>
          </Card>
        ) : null}

        {person && receiverName && !person.isMe ? (
          <>
            <Text style={styles.confirm}>
              Vas a marcar este reciclaje como entregado a {receiverName}: tú +1 karma,{" "}
              {receiverName} −1 karma. No se puede deshacer.
            </Text>

            {giftError ? (
              <Text accessibilityLiveRegion="polite" style={styles.error}>
                {giftError}
              </Text>
            ) : null}

            <Button
              disabled={gifting}
              icon={
                <MaterialIcons
                  color={colors.negro}
                  name="card-giftcard"
                  size={22}
                />
              }
              label="Confirmar entrega"
              loading={gifting}
              onPress={() => {
                void confirm();
              }}
            />
          </>
        ) : null}

        <Button
          disabled={gifting}
          label="Cancelar"
          onPress={onClose}
          variant="ghost"
        />
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: space.md,
    paddingBottom: space.md,
  },
  intro: {
    gap: space.xs,
  },
  itemTitle: {
    ...typography.bodyStrong,
    color: colors.negro,
  },
  personName: {
    ...typography.bodyStrong,
    color: colors.negro,
  },
  personMeta: {
    ...typography.caption,
    color: colors.gris4,
  },
  karma: {
    gap: 2,
  },
  karmaLine: {
    ...typography.body,
    color: colors.gris5,
  },
  karmaTotal: {
    ...typography.bodyStrong,
    color: colors.negro,
  },
  confirm: {
    ...typography.body,
    color: colors.negro,
    borderLeftWidth: 3,
    borderLeftColor: colors.verde,
    paddingLeft: space.sm,
  },
  error: {
    ...typography.caption,
    color: colors.rojo,
  },
});
