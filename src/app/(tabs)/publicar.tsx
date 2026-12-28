import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { DesktopHeading, DesktopPage } from "../../components/DesktopPage";
import { Field } from "../../components/Field";
import { LoginCard } from "../../components/LoginCard";
import { PageTitle } from "../../components/PageTitle";
import { Screen } from "../../components/Screen";
import { Spinner } from "../../components/Spinner";
import { ApiError, createItem, messageForError } from "../../lib/api";
import {
  MAX_PHOTO_BYTES,
  preparePhoto,
  releasePreparedPhoto,
  type PreparedPhoto,
} from "../../lib/image";
import { useDesktop } from "../../lib/responsive";
import { refreshSession, useSession } from "../../store/session";
import { colors, space, typography } from "../../theme/tokens";

type Source = "camera" | "library";

/**
 * Selector de ficheros del navegador. No hace falta ninguna librería nativa:
 * `?app=1` también corre en el webview, que soporta `<input type="file">`.
 */
function chooseFiles(limit: number, source: Source): Promise<File[]> {
  if (typeof document === "undefined") return Promise.resolve([]);

  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.multiple = source === "library" && limit > 1;
    if (source === "camera") input.setAttribute("capture", "environment");

    let settled = false;
    const finish = (files: File[]) => {
      if (settled) return;
      settled = true;
      input.remove();
      window.removeEventListener("focus", onFocus);
      resolve(files.slice(0, limit));
    };
    const onFocus = () => {
      window.setTimeout(() => finish(Array.from(input.files ?? [])), 400);
    };

    input.addEventListener("change", () =>
      finish(Array.from(input.files ?? [])),
    );
    window.addEventListener("focus", onFocus, { once: true });
    document.body.appendChild(input);
    input.click();
  });
}

