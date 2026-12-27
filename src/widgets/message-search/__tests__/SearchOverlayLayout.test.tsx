import React from 'react';
import { BackHandler, Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { MainTabsProvider } from '../../../shared/navigation';
import { SearchOverlayLayout } from '../SearchOverlayLayout';

describe('Android back while searching messages', () => {
  afterEach(() => jest.restoreAllMocks());

  function renderSearch(activeIndex = 0) {
    const onClose = jest.fn();
    const remove = jest.fn();
    const subscribe = jest.spyOn(BackHandler, 'addEventListener').mockReturnValue({ remove });
    const screen = render(
      <MainTabsProvider activeIndex={activeIndex}>
        <SearchOverlayLayout value="note" onChangeText={jest.fn()} placeholder="Search" onClose={onClose}>
          <Text>note</Text>
        </SearchOverlayLayout>
      </MainTabsProvider>,
    );
    return { screen, subscribe, onClose, remove };
  }

  it('closes the visible search and consumes Back before the navigator', () => {
    const { screen, subscribe, onClose, remove } = renderSearch();
    const handler = subscribe.mock.calls.find(([event]) => event === 'hardwareBackPress')?.[1];
    expect(handler?.()).toBe(true);
    expect(onClose).toHaveBeenCalledTimes(1);
    screen.unmount();
    expect(remove).toHaveBeenCalledTimes(1);
  });

  it('leaves Back to the active tab when the chat tab is hidden', () => {
    const { subscribe } = renderSearch(2);
    expect(subscribe).not.toHaveBeenCalled();
  });
});
