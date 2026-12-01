import { memo } from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { Button } from '@/components/ui';
import { PhotoGrid } from './PhotoGrid';
import type { LocalPhoto } from '@/types/nc.types';
import type { Photo } from '@/types/visit.types';

interface Props {
  localPhotos: LocalPhoto[];
  existingPhotos: Photo[];
  canConfirm: boolean;
  isSaving: boolean;
  errorMessage?: string | null;
  onAdd: (photo: LocalPhoto) => void;
  onRemoveLocal: (index: number) => void;
  onConfirm: () => void;
}

const noop = () => undefined;

export const RevisitPhotoStep = memo(function RevisitPhotoStep({
  localPhotos,
  existingPhotos,
  canConfirm,
  isSaving,
  errorMessage,
  onAdd,
  onRemoveLocal,
  onConfirm,
}: Props) {
  const { colors } = useTheme();

  return (
    <View style={{ marginTop: 12 }}>
      <Text
        style={{
          color: colors.t3,
          fontSize: 9,
          fontFamily: 'IBMPlexMono_600SemiBold',
          letterSpacing: 1.08,
          textTransform: 'uppercase',
          marginBottom: 6,
        }}
      >
        FOTOS DA REVISITA
      </Text>
      <Text
        style={{
          color: colors.t3,
          fontSize: 12,
          fontFamily: 'IBMPlexSans_400Regular',
          marginBottom: 10,
        }}
      >
        Adicione ao menos 1 foto para confirmar que o item está conforme.
      </Text>
      <PhotoGrid
        local={localPhotos}
        existing={existingPhotos}
        onAdd={onAdd}
        onRemoveLocal={onRemoveLocal}
        onRemoveExisting={noop}
        disabled={isSaving}
        allowRemoveExisting={false}
      />
      {errorMessage != null && (
        <Text
          style={{
            color: colors.nc,
            fontSize: 12,
            fontFamily: 'IBMPlexSans_400Regular',
            marginTop: 12,
            textAlign: 'center',
          }}
        >
          {errorMessage}
        </Text>
      )}
      <View style={{ marginTop: 20 }}>
        <Button
          label="CONFIRMAR CONFORME"
          onPress={onConfirm}
          loading={isSaving}
          disabled={!canConfirm}
          fullWidth
        />
      </View>
    </View>
  );
});
