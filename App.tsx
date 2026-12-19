import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  BackHandler,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { api, getApiBase, setApiBase } from './src/api';
import { Button, ErrorBox } from './src/components/ui';
import { ActivityScreen } from './src/screens/ActivityScreen';
import { FindScreen } from './src/screens/FindScreen';
import { ListingDetailScreen } from './src/screens/ListingDetailScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { PostScreen } from './src/screens/PostScreen';
import { loadApiUrl, loadProfile, saveApiUrl, saveProfile } from './src/storage';
import { colors, radius } from './src/theme';
import type { Area, Profile } from './src/types';
import { friendlyError } from './src/utils';

type Tab = 'find' | 'post' | 'activity';

const TABS: { key: Tab; icon: string; label: string }[] = [
  { key: 'find', icon: '🔍', label: 'Find' },
  { key: 'post', icon: '➕', label: 'Post' },
  { key: 'activity', icon: '🎒', label: 'My games' },
];

const NO_AREAS: Area[] = [];

export default function App() {
  const [boot, setBoot] = useState<'loading' | 'ready' | 'error'>('loading');
  const [bootError, setBootError] = useState('');
  const [areas, setAreas] = useState<Area[]>(NO_AREAS);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editingProfile, setEditingProfile] = useState(false);
  const [tab, setTab] = useState<Tab>('find');
  const [openListing, setOpenListing] = useState<{
    id: string;
    point: { lat: number; lng: number } | null;
  } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);
  const [apiInput, setApiInput] = useState('');
  const [apiError, setApiError] = useState<string | null>(null);

  const bootstrap = useCallback(async () => {
    setBoot('loading');
    setBootError('');
    try {
      const savedUrl = await loadApiUrl();
      if (savedUrl) setApiBase(savedUrl);
      setApiInput(getApiBase());
      const [areasRes, saved] = await Promise.all([api.getAreas(), loadProfile()]);
      setAreas(areasRes.areas);
      setProfile(saved);
      setBoot('ready');
    } catch (e) {
      setBootError(friendlyError(e));
      setBoot('error');
    }
  }, []);

  const saveApiAddress = useCallback(async () => {
    const cleaned = apiInput.trim().replace(/\/+$/, '');
    if (!/^https?:\/\/[^\s/]+/i.test(cleaned)) {
      setApiError('Enter a full address that starts with http:// or https://');
      return;
    }
    setApiError(null);
    setApiBase(cleaned);
    await saveApiUrl(cleaned);
    await bootstrap();
  }, [apiInput, bootstrap]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    if (!openListing) return;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpenListing(null);
      setRefreshKey((k) => k + 1);
      return true;
    });
    return () => sub.remove();
  }, [openListing]);

  const bumpRefresh = useCallback(() => setRefreshKey((k) => k + 1), []);

  async function handleSaveProfile(next: Profile) {
    setProfile(next);
    setEditingProfile(false);
    await saveProfile(next);
    bumpRefresh();
  }

  function selectTab(next: Tab) {
    setTab(next);
    bumpRefresh();
  }

  function openListingById(id: string, point: { lat: number; lng: number } | null = null) {
    setOpenListing({ id, point });
  }

  function closeListing() {
    setOpenListing(null);
    bumpRefresh();
  }

  if (boot === 'loading') {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar style="light" />
        <View style={styles.bootBox}>
          <View style={styles.logoBig}>
            <Text style={styles.logoBigText}>⚽</Text>
          </View>
          <Text style={styles.bootTitle}>Futsal Finder</Text>
          <ActivityIndicator color={colors.accent} style={{ marginTop: 14 }} />
        </View>
      </SafeAreaView>
    );
  }

  if (boot === 'error') {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar style="light" />
        <View style={styles.bootBox}>
          <View style={styles.errorWrap}>
            <ErrorBox message={`Cannot load the app data. ${bootError}`} />
            <Text style={styles.apiLabel}>Server address</Text>
            <TextInput
              value={apiInput}
              onChangeText={setApiInput}
              placeholder="https://your-api-address.com"
              placeholderTextColor={colors.faint}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.apiInput}
            />
            <Text style={styles.apiHint}>
              On a phone, enter the address of your Futsal Finder API server, for example
              https://futsal-api.example.com. Then try again.
            </Text>
            {apiError ? <Text style={styles.apiError}>{apiError}</Text> : null}
            <Button title="Save address and try again" onPress={saveApiAddress} />
            <Button
              title="Try again"
              variant="secondary"
              onPress={bootstrap}
              style={styles.apiRetry}
            />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (!profile || editingProfile) {
    return (
      <SafeAreaView style={styles.root}>
        <StatusBar style="light" />
        <OnboardingScreen
          areas={areas}
          profile={profile}
          onSave={handleSaveProfile}
          onCancel={editingProfile ? () => setEditingProfile(false) : undefined}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <View style={styles.shell}>
        <View
          style={styles.shellContent}
          aria-hidden={!!openListing}
        >
        <View style={styles.headerWrap}>
          <View style={styles.header}>
            <View style={styles.brandRow}>
              <View style={styles.brandDot}>
                <Text style={styles.brandEmoji}>⚽</Text>
              </View>
              <Text style={styles.brandName}>Futsal Finder</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Edit profile"
              onPress={() => setEditingProfile(true)}
              style={({ pressed }) => [styles.profileBtn, pressed && { opacity: 0.8 }]}
            >
              <Text style={styles.profileName} numberOfLines={1}>
                {profile.name.split(' ')[0]}
              </Text>
              <Text style={styles.profileArea} numberOfLines={1}>
                📍 {profile.areaName}
              </Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.body}>
          <View style={[styles.tabPane, tab !== 'find' && styles.hidden]}>
            <FindScreen
              key={`${profile.userId}:${profile.areaId}:${profile.lat}:${profile.lng}`}
              areas={areas}
              profile={profile}
              refreshKey={refreshKey}
              onOpenListing={openListingById}
              onGoPost={() => selectTab('post')}
            />
          </View>
          <View style={[styles.tabPane, tab !== 'post' && styles.hidden]}>
            <PostScreen
              areas={areas}
              profile={profile}
              onPosted={(id) => {
                setTab('activity');
                bumpRefresh();
                setOpenListing({ id, point: null });
              }}
            />
          </View>
          <View style={[styles.tabPane, tab !== 'activity' && styles.hidden]}>
            <ActivityScreen
              profile={profile}
              refreshKey={refreshKey}
              onOpenListing={(id) => openListingById(id)}
              onGoFind={() => selectTab('find')}
              onGoPost={() => selectTab('post')}
            />
          </View>
        </View>

        <View style={styles.tabBarWrap}>
          <View style={styles.tabBar}>
            {TABS.map((t) => {
              const active = tab === t.key;
              return (
                <Pressable
                  key={t.key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => selectTab(t.key)}
                  style={({ pressed }) => [styles.tabBtn, pressed && { opacity: 0.75 }]}
                >
                  <Text style={[styles.tabIcon, !active && { opacity: 0.6 }]}>{t.icon}</Text>
                  <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>{t.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        </View>

        {openListing ? (
          <View style={styles.detailOverlay}>
            <ListingDetailScreen
              key={openListing.id}
              listingId={openListing.id}
              profile={profile}
              point={openListing.point}
              onBack={closeListing}
              onChanged={bumpRefresh}
            />
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  shell: {
    flex: 1,
  },
  shellContent: {
    flex: 1,
  },
  bootBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logoBig: {
    width: 72,
    height: 72,
    borderRadius: radius.xl,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoBigText: { fontSize: 38 },
  bootTitle: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '800',
    marginTop: 14,
  },
  errorWrap: {
    width: '100%',
    maxWidth: 460,
  },
  apiLabel: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 6,
  },
  apiInput: {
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
  apiHint: {
    color: colors.faint,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 6,
    marginBottom: 14,
  },
  apiError: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 10,
  },
  apiRetry: {
    marginTop: 10,
  },
  headerWrap: {
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 10,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexShrink: 1,
  },
  brandDot: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandEmoji: { fontSize: 18 },
  brandName: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  profileBtn: {
    alignItems: 'flex-end',
    paddingVertical: 4,
    paddingLeft: 10,
    maxWidth: '48%',
  },
  profileName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '800',
  },
  profileArea: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 1,
  },
  body: {
    flex: 1,
  },
  tabPane: {
    flex: 1,
  },
  hidden: {
    display: 'none',
  },
  tabBarWrap: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.bg,
  },
  tabBar: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 6,
    gap: 2,
  },
  tabIcon: {
    fontSize: 20,
  },
  tabLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
  },
  tabLabelActive: {
    color: colors.accent,
    fontWeight: '800',
  },
  detailOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: colors.bg,
  },
});
