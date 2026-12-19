import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radius } from '../theme';
import type { ListingSummary } from '../types';
import { formatDateLong, formatDistance, formatFee, formatTimeRange } from '../utils';
import { Pill } from './ui';

export function spotsLabel(item: Pick<ListingSummary, 'spotsLeft' | 'playersNeeded' | 'acceptedCount'>): string {
  if (item.spotsLeft <= 0) return 'Full — no spots left';
  const joined = item.acceptedCount > 0 ? ` · ${item.acceptedCount} joined` : '';
  return `Needs ${item.playersNeeded} ${item.playersNeeded === 1 ? 'player' : 'players'}${joined} · ${item.spotsLeft} ${
    item.spotsLeft === 1 ? 'spot' : 'spots'
  } left`;
}

export function ListingCard({
  item,
  onPress,
}: {
  item: ListingSummary;
  onPress: () => void;
}) {
  const myRequest = item.myRequest;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.86 }]}
    >
      <View style={styles.topRow}>
        <Text style={styles.title} numberOfLines={2}>
          {item.title}
        </Text>
        {item.distanceKm !== null ? (
          <View style={styles.distance}>
            <Text style={styles.distanceText}>{formatDistance(item.distanceKm)}</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.venue} numberOfLines={1}>
        {item.venue} · {item.areaName}
      </Text>

      <View style={styles.pills}>
        <Pill text={formatDateLong(item.date)} tone="info" />
        <Pill text={formatTimeRange(item.startTime, item.endTime)} />
      </View>

      <Text style={[styles.spots, item.spotsLeft <= 0 && { color: colors.danger }]}>
        {spotsLabel(item)}
      </Text>

      <View style={styles.footer}>
        <View style={styles.pills}>
          <Pill text={item.skillLevel} />
          <Pill text={formatFee(item.feePerPlayer)} tone={item.feePerPlayer > 0 ? 'neutral' : 'accent'} />
          {myRequest?.status === 'accepted' ? <Pill text="You are in" tone="accent" /> : null}
          {myRequest?.status === 'pending' ? <Pill text="Request pending" tone="warn" /> : null}
        </View>
        <Text style={styles.host} numberOfLines={1}>
          by {item.hostName.split(' ')[0]}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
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
  distance: {
    backgroundColor: colors.accentSoft,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  distanceText: {
    color: colors.accent,
    fontSize: 12,
    fontWeight: '800',
  },
  venue: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 4,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
  },
  spots: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 12,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 12,
  },
  host: {
    color: colors.faint,
    fontSize: 12,
    fontWeight: '600',
  },
});
