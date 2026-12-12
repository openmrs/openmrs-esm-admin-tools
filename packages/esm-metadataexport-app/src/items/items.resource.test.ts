import { renderHook, waitFor } from '@testing-library/react';
import { OpenmrsFetchError, openmrsFetch, useOpenmrsFetchAll } from '@openmrs/esm-framework';
import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { useAllMetadataItems, useMetadataItemCount, useMetadataItemsByUuid } from './items.resource';

const mockOpenmrsFetch = openmrsFetch as Mock;
const mockUseOpenmrsFetchAll = useOpenmrsFetchAll as Mock;
const realUseOpenmrsFetchAll = mockUseOpenmrsFetchAll.getMockImplementation();

describe('useAllMetadataItems', () => {
  beforeEach(() => {
    mockUseOpenmrsFetchAll.mockImplementation((url, options) =>
      realUseOpenmrsFetchAll(url, { ...options, fetcher: mockOpenmrsFetch }),
    );
  });

  it('follows the next links and returns the items once the last page is in', async () => {
    const item = (uuid: string) => ({ uuid, display: uuid, domain: 'CONCEPTS', retired: false });
    mockOpenmrsFetch
      .mockResolvedValueOnce({
        data: {
          results: [item('uuid-1'), item('uuid-2')],
          links: [{ rel: 'next', uri: 'http://localhost/ws/rest/v1/metadataexport/items?q=hiv&startIndex=2' }],
        },
      })
      .mockResolvedValueOnce({
        data: { results: [item('uuid-3')], links: [{ rel: 'prev', uri: 'http://localhost/' }] },
      });

    const { result } = renderHook(() => useAllMetadataItems('CONCEPTS', 'hiv', false, true));

    await waitFor(() => expect(result.current.items?.map((item) => item.uuid)).toEqual(['uuid-1', 'uuid-2', 'uuid-3']));
    expect(mockOpenmrsFetch).toHaveBeenCalledTimes(2);
    const [firstUrl, secondUrl] = mockOpenmrsFetch.mock.calls.map(([url]) => url);
    expect(firstUrl).toContain('q=hiv');
    expect(firstUrl).toContain('limit=100');
    expect(secondUrl).toContain('startIndex=2');
  });

  it('does not fetch until told to', () => {
    const { result } = renderHook(() => useAllMetadataItems('CONCEPTS', 'hiv', false, false));

    expect(result.current.items).toBeUndefined();
    expect(mockOpenmrsFetch).not.toHaveBeenCalled();
  });
});

describe('useMetadataItemCount', () => {
  beforeEach(() => {
    mockOpenmrsFetch.mockResolvedValue({ data: { results: [], totalCount: 3 } });
  });

  it('counts retired items too, since they can be selected in the picker', async () => {
    const { result } = renderHook(() => useMetadataItemCount('LOCATIONS'));

    await waitFor(() => expect(result.current.totalCount).toBe(3));
    const requestedUrl: string = mockOpenmrsFetch.mock.lastCall[0];
    expect(requestedUrl).toContain('domain=LOCATIONS');
    expect(requestedUrl).toContain('includeAll=true');
  });

  it('does not fetch when told not to', () => {
    renderHook(() => useMetadataItemCount('LOCATIONS', false));

    expect(mockOpenmrsFetch).not.toHaveBeenCalled();
  });
});

describe('useMetadataItemsByUuid', () => {
  it('keeps the successful look-ups when others fail', async () => {
    mockOpenmrsFetch.mockImplementation(async (url: string) => {
      const uuid = url.match(/items\/([^?]+)/)[1];
      if (uuid === 'deleted') {
        throw Object.assign(Object.create(OpenmrsFetchError.prototype), { response: { status: 404 } });
      }
      if (uuid === 'broken') {
        throw new Error('Network error');
      }
      return { data: { uuid, display: 'Weight' } };
    });

    const { result } = renderHook(() => useMetadataItemsByUuid('CONCEPTS', ['weight', 'deleted', 'broken']));

    await waitFor(() => expect(result.current.itemsByUuid).toBeDefined());
    expect(result.current.itemsByUuid.get('weight')).toEqual({ uuid: 'weight', display: 'Weight' });
    expect(result.current.itemsByUuid.get('deleted')).toBeNull();
    expect(result.current.itemsByUuid.has('broken')).toBe(false);
    expect(result.current.failedUuids).toEqual(new Set(['broken']));
  });
});
