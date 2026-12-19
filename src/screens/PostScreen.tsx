import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { api } from '../api';
import { Button, Card, Chip, SectionLabel, Stepper, TextField } from '../components/ui';
import { colors } from '../theme';
import type { Area, Profile, SkillLevel } from '../types';
import {
  friendlyError,
  isListingPast,
  minutesToTime,
  nextDays,
  timeSlots,
  timeToMinutes,
} from '../utils';

const SKILL_LEVELS: SkillLevel[] = ['Any', 'Beginner', 'Intermediate', 'Advanced'];
const START_SLOTS = timeSlots(6 * 60, 22 * 60); // 06:00 – 22:00, every 30 min

export function PostScreen({
  areas,
  profile,
  onPosted,
}: {
  areas: Area[];
  profile: Profile;
  onPosted: (listingId: string) => void;
}) {
  const days = useMemo(() => nextDays(14), []);
  const [title, setTitle] = useState('');
  const [venue, setVenue] = useState('');
  const [areaId, setAreaId] = useState(
    areas.find((a) => a.id === profile.areaId)?.id ?? areas[0]?.id ?? '',
  );
  const [date, setDate] = useState(days[1]?.date ?? days[0].date);
  const [startTime, setStartTime] = useState('18:00');
  const [endTime, setEndTime] = useState('19:00');
  const [playersNeeded, setPlayersNeeded] = useState(2);
  const [skillLevel, setSkillLevel] = useState<SkillLevel>('Any');
  const [fee, setFee] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const endSlots = useMemo(
    () => timeSlots(timeToMinutes(startTime) + 60, 23 * 60),
    [startTime],
  );

  function changeStart(next: string) {
    setStartTime(next);
    if (timeToMinutes(endTime) <= timeToMinutes(next)) {
      setEndTime(minutesToTime(timeToMinutes(next) + 60));
    }
  }

  function resetForm() {
    setTitle('');
    setVenue('');
    setDate(days[1]?.date ?? days[0].date);
    setStartTime('18:00');
    setEndTime('19:00');
    setPlayersNeeded(2);
    setSkillLevel('Any');
    setFee('');
    setNotes('');
  }

  async function submit() {
    setError(null);
    if (title.trim().length < 3) {
      setError('Title must be at least 3 characters. Example: “Need 2 players for 5-a-side”.');
      return;
    }
    if (venue.trim().length < 2) {
      setError('Enter the name of the futsal place.');
      return;
    }
    if (!areas.some((a) => a.id === areaId)) {
      setError('Choose the area of the futsal place.');
      return;
    }
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      setError('End time must be after the start time.');
      return;
    }
    if (isListingPast(date, endTime)) {
      setError('Choose a date and time in the future.');
      return;
    }
    const feeValue = fee.trim() === '' ? 0 : Number(fee);
    if (!Number.isFinite(feeValue) || feeValue < 0) {
      setError('Enter a valid fee. Enter 0 for a free game.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.createListing({
        hostId: profile.userId,
        hostName: profile.name,
        hostPhone: profile.phone,
        title: title.trim(),
        venue: venue.trim(),
        areaId,
        date,
        startTime,
        endTime,
        playersNeeded,
        skillLevel,
        feePerPlayer: feeValue,
        notes: notes.trim(),
      });
      resetForm();
      onPosted(res.listing.id);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.inner}>
        <Text style={styles.heading}>Post a game</Text>
        <Text style={styles.subheading}>
          Tell players what you need. Players within range of your area can find it in Find and
          send you a join request.
        </Text>

        <Card style={styles.card}>
          <SectionLabel>The game</SectionLabel>
          <TextField
            label="Title"
            value={title}
            onChangeText={setTitle}
            placeholder="e.g., Need 2 players for 5-a-side"
            maxLength={80}
          />
          <TextField
            label="Futsal place"
            value={venue}
            onChangeText={setVenue}
            placeholder="e.g., Kick Off Futsal"
            maxLength={80}
            autoCapitalize="words"
          />
          <Text style={styles.label}>Area</Text>
          <View style={styles.chipsWrap}>
            {areas.map((area) => (
              <Chip
                key={area.id}
                label={area.name}
                selected={area.id === areaId}
                onPress={() => setAreaId(area.id)}
              />
            ))}
          </View>
        </Card>

        <Card style={styles.card}>
          <SectionLabel>Date and time</SectionLabel>
          <Text style={styles.label}>Date</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.chipsRow}
          >
            {days.map((day) => (
              <Chip
                key={day.date}
                label={`${day.top}\n${day.bottom}`}
                selected={day.date === date}
                onPress={() => setDate(day.date)}
              />
            ))}
          </ScrollView>

          <Text style={styles.label}>Start time</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.chipsRow}
          >
            {START_SLOTS.map((slot) => (
              <Chip
                key={slot}
                label={slot}
                selected={slot === startTime}
                onPress={() => changeStart(slot)}
              />
            ))}
          </ScrollView>

          <Text style={styles.label}>End time</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.chipsRow}
          >
            {endSlots.map((slot) => (
              <Chip
                key={slot}
                label={slot}
                selected={slot === endTime}
                onPress={() => setEndTime(slot)}
              />
            ))}
          </ScrollView>
        </Card>

        <Card style={styles.card}>
          <SectionLabel>Players and cost</SectionLabel>
          <Text style={styles.label}>Players needed</Text>
          <Stepper value={playersNeeded} onChange={setPlayersNeeded} min={1} max={30} />
          <Text style={styles.hint}>How many more players do you need for this game?</Text>

          <Text style={styles.label}>Skill level</Text>
          <View style={styles.chipsWrap}>
            {SKILL_LEVELS.map((level) => (
              <Chip
                key={level}
                label={level}
                selected={level === skillLevel}
                onPress={() => setSkillLevel(level)}
              />
            ))}
          </View>

          <TextField
            label="Fee per player (Rs)"
            value={fee}
            onChangeText={(text) => setFee(text.replace(/[^0-9]/g, '').slice(0, 6))}
            placeholder="0"
            keyboardType="numeric"
            hint="Enter 0 for a free game."
            style={styles.feeField}
          />
          <TextField
            label="Notes (optional)"
            value={notes}
            onChangeText={setNotes}
            placeholder="e.g., Bibs provided. Bring futsal shoes."
            multiline
            maxLength={300}
          />

          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button title="Post game" onPress={submit} loading={submitting} style={styles.submit} />
          <Text style={styles.hint}>
            You post as {profile.name}. Players send you requests, and you accept or decline them on
            the game page.
          </Text>
        </Card>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, width: '100%', maxWidth: 720, alignSelf: 'center' },
  content: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 32,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 720,
  },
  heading: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
    marginBottom: 6,
  },
  subheading: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 16,
  },
  card: {
    marginBottom: 14,
  },
  label: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 8,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chipsRow: {
    gap: 8,
    paddingRight: 8,
  },
  hint: {
    color: colors.faint,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
  feeField: {
    marginTop: 16,
  },
  error: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
    marginBottom: 10,
  },
  submit: {
    marginTop: 4,
  },
});
