import React from 'react';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { SWRConfig } from 'swr';
import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { useOpenmrsPagination } from '@openmrs/esm-framework';
import { fetchAllMetadataItems, useMetadataItems, useMetadataItemsByUuid } from '../../items/items.resource';
import type * as itemsResource from '../../items/items.resource';
import type { MetadataItem } from '../../types';
import SelectDomainItemsModal from './select-domain-items.modal';

vi.mock('../../items/items.resource', () => ({
  fetchAllMetadataItems: vi.fn(),
  useMetadataItems: vi.fn(),
  useMetadataItemsByUuid: vi.fn(),
}));

const { useMetadataItems: actualUseMetadataItems } =
  await vi.importActual<typeof itemsResource>('../../items/items.resource');

const mockUseMetadataItems = useMetadataItems as Mock;
const mockUseMetadataItemsByUuid = useMetadataItemsByUuid as Mock;
const mockFetchAllMetadataItems = vi.mocked(fetchAllMetadataItems);
const mockUseOpenmrsPagination = useOpenmrsPagination as Mock;
const realUseOpenmrsPagination = mockUseOpenmrsPagination.getMockImplementation();
const mockCloseModal = vi.fn();
const mockOnApply = vi.fn();

const item = (uuid: string, display: string, retired = false): MetadataItem => ({
  uuid,
  display,
  domain: 'ATTRIBUTE_TYPES',
  retired,
});

const punctuality = item('uuid-1', 'Punctuality');
const insuranceScheme = item('uuid-2', 'Insurance Scheme');
const paymentMethod = item('uuid-3', 'Payment Method', true);

function mockItems(items: Array<MetadataItem>, overrides = {}) {
  mockUseMetadataItems.mockReturnValue({
    items,
    totalCount: items.length,
    currentPage: 1,
    goTo: vi.fn(),
    isLoading: false,
    error: undefined,
    ...overrides,
  });
}

/**
 * Backs the real `useMetadataItems` and pagination hook with a fake server holding the given items,
 * so paging, searching and resizing pages behave as they do against the backend.
 */
function serveItems(items: Array<MetadataItem>) {
  const fetchItems = async (url: string) => {
    const searchParams = new URL(url, window.location.href).searchParams;
    const searchTerm = (searchParams.get('q') ?? '').toLowerCase();
    const startIndex = Number(searchParams.get('startIndex'));
    const limit = Number(searchParams.get('limit'));
    const matchingItems = items.filter((item) => item.display.toLowerCase().includes(searchTerm));
    return {
      data: {
        results: matchingItems.slice(startIndex, startIndex + limit),
        totalCount: matchingItems.length,
        links: [],
      },
    };
  };
  mockUseMetadataItems.mockImplementation(actualUseMetadataItems);
  mockUseOpenmrsPagination.mockImplementation((url, pageSize, options) =>
    realUseOpenmrsPagination(url, pageSize, { ...options, fetcher: fetchItems }),
  );
}

function renderModal(
  initiallySelectedItems: Array<MetadataItem> = [],
  unresolvedItemUuids?: Array<string>,
  initialTab?: 'all' | 'selected',
) {
  return render(
    <SelectDomainItemsModal
      closeModal={mockCloseModal}
      domain="ATTRIBUTE_TYPES"
      packageFormTitle="New package"
      initiallySelectedItems={initiallySelectedItems}
      unresolvedItemUuids={unresolvedItemUuids}
      initialTab={initialTab}
      onApply={mockOnApply}
    />,
    { wrapper: ({ children }) => <SWRConfig value={{ provider: () => new Map() }}>{children}</SWRConfig> },
  );
}

