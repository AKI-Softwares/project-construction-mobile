import React from 'react';
import { render } from '@testing-library/react-native';
import { PhotoGrid } from '../../src/components/visits/PhotoGrid';

jest.mock('expo-image-picker', () => ({}));
jest.mock('../../src/lib/compressImage', () => ({ compressImage: jest.fn() }));
jest.mock('../../src/hooks/useTheme', () => ({
  useTheme: () => ({ colors: new Proxy({}, { get: () => '#000' }) }),
}));

const existing = [{ id: 1, url: 'https://x/1.jpg' }];
const local = [{ uri: 'file:///a.jpg' }];

function renderGrid(allow?: boolean) {
  return render(
    <PhotoGrid
      local={local}
      existing={existing}
      onAdd={jest.fn()}
      onRemoveLocal={jest.fn()}
      onRemoveExisting={jest.fn()}
      {...(allow === undefined ? {} : { allowRemoveExisting: allow })}
    />,
  );
}

describe('PhotoGrid allowRemoveExisting', () => {
  it('mostra o X em existentes por padrao (1 existente + 1 local)', () => {
    expect(renderGrid().getAllByText('✕')).toHaveLength(2);
  });

  it('esconde o X dos existentes quando false, mantendo o dos locais', () => {
    expect(renderGrid(false).getAllByText('✕')).toHaveLength(1);
  });
});
