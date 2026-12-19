import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { api } from '../api';
import { AreaPickerModal } from '../components/AreaPickerModal';
import { ListingCard } from '../components/ListingCard';
import { Button, Chip, EmptyState, ErrorBox, Spinner } from '../components/ui';
import { colors, radius } from '../theme';
import type { Area, ListingSummary, Profile } from '../types';
import { formatDistance, friendlyError, haversineKm } from '../utils';

const RADIUS_OPTIONS: { label: string; value: number | null }[] = [
  { label: '1 km', value: 1 },
  { label: '2 km', value: 2 },
  { label: '5 km', value: 5 },
  { label: '10 km', value: 10 },
  { label: '25 km', value: 25 },
  { label: 'Any', value: null },
];

export function FindScreen({
  areas,
  profile,
  refreshKey,
  onOpenListing,
  onGoPost,
}: {
  areas: Area[];
  profile: Profile;
  refreshKey: number;
  onOpenListing: (id: string, point: { lat: number; lng: number }) => void;
  onGoPost: () => void;
}) {
  const initialArea = areas.find((a) => a.id === profile.areaId) ?? areas[0];
  const [areaId, setAreaId] = useState(initialArea.id);
  const [point, setPoint] = useState({ lat: profile.lat, lng: profile.lng });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [radiusKm, setRadiusKm] = useState<number | null>(10);
  const [listings, setListings] = useState<ListingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locBusy, setLocBusy] = useState(false);
  const [locMessage, setLocMessage] = useState<string | null>(null);
  const reqRef = useRef(0);

  const areaName = areas.find((a) => a.id === areaId)?.name ?? profile.areaName;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const load = useCallback(
    async (mode: 'spinner' | 'refresh' | 'silent') => {
      const id = ++reqRef.current;
      if (mode === 'spinner') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        const res = await api.searchListings({
          lat: point.lat,
          lng: point.lng,
          radiusKm,
          q: debouncedQuery,
          userId: profile.userId,
        });
        if (id === reqRef.current) setListings(res.listings);
      } catch (e) {
        if (id === reqRef.current) setError(friendlyError(e));
      } finally {
        if (id === reqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [point.lat, point.lng, radiusKm, debouncedQuery, profile.userId],
  );

  useEffect(() => {
    load('spinner');
  }, [load, refreshKey]);

  async function useMyLocation() {
    setLocBusy(true);
    setLocMessage(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setLocMessage('Location permission was denied. Pick an area from the list instead.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = pos.coords;
      let best = initialArea;
      let bestKm = Number.POSITIVE_INFINITY;
      for (const area of areas) {
        const km = haversineKm(latitude, longitude, area.lat, area.lng);
        if (km < bestKm) {
          bestKm = km;
          best = area;
        }
      }
      setAreaId(best.id);
      setPoint({ lat: latitude, lng: longitude });
      setLocMessage(
        `Searching around your location. Closest area: ${best.name} (${formatDistance(bestKm)} away).`,
      );
    } catch {
      setLocMessage('Could not get your location. Pick an area from the list instead.');
    } finally {
      setLocBusy(false);
    }
  }

  const count = listings.length;
  const scope = radiusKm !== null ? `within ${radiusKm} km of ${areaName}` : `near ${areaName}`;
  const summary = debouncedQuery
    ? `${count} open ${count === 1 ? 'game' : 'games'} for “${debouncedQuery}” ${scope}`
    : `${count} open ${count === 1 ? 'game' : 'games'} ${scope}`;

  const emptyText =
    radiusKm !== null
      ? `No open games ${scope}. Try a bigger range, another area, or post your own game.`
      : `No open games near ${areaName} right now. Post your own game and let players come to you.`;

  return (
    <View style={styles.root}>
      <View style={styles.controls}>
        <View style={styles.locRow}>
          <View style={styles.locInfo}>
            <Text style={styles.locLabel}>Searching around</Text>
            <Text style={styles.locName} numberOfLines={1}>
              📍 {areaName}
            </Text>
          </View>
          <View style={styles.locActions}>
            <Button title="Change" variant="secondary" small onPress={() => setPickerOpen(true)} />
            <Button
              title={locBusy ? 'Locating…' : 'Use my location'}
              variant="secondary"
              small
              loading={locBusy}
              onPress={useMyLocation}
            />
          </View>
        </View>
        {locMessage ? <Text style={styles.locMessage}>{locMessage}</Text> : null}

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search venue, area or game…"
          placeholderTextColor={colors.faint}
          style={styles.search}
          returnKeyType="search"
        />

        <Text style={styles.filterLabel}>Range</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.chipRow}
        >
          {RADIUS_OPTIONS.map((opt) => (
            <Chip
              key={opt.label}
              label={opt.label}
              selected={radiusKm === opt.value}
              onPress={() => setRadiusKm(opt.value)}
            />
          ))}
        </ScrollView>

        <Text style={styles.summary}>{summary}</Text>
      </View>

      {loading && listings.length === 0 ? (
        <Spinner label="Finding games near you…" />
      ) : error && listings.length === 0 ? (
        <ErrorBox message={error} onRetry={() => load('spinner')} />
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load('refresh')}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
          ListEmptyComponent={
            error ? (
              <ErrorBox message={error} onRetry={() => load('spinner')} />
            ) : (
              <EmptyState
                icon="🥅"
                title="No games found"
                text={emptyText}
                actionTitle="Post a game"
                onAction={onGoPost}
              />
            )
          }
          renderItem={({ item }) => (
            <ListingCard
              item={item}
              onPress={() => onOpenListing(item.id, { lat: point.lat, lng: point.lng })}
            />
          )}
        />
      )}

      <AreaPickerModal
        visible={pickerOpen}
        areas={areas}
        selectedAreaId={areaId}
        title="Search around which area?"
        onClose={() => setPickerOpen(false)}
        onSelect={(area) => {
          setAreaId(area.id);
          setPoint({ lat: area.lat, lng: area.lng });
          setLocMessage(null);
          setPickerOpen(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  controls: {
    paddingHorizontal: 16,
    paddingTop: 14,
  },
  locRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  locInfo: {
    flexShrink: 1,
  },
  locLabel: {
    color: colors.faint,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  locName: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    marginTop: 2,
  },
  locActions: {
    flexDirection: 'row',
    gap: 8,
  },
  locMessage: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
  },
  search: {
    marginTop: 12,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text,
    fontSize: 15,
    minHeight: 46,
  },
  filterLabel: {
    color: colors.faint,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginTop: 14,
    marginBottom: 8,
  },
  chipRow: {
    gap: 8,
    paddingRight: 8,
  },
  summary: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 14,
    marginBottom: 4,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
    flexGrow: 1,
  },
});