describe('SelectDomainItemsModal', () => {
  beforeEach(() => {
    mockItems([punctuality, insuranceScheme, paymentMethod]);
    mockUseMetadataItemsByUuid.mockReturnValue({ itemsByUuid: undefined, failedUuids: new Set() });
  });

  it('renders the header, the items and a retired tag for retired rows', () => {
    renderModal();

    expect(screen.getByText('New package · Attribute types')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Select attribute types' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Punctuality' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Insurance Scheme' })).toBeInTheDocument();
    expect(screen.getByText('Retired')).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'All (3)' })).toBeInTheDocument();
  });

  it('applies "include all" when nothing is selected', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole('button', { name: 'Include all attribute types' }));

    expect(mockOnApply).toHaveBeenCalledWith([]);
    expect(mockCloseModal).toHaveBeenCalled();
  });

  it('says "include all" covers more than the matches while searching with nothing selected', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.type(screen.getByRole('searchbox'), 'insurance');

    expect(screen.getByRole('button', { name: 'Include all attribute types, not just matches' })).toBeInTheDocument();
  });

  it('applies the selected items', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole('checkbox', { name: 'Punctuality' }));
    await user.click(screen.getByRole('checkbox', { name: 'Insurance Scheme' }));
    expect(screen.getByText(/2 selected across all pages/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Include 2 selected' }));

    expect(mockOnApply).toHaveBeenCalledWith([punctuality, insuranceScheme]);
  });

  it('keeps the selection when the search results change', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole('checkbox', { name: 'Punctuality' }));

    mockItems([insuranceScheme]);
    await user.type(screen.getByRole('searchbox'), 'insurance');

    expect(screen.queryByRole('checkbox', { name: 'Punctuality' })).not.toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Selected (1)' })).toBeInTheDocument();
    expect(mockUseMetadataItems).toHaveBeenLastCalledWith('ATTRIBUTE_TYPES', 'insurance', false, 8);
  });

  it('selects and clears every row on the page from the header checkbox', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole('checkbox', { name: 'Select all on this page' }));
    expect(screen.getByRole('tab', { name: 'Selected (3)' })).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Select all on this page' }));
    expect(screen.getByRole('tab', { name: 'Selected (0)' })).toBeInTheDocument();
  });

  it('starts from the initial selection and lists it in the selected view', async () => {
    const user = userEvent.setup();
    renderModal([paymentMethod]);

    await user.click(screen.getByRole('tab', { name: 'Selected (1)' }));

    expect(screen.getByRole('checkbox', { name: 'Payment Method' })).toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'Punctuality' })).not.toBeInTheDocument();
  });

  it('replaces a uuid placeholder in the selection with the real item once it loads', async () => {
    const user = userEvent.setup();
    const punctualityPlaceholder = item('uuid-1', 'uuid-1');
    mockItems([]);
    const { rerender } = renderModal([punctualityPlaceholder]);

    mockItems([punctuality, insuranceScheme]);
    rerender(
      <SelectDomainItemsModal
        closeModal={mockCloseModal}
        domain="ATTRIBUTE_TYPES"
        packageFormTitle="New package"
        initiallySelectedItems={[punctualityPlaceholder]}
        onApply={mockOnApply}
      />,
    );
    await user.click(screen.getByRole('tab', { name: 'Selected (1)' }));

    expect(screen.getByRole('checkbox', { name: 'Punctuality' })).toBeChecked();
    expect(screen.queryByRole('checkbox', { name: 'uuid-1' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Include 1 selected' }));
    expect(mockOnApply).toHaveBeenCalledWith([punctuality]);
  });

  describe('looking up uuid placeholders on the Selected tab', () => {
    const placeholder = (uuid: string) => item(uuid, uuid);

    it('looks up only the placeholders on the current page, and only while the tab is open', async () => {
      const user = userEvent.setup();
      const placeholders = Array.from({ length: 10 }, (_, index) => placeholder(`hidden-${index + 1}`));
      renderModal(
        [punctuality, ...placeholders],
        placeholders.map((item) => item.uuid),
      );

      expect(mockUseMetadataItemsByUuid).toHaveBeenLastCalledWith('ATTRIBUTE_TYPES', []);

      await user.click(screen.getByRole('tab', { name: 'Selected (11)' }));

      // Page one holds punctuality and the first seven placeholders.
      expect(mockUseMetadataItemsByUuid).toHaveBeenLastCalledWith(
        'ATTRIBUTE_TYPES',
        placeholders.slice(0, 7).map((item) => item.uuid),
      );
    });

    it('shows the looked-up names and retired tags, flags unavailable items and applies the real items', async () => {
      const user = userEvent.setup();
      mockUseMetadataItemsByUuid.mockImplementation((_domain: string, uuids: Array<string>) => ({
        itemsByUuid: uuids.length
          ? new Map<string, MetadataItem | null>([
              [paymentMethod.uuid, paymentMethod],
              ['deleted-uuid', null],
            ])
          : undefined,
        failedUuids: new Set(),
      }));
      mockItems([]);
      renderModal([placeholder(paymentMethod.uuid), placeholder('deleted-uuid')], [paymentMethod.uuid, 'deleted-uuid']);

      await user.click(screen.getByRole('tab', { name: 'Selected (2)' }));

      expect(screen.getByRole('checkbox', { name: 'Payment Method' })).toBeChecked();
      expect(screen.getByText('Retired')).toBeInTheDocument();
      expect(screen.getByRole('checkbox', { name: 'deleted-uuid' })).toBeChecked();
      expect(screen.getByText('Unavailable')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Include 2 selected' }));
      expect(mockOnApply).toHaveBeenCalledWith([paymentMethod, placeholder('deleted-uuid')]);
    });

    describe('while searching', () => {
      // 12 saved items make 2 pages at the default page size of 8.
      const savedItems = Array.from({ length: 12 }, (_, index) =>
        item(`saved-${index + 1}`, `Attribute ${String(index + 1).padStart(2, '0')}`),
      );
      const savedItemsByUuid = new Map(savedItems.map((savedItem) => [savedItem.uuid, savedItem]));

      function renderModalWithPlaceholders() {
        mockItems([]);
        return renderModal(
          savedItems.map((savedItem) => placeholder(savedItem.uuid)),
          savedItems.map((savedItem) => savedItem.uuid),
        );
      }

      it('looks up the placeholders on every page so the search matches their names', async () => {
        const user = userEvent.setup();
        mockUseMetadataItemsByUuid.mockImplementation((_domain: string, uuids: Array<string>) => ({
          itemsByUuid: uuids.length ? new Map(uuids.map((uuid) => [uuid, savedItemsByUuid.get(uuid)])) : undefined,
          failedUuids: new Set(),
          isLoading: false,
        }));
        renderModalWithPlaceholders();

        await user.click(screen.getByRole('tab', { name: 'Selected (12)' }));
        expect(mockUseMetadataItemsByUuid).toHaveBeenCalledWith(
          'ATTRIBUTE_TYPES',
          savedItems.slice(0, 8).map((savedItem) => savedItem.uuid),
        );

        // Matches Attribute 10, 11 and 12, which are placeholders on the unopened page two.
        await user.type(screen.getByRole('searchbox'), 'Attribute 1');

        expect(await screen.findByRole('checkbox', { name: 'Attribute 10' })).toBeInTheDocument();
        expect(screen.getByRole('checkbox', { name: 'Attribute 11' })).toBeInTheDocument();
        expect(screen.getByRole('checkbox', { name: 'Attribute 12' })).toBeInTheDocument();
        expect(screen.getByText(/1–3 of 3 items/)).toBeInTheDocument();
      });

      it('shows a skeleton while the placeholders are looked up', async () => {
        const user = userEvent.setup();
        mockUseMetadataItemsByUuid.mockImplementation((_domain: string, uuids: Array<string>) => ({
          itemsByUuid: undefined,
          failedUuids: new Set(),
          isLoading: uuids.length > 0,
        }));
        renderModalWithPlaceholders();

        await user.click(screen.getByRole('tab', { name: 'Selected (12)' }));
        expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();

        await user.type(screen.getByRole('searchbox'), 'Attribute 1');

        expect(await screen.findByRole('progressbar')).toBeInTheDocument();
      });
    });
  });

  it('clears the selection', async () => {
    const user = userEvent.setup();
    renderModal([punctuality, insuranceScheme]);

    await user.click(screen.getByRole('button', { name: 'Clear selection' }));

    expect(screen.getByRole('tab', { name: 'Selected (0)' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Include all attribute types' })).toBeInTheDocument();
  });

  it('opens on the Selected tab when asked to', () => {
    renderModal([paymentMethod], undefined, 'selected');

    expect(screen.getByRole('tab', { name: 'Selected (1)' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('checkbox', { name: 'Payment Method' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: 'Punctuality' })).not.toBeInTheDocument();
  });

  describe('when a search on the Selected tab matches nothing', () => {
    it('says nothing matches if there is a selection', async () => {
      const user = userEvent.setup();
      renderModal([punctuality], undefined, 'selected');

      await user.type(screen.getByRole('searchbox'), 'zzz');

      expect(await screen.findByText('No attribute types match your search')).toBeInTheDocument();
      expect(screen.queryByText('Nothing selected yet')).not.toBeInTheDocument();
    });

    it('says nothing is selected if the selection is empty', async () => {
      const user = userEvent.setup();
      renderModal([], undefined, 'selected');

      await user.type(screen.getByRole('searchbox'), 'zzz');

      expect(screen.getByText('Nothing selected yet')).toBeInTheDocument();
    });
  });

  it('disables "Include retired" on the Selected tab, where it does not apply', async () => {
    const user = userEvent.setup();
    renderModal([paymentMethod]);

    expect(screen.getByRole('switch', { name: 'Include retired' })).toBeEnabled();

    await user.click(screen.getByRole('tab', { name: 'Selected (1)' }));

    expect(screen.getByRole('switch', { name: 'Include retired' })).toBeDisabled();
  });

  it('requests retired rows when "Include retired" is toggled on', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole('switch', { name: 'Include retired' }));

    expect(mockUseMetadataItems).toHaveBeenLastCalledWith('ATTRIBUTE_TYPES', '', true, 8);
  });

  it('shows a skeleton instead of the previous rows while a new search or retired toggle loads', () => {
    // keepPreviousData still hands back the last page's rows while the new request is in flight.
    mockItems([punctuality, insuranceScheme], { isLoading: true });
    renderModal();

    expect(screen.queryByRole('checkbox', { name: 'Punctuality' })).not.toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
  });

  it('shows an error when the items request fails', () => {
    mockItems([], { error: new Error('Privilege required: Get Concepts') });
    renderModal();

    expect(screen.getByText('Error loading attribute types')).toBeInTheDocument();
    expect(screen.getByText('Privilege required: Get Concepts')).toBeInTheDocument();
  });

  describe('across pages', () => {
    // 20 items make 3 pages at the default page size of 8.
    const attributeTypes = Array.from({ length: 20 }, (_, index) =>
      item(`uuid-attribute-${index + 1}`, `Attribute ${String(index + 1).padStart(2, '0')}`),
    );
    const [, attribute02, , , , , , , attribute09] = attributeTypes;

    beforeEach(() => {
      serveItems(attributeTypes);
    });

    it('keeps the selection from every page and applies all of it', async () => {
      const user = userEvent.setup();
      renderModal();

      await user.click(await screen.findByRole('checkbox', { name: 'Attribute 01' }));
      await user.click(screen.getByRole('checkbox', { name: 'Attribute 02' }));

      await user.click(screen.getByRole('button', { name: 'Next page' }));
      await user.click(await screen.findByRole('checkbox', { name: 'Attribute 09' }));
      expect(screen.getByRole('tab', { name: 'Selected (3)' })).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Previous page' }));
      expect(await screen.findByRole('checkbox', { name: 'Attribute 01' })).toBeChecked();
      expect(screen.getByRole('checkbox', { name: 'Attribute 02' })).toBeChecked();
      await user.click(screen.getByRole('checkbox', { name: 'Attribute 01' }));

      await user.click(screen.getByRole('button', { name: 'Include 2 selected' }));

      expect(mockOnApply).toHaveBeenCalledWith([attribute02, attribute09]);
    });

    describe('selecting every search match', () => {
      // Attribute 10 to 19 match, which take 2 pages.
      const matchingAttributeTypes = attributeTypes.slice(9, 19);

      it('offers it once a match is selected and selects the matches on every page', async () => {
        mockFetchAllMetadataItems.mockResolvedValue(matchingAttributeTypes);
        const user = userEvent.setup();
        renderModal();

        await user.click(await screen.findByRole('checkbox', { name: 'Attribute 01' }));
        expect(screen.queryByRole('button', { name: /Select all \(/ })).not.toBeInTheDocument();

        await user.type(screen.getByRole('searchbox'), 'Attribute 1');
        await user.click(await screen.findByRole('checkbox', { name: 'Select all on this page' }));
        expect(screen.getByText('9 selected')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Select all (10)' }));

        expect(mockFetchAllMetadataItems).toHaveBeenCalledWith('ATTRIBUTE_TYPES', 'Attribute 1', false);
        expect(await screen.findByRole('tab', { name: 'Selected (11)' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Select all (10)' })).not.toBeInTheDocument();
      });

      it('stops offering it once every match is selected page by page', async () => {
        const user = userEvent.setup();
        renderModal();

        await user.type(await screen.findByRole('searchbox'), 'Attribute 1');
        await user.click(await screen.findByRole('checkbox', { name: 'Select all on this page' }));
        expect(screen.getByRole('button', { name: 'Select all (10)' })).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Next page' }));
        await user.click(await screen.findByRole('checkbox', { name: 'Select all on this page' }));

        expect(screen.getByRole('tab', { name: 'Selected (10)' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Select all (10)' })).not.toBeInTheDocument();
        expect(mockFetchAllMetadataItems).not.toHaveBeenCalled();
      });

      it('shows an error when the matches fail to load', async () => {
        mockFetchAllMetadataItems.mockRejectedValue(new Error('Server error'));
        const user = userEvent.setup();
        renderModal();

        await user.type(await screen.findByRole('searchbox'), 'Attribute 1');
        await user.click(await screen.findByRole('checkbox', { name: 'Attribute 10' }));
        await user.click(screen.getByRole('button', { name: 'Select all (10)' }));

        expect(await screen.findByText('Error selecting all matching attribute types')).toBeInTheDocument();
        expect(screen.getByRole('tab', { name: 'Selected (1)' })).toBeInTheDocument();
      });

      describe('while the matches are loading', () => {
        let resolveMatches: (items: Array<MetadataItem>) => void;

        beforeEach(() => {
          mockFetchAllMetadataItems.mockReturnValue(new Promise((resolve) => (resolveMatches = resolve)));
        });

        async function startSelectingAllMatches(user: ReturnType<typeof userEvent.setup>) {
          await user.type(await screen.findByRole('searchbox'), 'Attribute 1');
          await user.click(await screen.findByRole('checkbox', { name: 'Attribute 10' }));
          await user.click(screen.getByRole('button', { name: 'Select all (10)' }));
          expect(screen.getByRole('button', { name: 'Selecting all (10)…' })).toBeInTheDocument();
        }

        it('disables applying until they arrive', async () => {
          const user = userEvent.setup();
          renderModal();

          await startSelectingAllMatches(user);
          expect(screen.getByRole('button', { name: 'Include 1 selected' })).toBeDisabled();

          resolveMatches(matchingAttributeTypes);
          await user.click(await screen.findByRole('button', { name: 'Include 10 selected' }));

          expect(mockOnApply).toHaveBeenCalledWith(matchingAttributeTypes);
        });

        it('ignores them once the selection is cleared', async () => {
          const user = userEvent.setup();
          renderModal();

          await startSelectingAllMatches(user);
          await user.click(screen.getAllByRole('button', { name: 'Clear selection' })[0]);
          expect(screen.getByRole('button', { name: /Include all attribute types/ })).toBeEnabled();

          await act(async () => resolveMatches(matchingAttributeTypes));

          expect(screen.getByRole('tab', { name: 'Selected (0)' })).toBeInTheDocument();
          expect(screen.getByRole('checkbox', { name: 'Attribute 10' })).not.toBeChecked();
        });

        it('ignores them once a match is deselected', async () => {
          const user = userEvent.setup();
          renderModal();

          await startSelectingAllMatches(user);
          await user.click(screen.getByRole('checkbox', { name: 'Attribute 10' }));
          expect(screen.getByRole('button', { name: 'Include all attribute types, not just matches' })).toBeEnabled();

          await act(async () => resolveMatches(matchingAttributeTypes));

          expect(screen.getByRole('tab', { name: 'Selected (0)' })).toBeInTheDocument();
          expect(screen.getByRole('checkbox', { name: 'Attribute 10' })).not.toBeChecked();
        });

        it('ignores them once the search changes', async () => {
          const user = userEvent.setup();
          renderModal();

          await startSelectingAllMatches(user);
          await user.type(screen.getByRole('searchbox'), '0');

          await act(async () => resolveMatches(matchingAttributeTypes));

          expect(await screen.findByRole('tab', { name: 'Selected (1)' })).toBeInTheDocument();
        });

        it('ignores them once "Include retired" is toggled', async () => {
          const user = userEvent.setup();
          renderModal();

          await startSelectingAllMatches(user);
          await user.click(screen.getByRole('switch', { name: 'Include retired' }));

          await act(async () => resolveMatches(matchingAttributeTypes));

          expect(await screen.findByRole('tab', { name: 'Selected (1)' })).toBeInTheDocument();
        });
      });
    });

    it.each(['all', 'selected'])(
      'shows a page that exists when a search from a later page of the %s view leaves fewer pages',
      async (tabName) => {
        const user = userEvent.setup();
        renderModal(attributeTypes);
        if (tabName === 'selected') {
          await user.click(screen.getByRole('tab', { name: 'Selected (20)' }));
        }

        await user.click(await screen.findByRole('button', { name: 'Next page' }));
        await user.click(screen.getByRole('button', { name: 'Next page' }));
        expect(await screen.findByRole('checkbox', { name: 'Attribute 20' })).toBeInTheDocument();

        // Matches Attribute 02, 12 and 20, which fit on 1 page.
        await user.type(screen.getByRole('searchbox'), '2');

        expect(await screen.findByRole('checkbox', { name: 'Attribute 02' })).toBeInTheDocument();
        expect(screen.getByRole('checkbox', { name: 'Attribute 12' })).toBeInTheDocument();
        expect(screen.getByRole('checkbox', { name: 'Attribute 20' })).toBeInTheDocument();
        expect(screen.getByText(/1–3 of 3 items/)).toBeInTheDocument();
      },
    );

    it.each(['all', 'selected'])(
      'shows a page that exists when the page size grows from a later page of the %s view',
      async (tabName) => {
        const user = userEvent.setup();
        renderModal(attributeTypes);
        if (tabName === 'selected') {
          await user.click(screen.getByRole('tab', { name: 'Selected (20)' }));
        }

        await user.click(await screen.findByRole('button', { name: 'Next page' }));
        await user.click(screen.getByRole('button', { name: 'Next page' }));
        expect(await screen.findByRole('checkbox', { name: 'Attribute 20' })).toBeInTheDocument();

        await user.selectOptions(screen.getByRole('combobox', { name: /items per page/i }), '50');

        expect(await screen.findByRole('checkbox', { name: 'Attribute 01' })).toBeInTheDocument();
        expect(screen.getByRole('checkbox', { name: 'Attribute 20' })).toBeInTheDocument();
        expect(screen.getByText(/1–20 of 20 items/)).toBeInTheDocument();
      },
    );
  });

  it('does not apply anything when cancelled', async () => {
    const user = userEvent.setup();
    renderModal();

    await user.click(screen.getByRole('checkbox', { name: 'Punctuality' }));
    await user.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(mockOnApply).not.toHaveBeenCalled();
    expect(mockCloseModal).toHaveBeenCalled();
  });
});
