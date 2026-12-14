import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  ContentSwitcher,
  DataTableSkeleton,
  InlineNotification,
  ModalBody,
  ModalFooter,
  ModalHeader,
  Pagination,
  Search,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableBatchActions,
  TableSelectAll,
  TableSelectRow,
  TableToolbar,
  Tag,
  Toggle,
} from '@carbon/react';
import { useDebounce } from '@openmrs/esm-framework';
import { formatDomainLabel } from '../../domain-lookups/domain-lookups.resource';
import { fetchAllMetadataItems, useMetadataItems, useMetadataItemsByUuid } from '../../items/items.resource';
import type { MetadataDomain, MetadataItem } from '../../types';
import styles from './select-domain-items.modal.scss';

interface SelectDomainItemsModalProps {
  closeModal: () => void;
  domain: MetadataDomain;
  packageFormTitle: string;
  initiallySelectedItems: Array<MetadataItem>;
  // Uuids of initially selected items the caller has no details for; those items are uuid placeholders.
  unresolvedItemUuids?: Array<string>;
  initialTab?: TabName;
  onApply: (selectedItems: Array<MetadataItem>) => void;
}

export type TabName = 'all' | 'selected';

const pageSizeOptions = [8, 20, 50];

const noUnresolvedItemUuids: Array<string> = [];

