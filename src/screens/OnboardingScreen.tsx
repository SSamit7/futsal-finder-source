import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { Button, Card, Chip, SectionLabel, TextField } from '../components/ui';
import { colors, radius } from '../theme';
import type { Area, Profile } from '../types';
import { formatDistance, friendlyError, generateId, haversineKm } from '../utils';

export function OnboardingScreen({
  areas,
  profile,
  onSave,
  onCancel,
}: {
  areas: Area[];
  profile: Profile | null;
  onSave: (profile: Profile) => void;
  onCancel?: () => void;
}) {
  const isEditing = !!profile && !!onCancel;
  const [name, setName] = useState(profile?.name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [areaId, setAreaId] = useState<string | null>(profile?.areaId ?? null);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locBusy, setLocBusy] = useState(false);
  const [locMessage, setLocMessage] = useState<string | null>(null);
  const [locError, setLocError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function useMyLocation() {
    setLocBusy(true);
    setLocError(null);
    setLocMessage(null);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setLocError('Location permission was denied. Pick your area from the list instead.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const { latitude, longitude } = pos.coords;
      let best = areas[0];
      let bestKm = Number.POSITIVE_INFINITY;
      for (const area of areas) {
        const km = haversineKm(latitude, longitude, area.lat, area.lng);
        if (km < bestKm) {
          bestKm = km;
          best = area;
        }
      }
      if (!best) return;
      setAreaId(best.id);
      setCoords({ lat: latitude, lng: longitude });
      setLocMessage(`Location found. Nearest area: ${best.name} (${formatDistance(bestKm)} away).`);
    } catch {
      setLocError('Could not get your location. Pick your area from the list instead.');
    } finally {
      setLocBusy(false);
    }
  }

  function submit() {
    setError(null);
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setError('Enter your name (at least 2 characters).');
      return;
    }
    const area = areas.find((a) => a.id === areaId);
    if (!area) {
      setError('Choose your area.');
      return;
    }
    onSave({
      userId: profile?.userId ?? generateId('usr'),
      name: trimmedName.slice(0, 60),
      phone: phone.trim().slice(0, 30),
      areaId: area.id,
      areaName: area.name,
      lat: coords?.lat ?? area.lat,
      lng: coords?.lng ?? area.lng,
    });
  }

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.inner}>
        <View style={styles.heroRow}>
          <View style={styles.logo}>
            <Text style={styles.logoText}>⚽</Text>
          </View>
          <View style={styles.flex}>
            <Text style={styles.brand}>Futsal Finder</Text>
            <Text style={styles.tagline}>Post a game. Find players nearby. Join the game.</Text>
          </View>
        </View>

        <Card style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>{isEditing ? 'Edit profile' : 'Set up your profile'}</Text>
            {isEditing && onCancel ? (
              <Pressable onPress={onCancel} hitSlop={10}>
                <Text style={styles.cancel}>Cancel</Text>
              </Pressable>
            ) : null}
          </View>
          <Text style={styles.cardText}>
            {isEditing
              ? 'Change your name, phone number or area.'
              : 'No password is needed. Your profile is saved on this device.'}
          </Text>

          <TextField
            label="Your name"
            value={name}
            onChangeText={setName}
            placeholder="e.g., Sujan Shrestha"
            maxLength={60}
            autoCapitalize="words"
          />
          <TextField
            label="Phone (optional)"
            value={phone}
            onChangeText={setPhone}
            placeholder="e.g., 98XXXXXXXX"
            keyboardType="phone-pad"
            maxLength={30}
            hint="The host sees your phone number when you send a join request."
          />

          <SectionLabel>Your area</SectionLabel>
          <View style={styles.chips}>
            {areas.map((area) => (
              <Chip
                key={area.id}
                label={area.name}
                selected={area.id === areaId}
                onPress={() => {
                  setAreaId(area.id);
                  setCoords(null);
                  setLocMessage(null);
                  setLocError(null);
                }}
              />
            ))}
          </View>

          <Button
            title={locBusy ? 'Getting location…' : 'Use my current location'}
            variant="secondary"
            onPress={useMyLocation}
            loading={locBusy}
            style={styles.locButton}
          />
          {locMessage ? <Text style={styles.locOk}>{locMessage}</Text> : null}
          {locError ? <Text style={styles.locError}>{locError}</Text> : null}
          {error ? <Text style={styles.formError}>{error}</Text> : null}

          <Button
            title={isEditing ? 'Save profile' : 'Start finding games'}
            onPress={submit}
            style={styles.submit}
          />
        </Card>

        <Text style={styles.footnote}>
          Find games near you. Set your area and a search range. Only players inside that range can
          see your game.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingVertical: 24,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 560,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 20,
  },
  logo: {
    width: 54,
    height: 54,
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: { fontSize: 28 },
  brand: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '800',
  },
  tagline: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 2,
  },
  card: {
    padding: 18,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  cardTitle: {
    color: colors.text,
    fontSize: 19,
    fontWeight: '800',
  },
  cancel: {
    color: colors.accent,
    fontSize: 15,
    fontWeight: '700',
  },
  cardText: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  locButton: { alignSelf: 'flex-start' },
  locOk: {
    color: colors.accent,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 10,
  },
  locError: {
    color: colors.warn,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 10,
  },
  formError: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '600',
    marginTop: 12,
  },
  submit: { marginTop: 18 },
  footnote: {
    color: colors.faint,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 18,
    paddingHorizontal: 12,
  },
});
