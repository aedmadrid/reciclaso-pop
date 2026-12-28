import { useCallback, useEffect, useRef, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import MaterialIcons from "@expo/vector-icons/MaterialIcons";
import { Button } from "./Button";
import { Card } from "./Card";
import { Field } from "./Field";
import { LoginCard } from "./LoginCard";
import { Spinner } from "./Spinner";
import { ApiError, createItem, mediaUrl, messageForError, updateItem } from "../lib/api";
import {
  preparePhoto,
  releasePreparedPhoto,
  type PreparedPhoto,
} from "../lib/image";
import { refreshSession, useSession } from "../store/session";
import type { Item } from "../lib/types";
import { colors, space, typography } from "../theme/tokens";

type Source = "camera" | "library";

type EditablePhoto =
  | { kind: "existing"; id: string; uri: string }
  | { kind: "new"; prepared: PreparedPhoto };

async function photoToFile(photo: EditablePhoto, index: number): Promise<File> {
  if (photo.kind === "new" && photo.prepared.file) {
    return photo.prepared.file;
  }
  const uri = photo.kind === "existing" ? photo.uri : photo.prepared.uri;
  const response = await fetch(uri);
  if (!response.ok) {
    throw new Error("No se pudo leer una de las fotos actuales.");
  }
  const blob = await response.blob();
  const type = blob.type || "image/webp";
  const ext = type.includes("png")
    ? "png"
    : type.includes("jpeg") || type.includes("jpg")
      ? "jpg"
      : "webp";
  return new File([blob], `foto-${index + 1}.${ext}`, { type });
}

interface NativePhotoPayload {
  name?: string;
  type?: string;
  base64?: string;
}

let pendingNativePick: ((files: File[]) => void) | null = null;

function nativeBridge():
  | { postMessage?: (data: string) => void }
  | undefined {
  if (typeof window === "undefined") return undefined;
  return (
    window as unknown as {
      ReactNativeWebView?: { postMessage?: (data: string) => void };
    }
  ).ReactNativeWebView;
}

function base64ToFile(item: NativePhotoPayload): File | null {
  if (typeof item?.base64 !== "string" || !item.base64) return null;
  const binary = atob(item.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const type =
    typeof item.type === "string" && item.type ? item.type : "image/jpeg";
  const extension = type.includes("png")
    ? "png"
    : type.includes("webp")
      ? "webp"
      : "jpg";
  const rawName =
    typeof item.name === "string" && item.name.trim()
      ? item.name.trim()
      : `foto.${extension}`;
  const name = /\.[a-z0-9]+$/i.test(rawName)
    ? rawName
    : `${rawName}.${extension}`;
  return new File([bytes], name, { type });
}

function installNativePickReceiver(): void {
  if (typeof window === "undefined") return;
  const target = window as unknown as {
    __rsoPhotoPickResult?: (items: NativePhotoPayload[] | null) => void;
  };
  target.__rsoPhotoPickResult = (items) => {
    const finish = pendingNativePick;
    pendingNativePick = null;
    if (!finish) return;
    try {
      const files = (items ?? [])
        .map((item) => base64ToFile(item))
        .filter((file): file is File => file !== null);
      finish(files);
    } catch {
      finish([]);
    }
  };
}

/**
 * En el webview de ASO.app el `<input type="file">` de WKWebView no abre el
 * selector en iOS: pedimos las fotos al puente nativo y recibimos las imágenes
 * en base64 por `window.__rsoPhotoPickResult`.
 */
function chooseFiles(limit: number, source: Source): Promise<File[]> {
  if (typeof document === "undefined") return Promise.resolve([]);

  const rn = nativeBridge();
  if (rn?.postMessage) {
    installNativePickReceiver();
    return new Promise((resolve) => {
      let settled = false;
      const finish = (files: File[]) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        if (pendingNativePick === finish) pendingNativePick = null;
        resolve(files.slice(0, limit));
      };
      const timer = window.setTimeout(() => finish([]), 120000);
      pendingNativePick = finish;
      try {
        rn.postMessage!(
          JSON.stringify({
            type: "reciclaso-pick-photos",
            source,
            limit,
          }),
        );
      } catch {
        finish([]);
      }
    });
  }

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

export interface PublishFormProps {
  onPublished?: (itemId: string) => void;
  /** Sin padding exterior (para hojas y popovers). */
  flush?: boolean;
  /** Modo edición: prefiel y actualiza en vez de crear. */
  editItem?: Item | null;
}

/** Formulario de publicación reutilizado en página, bottom sheet y popover. */
export function PublishForm({
  onPublished,
  flush = false,
  editItem = null,
}: PublishFormProps) {
  const router = useRouter();
  const { me, status } = useSession();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<EditablePhoto[]>([]);

  const [titleError, setTitleError] = useState<string | null>(null);
  const [descriptionError, setDescriptionError] = useState<string | null>(
    null,
  );
  const [photosError, setPhotosError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [picking, setPicking] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const photosRef = useRef<EditablePhoto[]>([]);
  useEffect(() => {
    photosRef.current = photos;
  }, [photos]);

  const editing = editItem !== null;
  useEffect(() => {
    if (!editItem) return;
    setTitle(editItem.title);
    setDescription(editItem.description);
    setPhotos(
      (editItem.photos ?? []).map((photo) => ({
        kind: "existing",
        id: photo.id,
        uri: mediaUrl(photo.id),
      })),
    );
    setTitleError(null);
    setDescriptionError(null);
    setPhotosError(null);
    setError(null);
  }, [editItem]);

  useEffect(
    () => () => {
      for (const photo of photosRef.current) {
        if (photo.kind === "new") releasePreparedPhoto(photo.prepared);
      }
    },
    [],
  );

  const pick = useCallback(
    async (source: Source) => {
      setError(null);
      setPhotosError(null);

      const remaining = 4 - photos.length;
      if (remaining <= 0) {
        setPhotosError("Puedes subir como máximo 4 fotos.");
        return;
      }

      try {
        setPicking(true);
        const files = await chooseFiles(remaining, source);
        if (files.length === 0) return;

        const prepared = await prepareFiles(files);
        const next: EditablePhoto[] = prepared.map((item) => ({
          kind: "new",
          prepared: item,
        }));
        setPhotos((previous) => [...previous, ...next].slice(0, 4));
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
      if (photo?.kind === "new") releasePreparedPhoto(photo.prepared);
      setPhotos((previous) => previous.filter((_, i) => i !== index));
      setPhotosError(null);
    },
    [photos],
  );

  const resetForm = useCallback(() => {
    for (const photo of photos) {
      if (photo.kind === "new") releasePreparedPhoto(photo.prepared);
    }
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

    if (photos.length < 1 || photos.length > 4) {
      setPhotosError("Añade entre 1 y 4 fotos.");
      valid = false;
    } else {
      setPhotosError(null);
    }

    if (!valid) return;

    setSubmitting(true);
    setError(null);
    try {
      let itemId: string;
      if (editItem) {
        const originalIds = (editItem.photos ?? []).map((p) => p.id);
        const currentExistingIds = photos
          .filter(
            (p): p is { kind: "existing"; id: string; uri: string } =>
              p.kind === "existing",
          )
          .map((p) => p.id);
        const hasNewPhotos = photos.some((p) => p.kind === "new");
        const photosChanged =
          hasNewPhotos ||
          currentExistingIds.length !== originalIds.length ||
          currentExistingIds.some((id, i) => id !== originalIds[i]);

        const updatedPhotos = photosChanged
          ? await Promise.all(photos.map((p, index) => photoToFile(p, index)))
          : null;

        const item = await updateItem(editItem.id, {
          title: cleanTitle,
          description: cleanDescription,
          photos: updatedPhotos,
        });
        itemId = item.id;
      } else {
        const item = await createItem({
          title: cleanTitle,
          description: cleanDescription,
          photos: photos
            .filter(
              (p): p is { kind: "new"; prepared: PreparedPhoto } =>
                p.kind === "new",
            )
            .map(({ prepared }) =>
              prepared.file
                ? prepared.file
                : {
                    uri: prepared.uri,
                    name: prepared.name,
                    type: prepared.type,
                  },
            ),
        });
        itemId = item.id;
        resetForm();
      }

      await refreshSession().catch(() => undefined);
      if (onPublished) onPublished(itemId);
      else
        router.push({ pathname: "/item/[id]", params: { id: itemId } });
    } catch (submitError) {
      setError(messageForError(submitError));
      if (submitError instanceof ApiError && submitError.status === 401) {
        await refreshSession().catch(() => undefined);
      }
    } finally {
      setSubmitting(false);
    }
  }, [
    description,
    editing,
    editItem,
    onPublished,
    photos,
    resetForm,
    router,
    title,
  ]);

  if (!me) {
    return (
      <View style={[styles.body, flush && styles.bodyFlush]}>
        {status === "loading" ? (
          <Spinner label="Comprobando tu sesión…" padded />
        ) : (
          <LoginCard title="Entra con VerificASO para publicar" />
        )}
      </View>
    );
  }

  return (
    <View style={[styles.body, flush && styles.bodyFlush]}>
      <Card title="Reciclaje">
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

      <Card title="Fotos">
        <Text style={styles.note}>
          {editing
            ? "Puedes quitar fotos actuales o añadir nuevas (1-4)."
            : "Hasta 4 fotos."}
        </Text>

        {photos.length > 0 ? (
          <View style={styles.photoRow}>
            {photos.map((photo, index) => (
              <View
                key={
                  photo.kind === "existing"
                    ? `existing-${photo.id}`
                    : photo.prepared.uri
                }
                style={styles.photoSlot}
              >
                <Image
                  accessibilityIgnoresInvertColors
                  accessibilityLabel={`Foto ${index + 1}`}
                  resizeMode="cover"
                  source={{
                    uri:
                      photo.kind === "existing"
                        ? photo.uri
                        : photo.prepared.uri,
                  }}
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
            disabled={picking || submitting || photos.length >= 4}
            icon={
              <MaterialIcons
                color={colors.gris5}
                name="photo-camera"
                size={20}
              />
            }
            label="Hacer foto"
            loading={picking}
            onPress={() => {
              void pick("camera");
            }}
            style={styles.flex}
            variant="ghost"
          />
          <Button
            disabled={picking || submitting || photos.length >= 4}
            icon={
              <MaterialIcons
                color={colors.gris5}
                name="photo-library"
                size={20}
              />
            }
            label="Elegir archivo"
            onPress={() => {
              void pick("library");
            }}
            style={styles.flex}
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
        label={editing ? "Actualizar" : "Publicar"}
        loading={submitting}
        onPress={() => {
          void submit();
        }}
      />
      {editing ? (
        <Button
          disabled={submitting}
          label="Cancelar"
          onPress={() => {
            if (router.canGoBack()) router.back();
            else if (editItem)
              router.replace({
                pathname: "/item/[id]",
                params: { id: editItem.id },
              });
          }}
          variant="ghost"
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  body: {
    paddingHorizontal: space.md,
    paddingTop: space.sm,
    paddingBottom: space.xl,
    gap: space.md,
  },
  bodyFlush: {
    paddingHorizontal: 0,
    paddingTop: 0,
    paddingBottom: space.sm,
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
    borderRadius: 8,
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