const SelectDomainItemsModal: React.FC<SelectDomainItemsModalProps> = ({
  closeModal,
  domain,
  packageFormTitle,
  initiallySelectedItems,
  unresolvedItemUuids = noUnresolvedItemUuids,
  initialTab = 'all',
  onApply,
}) => {
  const { t } = useTranslation();
  const domainLabel = formatDomainLabel(domain);
  const lowercaseDomainLabel = domainLabel.toLowerCase();

  const [activeTabName, setActiveTabName] = useState<TabName>(initialTab);
  const [searchTerm, setSearchTerm] = useState('');
  const [includeRetired, setIncludeRetired] = useState(false);
  const [pageSize, setPageSize] = useState(pageSizeOptions[0]);
  const trimmedSearchTerm = searchTerm.trim();
  const debouncedSearchTerm = useDebounce(trimmedSearchTerm);

  const { selectedItems, selectedItemCount, isItemSelected, setItemsSelected, clearSelection, refreshSelectedItems } =
    useItemSelection(initiallySelectedItems);

  const {
    items: searchResults,
    totalCount: searchResultCount,
    currentPage: allTabPage,
    goTo: goToAllTabPage,
    isLoading: isLoadingSearchResults,
    error: searchError,
  } = useMetadataItems(domain, debouncedSearchTerm, includeRetired, pageSize);

  useEffect(() => {
    refreshSelectedItems(searchResults);
  }, [refreshSelectedItems, searchResults]);

  const allTab = {
    itemsOnPage: searchResults,
    page: allTabPage,
    totalItemCount: Number.isNaN(searchResultCount) ? 0 : searchResultCount,
    goToPage: goToAllTabPage,
  };

  const [requestedSelectedTabPage, setRequestedSelectedTabPage] = useState(1);
  const selectedItemsMatchingSearch = useMemo(() => {
    const lowercaseSearchTerm = debouncedSearchTerm.toLowerCase();
    return selectedItems.filter((item) => item.display.toLowerCase().includes(lowercaseSearchTerm));
  }, [selectedItems, debouncedSearchTerm]);

  const selectedTabPageCount = Math.max(1, Math.ceil(selectedItemsMatchingSearch.length / pageSize));
  const selectedTabPage = Math.min(requestedSelectedTabPage, selectedTabPageCount);

  const selectedTabItemsOnPage = useMemo(
    () => selectedItemsMatchingSearch.slice((selectedTabPage - 1) * pageSize, selectedTabPage * pageSize),
    [selectedItemsMatchingSearch, selectedTabPage, pageSize],
  );
  const selectedTab = {
    itemsOnPage: selectedTabItemsOnPage,
    page: selectedTabPage,
    totalItemCount: selectedItemsMatchingSearch.length,
    goToPage: setRequestedSelectedTabPage,
  };

  // A search has to see every placeholder's name to match it, not just the ones on the current page.
  const itemsToLookUp =
    activeTabName !== 'selected' ? noItems : debouncedSearchTerm ? selectedItems : selectedTabItemsOnPage;
  const { isItemUnavailable, isLookingUpItems } = usePlaceholderItemLookup(
    domain,
    unresolvedItemUuids,
    itemsToLookUp,
    refreshSelectedItems,
  );

  const isAllTabActive = activeTabName === 'all';
  const activeTab = isAllTabActive ? allTab : selectedTab;

  const isWaitingForSearchToStart = trimmedSearchTerm !== debouncedSearchTerm;
  const isAllTabLoading = isLoadingSearchResults || isWaitingForSearchToStart;
  const isSelectedTabLoading = Boolean(debouncedSearchTerm) && isLookingUpItems;

  const [isSelectingAllMatches, setIsSelectingAllMatches] = useState(false);
  const [selectAllMatchesError, setSelectAllMatchesError] = useState<Error>(null);
  const searchKey = `${debouncedSearchTerm}|${includeRetired}`;

  // The matches of the current search seen so far, from the pages shown and from "Select all", so the
  // matches count as all selected once each one has been seen and selected, whichever page it was on.
  const [knownMatches, setKnownMatches] = useState<{ searchKey: string; itemsByUuid: Map<string, MetadataItem> }>(null);
  const addKnownMatches = useCallback(
    (items: Array<MetadataItem>) =>
      setKnownMatches((previousMatches) => {
        const isSameSearch = previousMatches?.searchKey === searchKey;
        if (isSameSearch && items.every((item) => previousMatches.itemsByUuid.has(item.uuid))) {
          return previousMatches;
        }
        const itemsByUuid = new Map(isSameSearch ? previousMatches.itemsByUuid : []);
        items.forEach((item) => itemsByUuid.set(item.uuid, item));
        return { searchKey, itemsByUuid };
      }),
    [searchKey],
  );

  useEffect(() => {
    // While a new search loads, the previous search's rows are still handed back.
    if (!isLoadingSearchResults) {
      addKnownMatches(searchResults);
    }
  }, [addKnownMatches, isLoadingSearchResults, searchResults]);

  // The header checkbox only reaches the current page, so a search offers to select every match across its pages.
  const shouldShowBatchActions =
    isAllTabActive && Boolean(debouncedSearchTerm) && !isAllTabLoading && allTab.itemsOnPage.some(isItemSelected);
  const areAllMatchesSelected =
    knownMatches?.searchKey === searchKey &&
    knownMatches.itemsByUuid.size >= allTab.totalItemCount &&
    Array.from(knownMatches.itemsByUuid.values()).every(isItemSelected);

  // Identifies the latest select-all request, so a response that arrives after the user changed the search
  // or the selection is ignored instead of undoing that change.
  const selectAllRequestIdRef = useRef(0);

  const cancelSelectingAllMatches = useCallback(() => {
    selectAllRequestIdRef.current++;
    setIsSelectingAllMatches(false);
  }, []);

  useEffect(() => {
    cancelSelectingAllMatches();
  }, [cancelSelectingAllMatches, trimmedSearchTerm, includeRetired]);

  const selectAllMatches = async () => {
    if (isSelectingAllMatches) {
      return;
    }
    const requestId = ++selectAllRequestIdRef.current;
    setIsSelectingAllMatches(true);
    setSelectAllMatchesError(null);
    try {
      const matches = await fetchAllMetadataItems(domain, debouncedSearchTerm, includeRetired);
      if (requestId === selectAllRequestIdRef.current) {
        setItemsSelected(matches, true);
        addKnownMatches(matches);
      }
    } catch (error) {
      if (requestId === selectAllRequestIdRef.current) {
        setSelectAllMatchesError(error);
      }
    } finally {
      if (requestId === selectAllRequestIdRef.current) {
        setIsSelectingAllMatches(false);
      }
    }
  };

  const handleClearSelection = () => {
    cancelSelectingAllMatches();
    clearSelection();
  };

  const handleItemsSelectedChange = (items: Array<MetadataItem>, isSelected: boolean) => {
    if (!isSelected) {
      cancelSelectingAllMatches();
    }
    setItemsSelected(items, isSelected);
  };

  const translateBatchActions = (id: string, { totalSelected = 0, totalCount = 0 } = {}) => {
    switch (id) {
      case 'carbon.table.batch.cancel':
        return t('clearSelection', 'Clear selection');
      case 'carbon.table.batch.selectAll':
        return isSelectingAllMatches
          ? t('selectingAllMatches', 'Selecting all ({{count}})…', { count: totalCount })
          : t('selectAllMatches', 'Select all ({{count}})', { count: totalCount });
      default:
        return t('itemsSelected', '{{count}} selected', { count: totalSelected });
    }
  };

  const handleApply = useCallback(() => {
    onApply(selectedItems);
    closeModal();
  }, [closeModal, onApply, selectedItems]);

  const handlePaginationChange = ({ page, pageSize: newPageSize }: { page: number; pageSize: number }) => {
    if (newPageSize !== pageSize) {
      setPageSize(newPageSize);
    }
    activeTab.goToPage(page);
  };

  const allTabLabel = Number.isNaN(searchResultCount)
    ? t('all', 'All')
    : t('allCount', 'All ({{count}})', { count: searchResultCount });

  const getApplyButtonLabel = () => {
    if (selectedItemCount > 0) {
      return t('includeSelectedItems', 'Include {{count}} selected', { count: selectedItemCount });
    }
    // An empty selection exports the whole domain, not just what the search shows.
    if (trimmedSearchTerm) {
      return t('includeAllDomainItemsNotJustMatches', 'Include all {{domain}}, not just matches', {
        domain: lowercaseDomainLabel,
      });
    }
    return t('includeAllDomainItems', 'Include all {{domain}}', { domain: lowercaseDomainLabel });
  };

  const renderTabContent = () => {
    if (isAllTabActive && searchError) {
      return (
        <InlineNotification
          kind="error"
          lowContrast
          hideCloseButton
          title={t('errorLoadingItems', 'Error loading {{domain}}', { domain: lowercaseDomainLabel })}
          subtitle={searchError.message}
        />
      );
    }

    if (isAllTabActive ? isAllTabLoading : isSelectedTabLoading) {
      return (
        <DataTableSkeleton
          // Same row height as the items table, so the skeleton is no taller than the table it stands in for.
          className="cds--data-table--md"
          role="progressbar"
          columnCount={1}
          rowCount={pageSize}
          showHeader={false}
          showToolbar={false}
        />
      );
    }

    return (
      <>
        {selectAllMatchesError && (
          <InlineNotification
            kind="error"
            lowContrast
            title={t('errorSelectingAllMatches', 'Error selecting all matching {{domain}}', {
              domain: lowercaseDomainLabel,
            })}
            subtitle={selectAllMatchesError.message}
            onClose={() => setSelectAllMatchesError(null)}
          />
        )}
        <ItemsTable
          domain={domain}
          toolbar={
            shouldShowBatchActions && (
              <div className={styles.batchActionsToolbar}>
                <TableToolbar>
                  <TableBatchActions
                    shouldShowBatchActions
                    totalSelected={selectedItemCount}
                    totalCount={allTab.totalItemCount}
                    onSelectAll={areAllMatchesSelected ? undefined : selectAllMatches}
                    onCancel={handleClearSelection}
                    translateWithId={translateBatchActions}
                  />
                </TableToolbar>
              </div>
            )
          }
          items={activeTab.itemsOnPage}
          isItemSelected={isItemSelected}
          isItemUnavailable={isItemUnavailable}
          onItemsSelectedChange={handleItemsSelectedChange}
          emptyStateText={
            isAllTabActive || (debouncedSearchTerm && selectedItemCount > 0)
              ? t('noMatchingItems', 'No {{domain}} match your search', { domain: lowercaseDomainLabel })
              : t('noSelectedItems', 'Nothing selected yet')
          }
        />
        <Pagination
          className={styles.pagination}
          forwardText={t('nextPage', 'Next page')}
          backwardText={t('previousPage', 'Previous page')}
          page={activeTab.page}
          pageSize={pageSize}
          pageSizes={pageSizeOptions}
          totalItems={activeTab.totalItemCount}
          size="md"
          onChange={handlePaginationChange}
        />
      </>
    );
  };

  return (
    <>
      <ModalHeader
        closeModal={closeModal}
        label={`${packageFormTitle} · ${domainLabel}`}
        title={t('selectDomainItems', 'Select {{domain}}', { domain: lowercaseDomainLabel })}
      />
      <ModalBody className={styles.modalBody}>
        <p className={styles.description}>
          {t(
            'selectDomainItemsDescription',
            'Choose the {{domain}} to include in this package. Leave nothing selected to export all of them.',
            { domain: lowercaseDomainLabel },
          )}
        </p>

        <div className={styles.toolbar}>
          <ContentSwitcher
            size="lg"
            className={styles.viewSwitcher}
            selectedIndex={isAllTabActive ? 0 : 1}
            onChange={({ name }) => setActiveTabName(name as TabName)}
          >
            <Switch name="all">{allTabLabel}</Switch>
            <Switch name="selected">{t('selectedCount', 'Selected ({{count}})', { count: selectedItemCount })}</Switch>
          </ContentSwitcher>
          <Search
            className={styles.search}
            size="lg"
            labelText={t('searchDomainItems', 'Search {{domain}}', { domain: lowercaseDomainLabel })}
            placeholder={t('searchDomainItems', 'Search {{domain}}', { domain: lowercaseDomainLabel })}
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
          />
          <Toggle
            id={`include-retired-${domain}`}
            size="sm"
            hideLabel
            labelText={t('includeRetired', 'Include retired')}
            // Retired items that are selected always show on the Selected tab, so the toggle only applies to All.
            disabled={!isAllTabActive}
            toggled={includeRetired}
            onToggle={setIncludeRetired}
          />
        </div>

        <div className={styles.tabContent}>{renderTabContent()}</div>

        <div className={styles.selectionSummary}>
          <span>
            {t(
              'selectionSummary',
              '{{count}} selected across all pages. Selections are kept while you search and page.',
              { count: selectedItemCount },
            )}
          </span>
          <Button kind="ghost" size="sm" disabled={selectedItemCount === 0} onClick={handleClearSelection}>
            {t('clearSelection', 'Clear selection')}
          </Button>
        </div>
      </ModalBody>

      <ModalFooter>
        <Button kind="secondary" onClick={closeModal}>
          {t('cancel', 'Cancel')}
        </Button>
        <Button kind="primary" disabled={isSelectingAllMatches} onClick={handleApply}>
          {getApplyButtonLabel()}
        </Button>
      </ModalFooter>
    </>
  );
};

