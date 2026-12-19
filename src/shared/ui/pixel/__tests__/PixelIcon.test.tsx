import React from 'react';
import { Path } from 'react-native-svg';
import { render } from '@testing-library/react-native';
import { PixelIcon } from '../PixelIcon';

describe('PixelIcon', () => {
  it('should render all custom paths for a custom icon', () => {
    const { UNSAFE_getAllByType } = render(
      <PixelIcon name="checkbox-checked" color="#000" size={16} />,
    );
    expect(UNSAFE_getAllByType(Path)).toHaveLength(2);
  });

  it('should render an icon from the Streamline Pixel set', () => {
    const { UNSAFE_getAllByType } = render(
      <PixelIcon name="interface-essential-link" color="#000" size={16} />,
    );
    expect(UNSAFE_getAllByType(Path).length).toBeGreaterThan(0);
  });
});