async function prepareFiles(files: File[]): Promise<PreparedPhoto[]> {
  return Promise.all(
    files.map(async (file) => {
      const objectUrl = URL.createObjectURL(file);
      try {
        return await preparePhoto({
          uri: objectUrl,
          file,
          fileName: file.name,
          mimeType: file.type,
        });
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    }),
  );
}

export default function PublicarScreen() {
  const router = useRouter();
  const { me, status } = useSession();
  const desktopView = useDesktop();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<PreparedPhoto[]>([]);

  const [titleError, setTitleError] = useState<string | null>(null);
  const [descriptionError, setDescriptionError] = useState<string | null>(
    null,
  );
  const [photosError, setPhotosError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [picking, setPicking] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const photosRef = useRef<PreparedPhoto[]>([]);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  // Libera las URLs blob: de las previsualizaciones al salir de la pantalla.
  useEffect(
    () => () => {
      photosRef.current.forEach(releasePreparedPhoto);
    },
    [],
  );

  const pick = useCallback(
    async (source: Source) => {
      setError(null);
      setPhotosError(null);

      const remaining = 3 - photos.length;
      if (remaining <= 0) {
        setPhotosError("Puedes subir como máximo 3 fotos.");
        return;
      }

      try {
        setPicking(true);
        const files = await chooseFiles(remaining, source);
        if (files.length === 0) return;

        const prepared = await prepareFiles(files);
        const tooBig = prepared.find(
          (photo) =>
            typeof photo.size === "number" && photo.size > MAX_PHOTO_BYTES,
        );
        if (tooBig) {
          prepared.forEach(releasePreparedPhoto);
          throw new Error(
            "No se pudo dejar la foto por debajo de 150 KB. Prueba con otra imagen.",
          );
        }

        setPhotos((previous) => [...previous, ...prepared].slice(0, 3));
      } catch (pickError) {
        setError(messageForError(pickError));
      } finally {
        setPicking(false);
      }
    },
    [photos.length],
  );

  const removePhoto = useCallback(
    (index: number) => {
      const photo = photos[index];
      if (photo) releasePreparedPhoto(photo);
      setPhotos((previous) => previous.filter((_, i) => i !== index));
      setPhotosError(null);
    },
    [photos],
  );

  const resetForm = useCallback(() => {
    photos.forEach(releasePreparedPhoto);
    setPhotos([]);
    setTitle("");
    setDescription("");
    setTitleError(null);
    setDescriptionError(null);
    setPhotosError(null);
    setError(null);
  }, [photos]);

  const submit = useCallback(async () => {
    const cleanTitle = title.trim();
    const cleanDescription = description.trim();

    let valid = true;

    if (cleanTitle.length < 3 || cleanTitle.length > 80) {
      setTitleError("El título debe tener entre 3 y 80 caracteres.");
      valid = false;
    } else {
      setTitleError(null);
    }

    if (cleanDescription.length < 3 || cleanDescription.length > 600) {
      setDescriptionError(
        "La descripción debe tener entre 3 y 600 caracteres.",
      );
      valid = false;
    } else {
      setDescriptionError(null);
    }

    if (photos.length < 1 || photos.length > 3) {
      setPhotosError("Añade entre 1 y 3 fotos.");
      valid = false;
    } else {
      setPhotosError(null);
    }

    if (!valid) return;

    setSubmitting(true);
    setError(null);
    try {
      const item = await createItem({
        title: cleanTitle,
        description: cleanDescription,
        photos: photos.map((photo) =>
          photo.file
            ? photo.file
            : { uri: photo.uri, name: photo.name, type: photo.type },
        ),
      });

      resetForm();
      await refreshSession().catch(() => undefined);
      router.push({ pathname: "/item/[id]", params: { id: item.id } });
    } catch (submitError) {
      setError(messageForError(submitError));
      if (submitError instanceof ApiError && submitError.status === 401) {
        await refreshSession().catch(() => undefined);
      }
    } finally {
      setSubmitting(false);
    }
  }, [description, photos, resetForm, router, title]);

  if (!me) {
    const anonymousBody =
      status === "loading" ? (
        <Spinner label="Comprobando tu sesión…" padded />
      ) : (
        <LoginCard title="Entra con VerificASO para publicar" />
      );

    if (desktopView) {
      return (
        <DesktopPage>
          <View style={desktopStyles.narrow}>
            <DesktopHeading
              subtitle="Publicar material es solo para personas con sesión de VerificASO."
              title="Publicar"
            />
            <View>{anonymousBody}</View>
          </View>
        </DesktopPage>
      );
    }

    return (
      <Screen>
        <PageTitle
          subtitle="Publicar material es solo para personas con sesión de VerificASO."
          title="Publicar"
        />
        <View style={styles.body}>{anonymousBody}</View>
      </Screen>
    );
  }

  const form = (
    <>
      <View style={styles.body}>
        <Card style={desktopStyles.card} title="Material">
          <Field
            editable={!submitting}
            error={titleError}
            label="Título"
            maxLength={80}
            onChangeText={(value) => {
              setTitle(value);
              setTitleError(null);
            }}
            placeholder="Tabla de madera"
            value={title}
          />

          <Field
            editable={!submitting}
            error={descriptionError}
            label="Descripción"
            maxLength={600}
            multiline
            onChangeText={(value) => {
              setDescription(value);
              setDescriptionError(null);
            }}
            placeholder="Medidas, estado y dónde recogerlo"
            value={description}
          />
          <Text style={styles.counter}>{description.length}/600</Text>
        </Card>

        <Card style={desktopStyles.card} title="Fotos">
          <Text style={styles.note}>
            Hasta 3 fotos. Se recomprimen en tu dispositivo a WebP de 150 KB
            como máximo antes de subirlas.
          </Text>

          {photos.length > 0 ? (
            <View style={styles.photoRow}>
              {photos.map((photo, index) => (
                <View key={photo.uri} style={styles.photoSlot}>
                  <Image
                    accessibilityIgnoresInvertColors
                    accessibilityLabel={`Foto ${index + 1}`}
                    resizeMode="cover"
                    source={{ uri: photo.uri }}
                    style={styles.photo}
                  />
                  <Pressable
                    accessibilityLabel={`Quitar la foto ${index + 1}`}
                    accessibilityRole="button"
                    onPress={() => removePhoto(index)}
                    style={({ pressed }) => [
                      styles.remove,
                      pressed && styles.removePressed,
                    ]}
                  >
                    <Text style={styles.removeText}>Quitar</Text>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}

          {photosError ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {photosError}
            </Text>
          ) : null}

          <View style={styles.photoActions}>
            <Button
              disabled={picking || submitting || photos.length >= 3}
              icon={
                <MaterialIcons
                  color={colors.negro}
                  name="photo-camera"
                  size={22}
                />
              }
              label="Hacer foto"
              loading={picking}
              onPress={() => {
                void pick("camera");
              }}
              style={[styles.flex, desktopView && desktopStyles.pill]}
              variant="secondary"
            />
            <Button
              disabled={picking || submitting || photos.length >= 3}
              label="Elegir archivo"
              onPress={() => {
                void pick("library");
              }}
              style={[styles.flex, desktopView && desktopStyles.pill]}
              variant="ghost"
            />
          </View>
        </Card>

        {error ? (
          <View style={styles.errorBox}>
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </Text>
          </View>
        ) : null}

        <Button
          disabled={submitting || picking}
          label="Publicar"
          loading={submitting}
          onPress={() => {
            void submit();
          }}
          style={desktopView ? desktopStyles.pill : undefined}
        />
      </View>
    </>
  );

  if (desktopView) {
    return (
      <DesktopPage>
        <View style={desktopStyles.narrow}>
          <DesktopHeading
            subtitle="Cuenta qué material publicas. Las fotos se reducen antes de subirlas."
            title="Publicar material"
          />
          {form}
        </View>
      </DesktopPage>
    );
  }

  return (
    <Screen>
      <PageTitle
        subtitle="Cuenta qué material publicas. Las fotos se reducen antes de subirlas."
        title="Publicar"
      />
      {form}
    </Screen>
  );
}

const desktopStyles = StyleSheet.create({
  narrow: {
    width: "100%",
    maxWidth: 720,
    alignSelf: "center",
    gap: 20,
  },
  card: {
    borderRadius: 12,
  },
  pill: {
    borderRadius: 999,
  },
});

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    paddingBottom: space.xl,
    gap: space.md,
  },
  counter: {
    ...typography.caption,
    color: colors.gris4,
    textAlign: "right",
  },
  note: {
    ...typography.caption,
    color: colors.gris4,
  },
  photoRow: {
    flexDirection: "row",
    gap: space.sm,
  },
  photoSlot: {
    flex: 1,
    gap: space.xxs,
  },
  photo: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: colors.gris1,
  },
  remove: {
    paddingVertical: 4,
    alignItems: "center",
  },
  removePressed: {
    opacity: 0.6,
  },
  removeText: {
    ...typography.caption,
    color: colors.rojo,
  },
  photoActions: {
    flexDirection: "row",
    gap: space.sm,
  },
  flex: {
    flex: 1,
  },
  errorBox: {
    borderLeftWidth: 3,
    borderLeftColor: colors.rojo,
    backgroundColor: colors.gris1,
    padding: space.sm,
  },
  error: {
    ...typography.caption,
    color: colors.rojo,
  },
});