interface ItemsTableProps {
  domain: MetadataDomain;
  toolbar?: React.ReactNode;
  items: Array<MetadataItem>;
  isItemSelected: (item: MetadataItem) => boolean;
  isItemUnavailable: (item: MetadataItem) => boolean;
  onItemsSelectedChange: (items: Array<MetadataItem>, isSelected: boolean) => void;
  emptyStateText: string;
}

const ItemsTable: React.FC<ItemsTableProps> = ({
  domain,
  toolbar,
  items,
  isItemSelected,
  isItemUnavailable,
  onItemsSelectedChange,
  emptyStateText,
}) => {
  const { t } = useTranslation();

  const areAllItemsSelected = items.length > 0 && items.every(isItemSelected);
  const areSomeItemsSelected = !areAllItemsSelected && items.some(isItemSelected);

  return (
    <>
      <TableContainer>
        {toolbar}
        <Table size="md">
          <TableHead>
            <TableRow>
              <TableSelectAll
                id={`select-all-${domain}`}
                name={`select-all-${domain}`}
                aria-label={t('selectAllOnPage', 'Select all on this page')}
                checked={areAllItemsSelected}
                indeterminate={areSomeItemsSelected}
                disabled={items.length === 0}
                onSelect={() => onItemsSelectedChange(items, !areAllItemsSelected)}
              />
              <TableHeader>{t('name', 'Name')}</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {items.map((item) => (
              <TableRow key={item.uuid}>
                <TableSelectRow
                  id={`select-item-${item.uuid}`}
                  name={`select-item-${item.uuid}`}
                  aria-label={item.display}
                  checked={isItemSelected(item)}
                  onSelect={() => onItemsSelectedChange([item], !isItemSelected(item))}
                />
                <TableCell>
                  <span className={styles.itemName}>
                    {item.display}
                    {item.retired && (
                      <Tag size="sm" type="gray">
                        {t('retired', 'Retired')}
                      </Tag>
                    )}
                    {isItemUnavailable(item) && (
                      <Tag size="sm" type="red">
                        {t('unavailable', 'Unavailable')}
                      </Tag>
                    )}
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
      {items.length === 0 && <p className={styles.emptyState}>{emptyStateText}</p>}
    </>
  );
};

/**
 * The items picked in the modal, keyed by uuid so a selection is kept while the user searches,
 * pages, switches tabs and toggles retired items.
 */
function useItemSelection(initiallySelectedItems: Array<MetadataItem>) {
  const [selectedItemsByUuid, setSelectedItemsByUuid] = useState(
    () => new Map(initiallySelectedItems.map((item) => [item.uuid, item])),
  );

  const selectedItems = useMemo(() => Array.from(selectedItemsByUuid.values()), [selectedItemsByUuid]);

  const isItemSelected = useCallback((item: MetadataItem) => selectedItemsByUuid.has(item.uuid), [selectedItemsByUuid]);

  const setItemsSelected = useCallback((items: Array<MetadataItem>, isSelected: boolean) => {
    setSelectedItemsByUuid((previousSelection) => {
      const nextSelection = new Map(previousSelection);
      for (const item of items) {
        if (isSelected) {
          nextSelection.set(item.uuid, item);
        } else {
          nextSelection.delete(item.uuid);
        }
      }
      return nextSelection;
    });
  }, []);

  const clearSelection = useCallback(() => setSelectedItemsByUuid(new Map()), []);

  // Replaces selected items with the given versions of them; items that aren't selected are ignored.
  const refreshSelectedItems = useCallback((items: Array<MetadataItem>) => {
    setSelectedItemsByUuid((previousSelection) => {
      const outdatedItems = items.filter(
        (item) => previousSelection.has(item.uuid) && previousSelection.get(item.uuid) !== item,
      );
      if (outdatedItems.length === 0) {
        return previousSelection;
      }
      const nextSelection = new Map(previousSelection);
      outdatedItems.forEach((item) => nextSelection.set(item.uuid, item));
      return nextSelection;
    });
  }, []);

  return {
    selectedItems,
    selectedItemCount: selectedItemsByUuid.size,
    isItemSelected,
    setItemsSelected,
    clearSelection,
    refreshSelectedItems,
  };
}

const noItems: Array<MetadataItem> = [];

/**
 * Looks up the uuid placeholders among `items` (a page of the Selected tab, or the whole selection
 * while searching it), so the Selected tab shows names and retired tags instead of uuids. Found items
 * replace their placeholders in the selection. Returns whether an item is one the domain no longer
 * exports, and whether a lookup is in flight.
 */
function usePlaceholderItemLookup(
  domain: MetadataDomain,
  unresolvedItemUuids: Array<string>,
  items: Array<MetadataItem>,
  refreshSelectedItems: (items: Array<MetadataItem>) => void,
) {
  const [lookedUpItemsByUuid, setLookedUpItemsByUuid] = useState<Map<string, MetadataItem | null>>(() => new Map());

  const uuidsToLookUp = useMemo(() => {
    const unresolvedUuids = new Set(unresolvedItemUuids);
    return items.map((item) => item.uuid).filter((uuid) => unresolvedUuids.has(uuid) && !lookedUpItemsByUuid.has(uuid));
  }, [unresolvedItemUuids, items, lookedUpItemsByUuid]);
  const { itemsByUuid: fetchedItemsByUuid, isLoading: isLookingUpItems } = useMetadataItemsByUuid(
    domain,
    uuidsToLookUp,
  );

  useEffect(() => {
    if (fetchedItemsByUuid) {
      setLookedUpItemsByUuid((previousItems) => new Map([...previousItems, ...fetchedItemsByUuid]));
      refreshSelectedItems(Array.from(fetchedItemsByUuid.values()).filter(Boolean));
    }
  }, [fetchedItemsByUuid, refreshSelectedItems]);

  const isItemUnavailable = useCallback(
    (item: MetadataItem) => lookedUpItemsByUuid.get(item.uuid) === null,
    [lookedUpItemsByUuid],
  );
  return { isItemUnavailable, isLookingUpItems };
}

export default SelectDomainItemsModal;
