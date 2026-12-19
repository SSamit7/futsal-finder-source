import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { api } from '../api';
import { Button, EmptyState, ErrorBox, Pill, Spinner, StatusPill } from '../components/ui';
import { colors, radius } from '../theme';
import type { HostListing, MyRequestItem, Profile } from '../types';
import {
  formatDateLong,
  formatFee,
  formatTimeRange,
  friendlyError,
} from '../utils';

type Segment = 'listings' | 'requests';

export function ActivityScreen({
  profile,
  refreshKey,
  onOpenListing,
  onGoFind,
  onGoPost,
}: {
  profile: Profile;
  refreshKey: number;
  onOpenListing: (id: string) => void;
  onGoFind: () => void;
  onGoPost: () => void;
}) {
  const [segment, setSegment] = useState<Segment>('listings');
  const [hostListings, setHostListings] = useState<HostListing[]>([]);
  const [myRequests, setMyRequests] = useState<MyRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const reqRef = useRef(0);

  const load = useCallback(
    async (mode: 'spinner' | 'refresh' | 'silent') => {
      const id = ++reqRef.current;
      if (mode === 'spinner') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        if (segment === 'listings') {
          const res = await api.getMyListings(profile.userId);
          if (id === reqRef.current) setHostListings(res.listings);
        } else {
          const res = await api.getMyRequests(profile.userId);
          if (id === reqRef.current) setMyRequests(res.requests);
        }
      } catch (e) {
        if (id === reqRef.current) setError(friendlyError(e));
      } finally {
        if (id === reqRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [segment, profile.userId],
  );

  useEffect(() => {
    load('spinner');
  }, [load, refreshKey]);

  const items = segment === 'listings' ? hostListings : myRequests;

  return (
    <View style={styles.root}>
      <View style={styles.segmentWrap}>
        <View style={styles.segment}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: segment === 'listings' }}
            onPress={() => setSegment('listings')}
            style={[styles.segmentBtn, segment === 'listings' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, segment === 'listings' && styles.segmentTextActive]}>
              My listings
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: segment === 'requests' }}
            onPress={() => setSegment('requests')}
            style={[styles.segmentBtn, segment === 'requests' && styles.segmentBtnActive]}
          >
            <Text style={[styles.segmentText, segment === 'requests' && styles.segmentTextActive]}>
              My requests
            </Text>
          </Pressable>
        </View>
      </View>

      {loading && items.length === 0 ? (
        <Spinner label="Loading your games…" />
      ) : error && items.length === 0 ? (
        <ErrorBox message={error} onRetry={() => load('spinner')} />
      ) : (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load('refresh')}
              tintColor={colors.accent}
              colors={[colors.accent]}
            />
          }
        >
          <View style={styles.inner}>
            {error ? <ErrorBox message={error} onRetry={() => load('spinner')} /> : null}

            {segment === 'listings' ? (
              hostListings.length === 0 ? (
                <EmptyState
                  icon="📝"
                  title="No listings yet"
                  text="Post a game and tell nearby players how many players you need and when you play."
                  actionTitle="Post a game"
                  onAction={onGoPost}
                />
              ) : (
                hostListings.map((item) => (
                  <Pressable
                    key={item.id}
                    accessibilityRole="button"
                    onPress={() => onOpenListing(item.id)}
                    style={({ pressed }) => [styles.card, pressed && { opacity: 0.86 }]}
                  >
                    <View style={styles.topRow}>
                      <Text style={styles.title} numberOfLines={2}>
                        {item.title}
                      </Text>
                      {item.status === 'closed' ? (
                        <Pill text="Closed" tone="danger" />
                      ) : item.isPast ? (
                        <Pill text="Past game" />
                      ) : (
                        <Pill text="Open" tone="accent" />
                      )}
                    </View>
                    <Text style={styles.venue} numberOfLines={1}>
                      {item.venue} · {item.areaName}
                    </Text>
                    <View style={styles.pillsRow}>
                      <Pill text={formatDateLong(item.date)} tone="info" />
                      <Pill text={formatTimeRange(item.startTime, item.endTime)} />
                    </View>
                    <Text style={styles.spotsLine}>
                      Needs {item.playersNeeded} · Joined {item.acceptedCount} · {item.spotsLeft}{' '}
                      {item.spotsLeft === 1 ? 'spot' : 'spots'} left
                    </Text>
                    <View style={styles.footerRow}>
                      {item.pendingCount > 0 ? (
                        <Pill
                          text={`${item.pendingCount} new ${item.pendingCount === 1 ? 'request' : 'requests'}`}
                          tone="warn"
                        />
                      ) : (
                        <Text style={styles.faintText}>No new requests</Text>
                      )}
                      <Text style={styles.linkText}>View requests ›</Text>
                    </View>
                  </Pressable>
                ))
              )
            ) : myRequests.length === 0 ? (
              <EmptyState
                icon="🙋"
                title="No requests yet"
                text="Find a game near you and send a join request. Your requests and their answers appear here."
                actionTitle="Find games"
                onAction={onGoFind}
              />
            ) : (
              myRequests.map((item) => (
                <Pressable
                  key={item.request.id}
                  accessibilityRole="button"
                  onPress={() => onOpenListing(item.listing.id)}
                  style={({ pressed }) => [styles.card, pressed && { opacity: 0.86 }]}
                >
                  <View style={styles.topRow}>
                    <Text style={styles.title} numberOfLines={2}>
                      {item.listing.title}
                    </Text>
                    <StatusPill status={item.request.status} />
                  </View>
                  <Text style={styles.venue} numberOfLines={1}>
                    {item.listing.venue} · {item.listing.areaName}
                  </Text>
                  <View style={styles.pillsRow}>
                    <Pill text={formatDateLong(item.listing.date)} tone="info" />
                    <Pill
                      text={formatTimeRange(item.listing.startTime, item.listing.endTime)}
                    />
                    <Pill text={formatFee(item.listing.feePerPlayer)} />
                  </View>
                  <Text style={styles.spotsLine}>
                    Host: {item.listing.hostName}
                    {item.request.status === 'accepted' && item.listing.hostPhone
                      ? ` · 📞 ${item.listing.hostPhone}`
                      : ''}
                  </Text>
                  {item.request.message ? (
                    <Text style={styles.messageLine} numberOfLines={2}>
                      Your message: “{item.request.message}”
                    </Text>
                  ) : null}
                  <View style={styles.footerRow}>
                    <Text style={styles.faintText}>
                      {item.request.status === 'pending'
                        ? 'Waiting for the host to answer'
                        : item.request.status === 'accepted'
                          ? 'Spot confirmed — see you on the pitch'
                          : item.request.status === 'declined'
                            ? 'The host declined this request'
                            : 'You cancelled this request'}
                    </Text>
                    <Text style={styles.linkText}>Details ›</Text>
                  </View>
                </Pressable>
              ))
            )}
          </View>
        </ScrollView>
      )}

      {segment === 'requests' && myRequests.length > 0 ? (
        <View style={styles.bottomBar}>
          <Button title="Find more games" variant="secondary" small onPress={onGoFind} />
        </View>
      ) : null}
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
  flex: { flex: 1 },
  segmentWrap: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 6,
  },
  segment: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.sm,
    alignItems: 'center',
  },
  segmentBtnActive: {
    backgroundColor: colors.accent,
  },
  segmentText: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '700',
  },
  segmentTextActive: {
    color: colors.accentText,
    fontWeight: '800',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 28,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 720,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 16,
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  title: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    flex: 1,
    lineHeight: 23,
  },
  venue: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 4,
  },
  pillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  spotsLine: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 10,
    lineHeight: 20,
  },
  messageLine: {
    color: colors.muted,
    fontSize: 13,
    fontStyle: 'italic',
    marginTop: 6,
    lineHeight: 19,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  faintText: {
    color: colors.faint,
    fontSize: 12,
    flexShrink: 1,
  },
  linkText: {
    color: colors.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  bottomBar: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    alignItems: 'center',
  },
});
