import React, { useCallback, useEffect, useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { api } from '../api';
import {
  Button,
  Card,
  ErrorBox,
  Pill,
  SectionLabel,
  Spinner,
  StatusPill,
  TextField,
} from '../components/ui';
import { colors, radius } from '../theme';
import type { ListingDetailResponse, Profile } from '../types';
import {
  formatDateLong,
  formatDistance,
  formatFee,
  formatTimeRange,
  friendlyError,
  timeAgo,
} from '../utils';

export function ListingDetailScreen({
  listingId,
  profile,
  point,
  onBack,
  onChanged,
}: {
  listingId: string;
  profile: Profile;
  point: { lat: number; lng: number } | null;
  onBack: () => void;
  onChanged: () => void;
}) {
  const [data, setData] = useState<ListingDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [message, setMessage] = useState('');

  const pointLat = point?.lat;
  const pointLng = point?.lng;

  const load = useCallback(
    async (mode: 'spinner' | 'refresh' | 'silent') => {
      if (mode === 'spinner') setLoading(true);
      if (mode === 'refresh') setRefreshing(true);
      setError(null);
      try {
        const res = await api.getListing(
          listingId,
          profile.userId,
          pointLat !== undefined && pointLng !== undefined ? { lat: pointLat, lng: pointLng } : null,
        );
        setData(res);
      } catch (e) {
        setError(friendlyError(e));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [listingId, profile.userId, pointLat, pointLng],
  );

  useEffect(() => {
    setData(null);
    setMessage('');
    setActionError(null);
    load('spinner');
  }, [load]);

  async function joinGame() {
    setActionError(null);
    setBusy('join');
    try {
      await api.createRequest(listingId, {
        userId: profile.userId,
        name: profile.name,
        phone: profile.phone,
        message: message.trim().slice(0, 200),
      });
      setMessage('');
      await load('silent');
      onChanged();
    } catch (e) {
      setActionError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  async function actOnRequest(requestId: string, action: 'accept' | 'decline' | 'cancel') {
    setActionError(null);
    setBusy(`${requestId}:${action}`);
    try {
      await api.updateRequest(requestId, { userId: profile.userId, action });
      await load('silent');
      onChanged();
    } catch (e) {
      setActionError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  async function toggleListing(action: 'close' | 'reopen') {
    setActionError(null);
    setBusy(`listing:${action}`);
    try {
      await api.updateListing(listingId, { userId: profile.userId, action });
      await load('silent');
      onChanged();
    } catch (e) {
      setActionError(friendlyError(e));
    } finally {
      setBusy(null);
    }
  }

  const listing = data?.listing;
  const my = data?.myRequest ?? null;
  const isHost = !!listing?.isHost;
  const canJoin =
    !!listing && listing.status === 'open' && !listing.isPast && (data?.spotsLeft ?? 0) > 0;
  const showJoinForm = !isHost && (!my || my.status === 'declined' || my.status === 'cancelled');

  return (
    <View style={styles.root}>
      <View style={styles.topBarWrap}>
        <View style={styles.topBar}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={onBack}
            hitSlop={10}
            style={styles.backBtn}
          >
            <Text style={styles.backText}>‹ Back</Text>
          </Pressable>
          <Text style={styles.topTitle}>Game details</Text>
          <View style={styles.topSpacer} />
        </View>
      </View>

      {loading && !data ? (
        <Spinner label="Loading game…" />
      ) : error && !data ? (
        <ErrorBox message={error} onRetry={() => load('spinner')} />
      ) : data && listing ? (
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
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
            <View style={styles.pills}>
              {isHost ? <Pill text="Your listing" tone="info" /> : null}
              {listing.status === 'closed' ? <Pill text="Closed" tone="danger" /> : null}
              {listing.isPast ? <Pill text="Past game" tone="neutral" /> : null}
            </View>

            <Text style={styles.title}>{listing.title}</Text>

            <View style={styles.pills}>
              <Pill text={formatDateLong(listing.date)} tone="info" />
              <Pill text={formatTimeRange(listing.startTime, listing.endTime)} />
              {listing.distanceKm !== null ? (
                <Pill text={`${formatDistance(listing.distanceKm)} away`} tone="accent" />
              ) : null}
            </View>

            <Card style={styles.block}>
              <Text style={styles.venue}>🏟 {listing.venue}</Text>
              <Text style={styles.areaLine}>📍 {listing.areaName}</Text>
              <View style={styles.statsRow}>
                <View style={styles.stat}>
                  <Text style={styles.statValue}>{listing.playersNeeded}</Text>
                  <Text style={styles.statLabel}>Needed</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.stat}>
                  <Text style={styles.statValue}>{data.acceptedCount}</Text>
                  <Text style={styles.statLabel}>Joined</Text>
                </View>
                <View style={styles.statDivider} />
                <View style={styles.stat}>
                  <Text style={[styles.statValue, data.spotsLeft > 0 && { color: colors.accent }]}>
                    {data.spotsLeft}
                  </Text>
                  <Text style={styles.statLabel}>Spots left</Text>
                </View>
              </View>
            </Card>

            <Card style={styles.block}>
              <InfoRow label="Skill level" value={listing.skillLevel} />
              <InfoRow label="Fee per player" value={formatFee(listing.feePerPlayer)} />
              <InfoRow label="Host" value={listing.hostName} last={!listing.hostPhone} />
              {listing.hostPhone ? (
                <InfoRow label="Host phone" value={listing.hostPhone} last />
              ) : null}
              {!isHost && !listing.hostPhone ? (
                <Text style={styles.phoneHint}>
                  The host's phone number appears here after the host accepts your request.
                </Text>
              ) : null}
            </Card>

            {listing.notes ? (
              <Card style={styles.block}>
                <SectionLabel>Notes from the host</SectionLabel>
                <Text style={styles.notes}>{listing.notes}</Text>
              </Card>
            ) : null}

            {error ? <Text style={styles.actionError}>{error}</Text> : null}
            {actionError ? <Text style={styles.actionError}>{actionError}</Text> : null}

            {isHost ? (
              <View style={styles.section}>
                <Text style={styles.h2}>Join requests ({data.requests.length})</Text>
                {listing.status === 'closed' ? (
                  <Text style={styles.mutedText}>
                    This listing is closed. Reopen it to accept new players.
                  </Text>
                ) : null}
                {data.requests.length === 0 ? (
                  <Card>
                    <Text style={styles.mutedText}>
                      No requests yet. Players nearby can see your game in Find and send you a
                      request.
                    </Text>
                  </Card>
                ) : (
                  data.requests.map((r) => (
                    <Card key={r.id} style={styles.reqCard}>
                      <View style={styles.reqTop}>
                        <View style={styles.flex}>
                          <Text style={styles.reqName}>{r.name}</Text>
                          {r.phone ? <Text style={styles.reqPhone}>{r.phone}</Text> : null}
                        </View>
                        <StatusPill status={r.status} />
                      </View>
                      {r.message ? <Text style={styles.reqMessage}>“{r.message}”</Text> : null}
                      <View style={styles.reqBottom}>
                        <Text style={styles.reqTime}>{timeAgo(r.createdAt)}</Text>
                        {r.status === 'pending' ? (
                          <View style={styles.reqActions}>
                            <Button
                              title="Decline"
                              variant="danger"
                              small
                              disabled={busy !== null}
                              loading={busy === `${r.id}:decline`}
                              onPress={() => actOnRequest(r.id, 'decline')}
                            />
                            <Button
                              title="Accept"
                              small
                              disabled={busy !== null || listing.status !== 'open'}
                              loading={busy === `${r.id}:accept`}
                              onPress={() => actOnRequest(r.id, 'accept')}
                            />
                          </View>
                        ) : null}
                      </View>
                    </Card>
                  ))
                )}

                <View style={styles.listingAction}>
                  {listing.status === 'open' ? (
                    <Button
                      title="Close listing"
                      variant="danger"
                      loading={busy === 'listing:close'}
                      disabled={busy !== null}
                      onPress={() => toggleListing('close')}
                    />
                  ) : (
                    <Button
                      title="Reopen listing"
                      variant="secondary"
                      loading={busy === 'listing:reopen'}
                      disabled={busy !== null || listing.isPast}
                      onPress={() => toggleListing('reopen')}
                    />
                  )}
                  <Text style={styles.helperText}>
                    {listing.status === 'open'
                      ? 'Closed listings no longer appear in Find. Requests you already have stay here.'
                      : listing.isPast
                        ? 'Past games cannot be reopened.'
                        : 'Reopened listings appear in Find again.'}
                  </Text>
                </View>
              </View>
            ) : (
              <View style={styles.section}>
                {my?.status === 'pending' ? (
                  <Card style={[styles.statusCard, { borderColor: colors.warn }]}>
                    <Text style={[styles.statusTitle, { color: colors.warn }]}>Request pending</Text>
                    <Text style={styles.statusText}>
                      Waiting for {listing.hostName} to answer your request. Your request stays here
                      until the host accepts or declines it.
                    </Text>
                    <Button
                      title="Cancel request"
                      variant="secondary"
                      small
                      disabled={busy !== null}
                      loading={busy === `${my.id}:cancel`}
                      onPress={() => actOnRequest(my.id, 'cancel')}
                      style={styles.inlineBtn}
                    />
                  </Card>
                ) : null}

                {my?.status === 'accepted' ? (
                  <Card style={[styles.statusCard, styles.acceptedCard]}>
                    <Text style={[styles.statusTitle, { color: colors.accent }]}>You are in! 🎉</Text>
                    <Text style={styles.statusText}>
                      Your spot is confirmed. Contact {listing.hostName} to confirm the final
                      details.
                    </Text>
                    {listing.hostPhone ? (
                      <Text style={styles.phoneBig} selectable>
                        📞 {listing.hostPhone}
                      </Text>
                    ) : null}
                  </Card>
                ) : null}

                {showJoinForm ? (
                  <Card>
                    <Text style={styles.h2Inside}>Request to join</Text>
                    {my?.status === 'declined' ? (
                      <Text style={styles.mutedText}>
                        Your last request was declined. You can send a new request if spots are still
                        open.
                      </Text>
                    ) : null}
                    {my?.status === 'cancelled' ? (
                      <Text style={styles.mutedText}>
                        You cancelled your last request. You can send a new one now.
                      </Text>
                    ) : null}
                    {canJoin ? (
                      <>
                        <TextField
                          label="Message to host (optional)"
                          value={message}
                          onChangeText={setMessage}
                          placeholder="e.g., I play defense. Count me in!"
                          multiline
                          maxLength={200}
                          style={styles.joinField}
                        />
                        <Button
                          title="Send join request"
                          loading={busy === 'join'}
                          disabled={busy !== null}
                          onPress={joinGame}
                        />
                        <Text style={styles.helperText}>
                          The host gets your request and can accept or decline it.
                        </Text>
                      </>
                    ) : (
                      <Text style={styles.mutedText}>
                        {listing.status === 'closed'
                          ? 'This listing is closed. You cannot send a request.'
                          : listing.isPast
                            ? 'This game is in the past. You cannot send a request.'
                            : 'This game is full. All spots are taken.'}
                      </Text>
                    )}
                  </Card>
                ) : null}
              </View>
            )}
          </View>
        </ScrollView>
      ) : null}
    </View>
  );
}

function InfoRow({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.infoRow, !last && styles.infoRowBorder]}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: { flex: 1 },
  topBarWrap: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bg,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  backBtn: {
    minWidth: 70,
    paddingVertical: 4,
  },
  backText: {
    color: colors.accent,
    fontSize: 16,
    fontWeight: '700',
  },
  topTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
  },
  topSpacer: { width: 70 },
  content: {
    paddingHorizontal: 16,
    paddingVertical: 18,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 720,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    alignItems: 'center',
    marginBottom: 10,
  },
  title: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 30,
    marginBottom: 10,
  },
  block: {
    marginBottom: 12,
  },
  venue: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
  },
  areaLine: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 4,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stat: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: colors.border,
  },
  statValue: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  statLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 12,
  },
  infoRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  infoLabel: {
    color: colors.muted,
    fontSize: 14,
  },
  infoValue: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
    textAlign: 'right',
  },
  phoneHint: {
    color: colors.faint,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
  notes: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 22,
  },
  section: {
    marginTop: 8,
    marginBottom: 12,
  },
  h2: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
    marginBottom: 10,
  },
  h2Inside: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 8,
  },
  mutedText: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  helperText: {
    color: colors.faint,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
  reqCard: {
    marginBottom: 10,
  },
  reqTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  reqName: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  reqPhone: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 2,
  },
  reqMessage: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
    fontStyle: 'italic',
    marginTop: 10,
  },
  reqBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  reqTime: {
    color: colors.faint,
    fontSize: 12,
  },
  reqActions: {
    flexDirection: 'row',
    gap: 8,
  },
  listingAction: {
    marginTop: 8,
    marginBottom: 8,
  },
  actionError: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    marginBottom: 10,
  },
  statusCard: {
    marginBottom: 12,
  },
  acceptedCard: {
    borderColor: colors.accent,
    backgroundColor: colors.accentSoft,
  },
  statusTitle: {
    fontSize: 18,
    fontWeight: '800',
    marginBottom: 4,
  },
  statusText: {
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
  inlineBtn: {
    alignSelf: 'flex-start',
    marginTop: 12,
  },
  phoneBig: {
    color: colors.accent,
    fontSize: 18,
    fontWeight: '800',
    marginTop: 10,
  },
  joinField: {
    marginTop: 4,
  },
});
