import { useState, useMemo } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import type { DiscoverySalonDto, LiveQueueInfo } from '@soliton/api-contract';
import { useDiscovery } from '../../src/hooks/useDiscovery';
import { useLocation } from '../../src/hooks/useLocation';
import { useAppStore } from '../../src/stores/appStore';
import { formatDistanceMeters } from '../../src/services/location.service';
import { PuffMascot, puffText, usePuffMessage, usePuffSettings } from '@soliton/ui';
import { ApiError } from '@soliton/api-client';
import { P } from '../../src/theme/palette';


function greeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function queueLabel(q: LiveQueueInfo): string {
  if (!q.available) return 'No queue info';
  if (q.etaMinutes === null || q.etaMinutes <= 0) return 'Join now';
  if (q.etaMinutes <= 5) return '≤5 min wait';
  if (q.etaMinutes <= 15) return `~${q.etaMinutes} min`;
  return `~${q.etaMinutes} min wait`;
}

function WaitBadge({ salon }: { salon: DiscoverySalonDto }) {
  const isOpen = salon.openState === 'open';
  const q = salon.liveQueue;
  const isAvailNow = isOpen && q.available && (q.etaMinutes === null || q.etaMinutes <= 5);
  const isClosed = salon.openState === 'closed' || salon.openState === 'unconfigured';

  const bg = isClosed ? P.surface2
    : isAvailNow ? P.successSoft
    : q.available && q.etaMinutes !== null && q.etaMinutes > 30 ? P.dangerSoft
    : P.warningSoft;

  const color = isClosed ? P.inkFaint
    : isAvailNow ? P.success
    : q.available && q.etaMinutes !== null && q.etaMinutes > 30 ? P.danger
    : P.warning;

  const label = isClosed ? 'Closed'
    : !isOpen ? 'Closed'
    : queueLabel(q);

  return (
    <View style={[styles.waitBadge, { backgroundColor: bg }]}>
      <View style={[styles.waitDot, { backgroundColor: color }]} />
      <Text style={[styles.waitText, { color }]}>{label}</Text>
    </View>
  );
}

function SalonCard({
  salon,
  onSave,
  saved,
}: {
  salon: DiscoverySalonDto;
  onSave: () => void;
  saved: boolean;
}) {
  const router = useRouter();
  const preview = salon.servicePreview.slice(0, 3).map((s) => s.name).join(' · ');

  return (
    <Pressable
      style={styles.card}
      onPress={() => router.push(`/salon/${salon.id}`)}
      accessibilityRole="button"
    >
      <View style={styles.imageContainer}>
        {salon.photoUrl ? (
          <Image source={{ uri: salon.photoUrl }} style={styles.cardImage} resizeMode="cover" />
        ) : (
          <View style={[styles.cardImage, styles.cardImagePlaceholder]}>
            <Text style={{ fontSize: 40 }}>✂️</Text>
          </View>
        )}
        <Pressable
          style={styles.saveBtn}
          onPress={onSave}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={saved ? 'Remove from saved' : 'Save salon'}
        >
          <Text style={{ fontSize: 20 }}>{saved ? '❤️' : '🤍'}</Text>
        </Pressable>
        {salon.rating && (
          <View style={styles.ratingBadge}>
            <Text style={styles.ratingText}>⭐ {salon.rating.average.toFixed(1)}</Text>
          </View>
        )}
      </View>

      <View style={styles.cardBody}>
        <View style={styles.cardRow}>
          <Text style={styles.salonName} numberOfLines={1}>{salon.name}</Text>
          <WaitBadge salon={salon} />
        </View>

        {preview ? (
          <Text style={styles.tagsText} numberOfLines={1}>{preview}</Text>
        ) : null}

        <View style={[styles.cardRow, { marginTop: 10 }]}>
          {salon.distanceMeters != null && (
            <Text style={styles.distText}>
              📍 {formatDistanceMeters(salon.distanceMeters)}
            </Text>
          )}
          {salon.liveQueue.available && salon.liveQueue.totalWaiting > 0 && (
            <Text style={styles.queueInfo}>
              {salon.liveQueue.totalWaiting}{' '}
              {salon.liveQueue.totalWaiting === 1 ? 'person' : 'people'} waiting
            </Text>
          )}
        </View>

        <Pressable
          style={styles.viewBtn}
          onPress={() => router.push(`/salon/${salon.id}`)}
          accessibilityRole="button"
        >
          <Text style={styles.viewBtnText}>View Salon</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

function SectionRow({ salons, savedIds, onSave }: {
  salons: DiscoverySalonDto[];
  savedIds: Set<string>;
  onSave: (id: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: 20, gap: 12, paddingVertical: 4 }}
    >
      {salons.map((s) => (
        <View key={s.id} style={{ width: 280 }}>
          <SalonCard salon={s} saved={savedIds.has(s.id)} onSave={() => onSave(s.id)} />
        </View>
      ))}
    </ScrollView>
  );
}

export default function DiscoverScreen() {
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');
  // Persisted, so a favourite survives leaving the screen. It used to be component
  // state, which meant the heart forgot everything on unmount.
  const savedSalonIds = useAppStore((state) => state.savedSalonIds);
  const toggleSavedSalon = useAppStore((state) => state.toggleSavedSalon);
  const savedIds = useMemo(() => new Set(savedSalonIds), [savedSalonIds]);

  const { location, loading: locLoading } = useLocation();

  const filters = useMemo(() => ({
    q: query.trim() || undefined,
    lat: location?.latitude,
    lng: location?.longitude,
    radiusKm: location ? 10 : undefined,
    sort: 'nearest' as const,
    limit: 30,
  }), [query, location]);

  const { data, isLoading, isError, error, refetch } = useDiscovery(filters);
  const offline = error instanceof ApiError && error.status === 0;
  const salons = data?.items ?? [];

  const availableNow = useMemo(
    () => salons.filter(
      (s) => s.openState === 'open' && s.liveQueue.available &&
        (s.liveQueue.etaMinutes === null || s.liveQueue.etaMinutes <= 5),
    ),
    [salons],
  );

  const toggleSave = toggleSavedSalon;

  // Favourites live here as a section rather than a fourth tab: Part 6 specifies three
  // primary tabs, and the old Saved tab read from a hardcoded fixture list.
  const favourites = useMemo(
    () => salons.filter((salon) => savedIds.has(salon.id)),
    [salons, savedIds],
  );

  const showLoading = isLoading || locLoading;
  // Puff greets once per session (policy-limited, dismissible); never while loading/erroring.
  const { locale: puffLocale } = usePuffSettings();
  const welcome = usePuffMessage(!showLoading && !isError ? 'customer.welcome' : null);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <FlatList
        data={salons}
        keyExtractor={(item) => item.id}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={
          <View>
            {/* Greeting + location */}
            <View style={styles.header}>
              <View>
                <Text style={styles.greeting}>{greeting()} 👋</Text>
                <Text style={styles.greetingSub}>Where do you want to go?</Text>
              </View>
              <View style={styles.locationChip}>
                <Text style={styles.locationText}>
                  {location ? '📍 Near you' : '📍 All salons'}
                </Text>
              </View>
            </View>

            {welcome.message && (
              <View style={styles.puffRow}>
                <PuffMascot
                  state={welcome.message.state}
                  size={64}
                  layout="row"
                  message={welcome.message.text}
                  onDismissMessage={welcome.dismiss}
                />
              </View>
            )}

            {/* Search */}
            <View style={styles.searchRow}>
              <View style={styles.searchBar}>
                <Text style={styles.searchIcon}>🔍</Text>
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search salons, services..."
                  placeholderTextColor={P.inkFaint}
                  value={query}
                  onChangeText={setQuery}
                  returnKeyType="search"
                />
                {query.length > 0 && (
                  <Pressable onPress={() => setQuery('')} hitSlop={8}>
                    <Text style={{ fontSize: 16, color: P.inkFaint }}>✕</Text>
                  </Pressable>
                )}
              </View>
            </View>

            {/* Favourites — only the ones present in the current result set, so a
                favourite that is out of range is not rendered with stale details. */}
            {favourites.length > 0 && (
              <View style={{ marginBottom: 20 }}>
                <Text style={styles.sectionTitle}>Your favourites</Text>
                <SectionRow salons={favourites} savedIds={savedIds} onSave={toggleSave} />
              </View>
            )}

            {/* Available Now section */}
            {!showLoading && availableNow.length > 0 && (
              <View style={styles.smartSection}>
                <View style={styles.sectionRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={styles.availDot} />
                    <Text style={styles.sectionTitle}>Available Now</Text>
                  </View>
                  <Text style={styles.resultCount}>{availableNow.length} open</Text>
                </View>
                <SectionRow salons={availableNow} savedIds={savedIds} onSave={toggleSave} />
              </View>
            )}

            {/* Main section heading */}
            <View style={[styles.sectionRow, { paddingHorizontal: 20, marginTop: 12 }]}>
              <Text style={styles.sectionTitle}>
                {location ? 'Nearest Salons' : 'All Salons'}
              </Text>
              {!showLoading && (
                <Text style={styles.resultCount}>{salons.length} found</Text>
              )}
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <SalonCard
            salon={item}
            saved={savedIds.has(item.id)}
            onSave={() => toggleSave(item.id)}
          />
        )}
        ListEmptyComponent={
          showLoading ? (
            <View style={styles.emptyState}>
              <PuffMascot state="searching" size="medium" />
              <Text style={styles.emptyBody}>{puffText('customer.searching', puffLocale)}</Text>
              <ActivityIndicator size="small" color={P.accent} />
            </View>
          ) : isError ? (
            <View style={styles.emptyState}>
              <PuffMascot state={offline ? 'offline' : 'error'} size="medium" />
              <Text style={styles.emptyTitle}>{offline ? "You're offline" : "Couldn't load salons"}</Text>
              <Text style={styles.emptyBody}>
                {puffText(offline ? 'customer.offline' : 'customer.error', puffLocale)}
              </Text>
              <Pressable
                onPress={() => void refetch()}
                style={styles.retryBtn}
                accessibilityRole="button"
              >
                <Text style={styles.retryText}>Retry</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.emptyState}>
              <PuffMascot state="confused" size="medium" />
              <Text style={styles.emptyTitle}>No salons found</Text>
              <Text style={styles.emptyBody}>{puffText('customer.no_results', puffLocale)}</Text>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: P.bg,
  },
  puffRow: {
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  listContent: {
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  greeting: {
    fontSize: 22,
    fontWeight: '700',
    color: P.ink,
  },
  greetingSub: {
    fontSize: 14,
    color: P.inkSoft,
    marginTop: 2,
  },
  locationChip: {
    borderWidth: 1,
    borderColor: P.line,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: P.surface,
  },
  locationText: {
    fontSize: 13,
    color: P.accent,
    fontWeight: '600',
  },
  searchRow: {
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: P.surface,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: P.line,
    gap: 10,
    elevation: 2,
    shadowColor: P.ink,
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  searchIcon: {
    fontSize: 18,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: P.ink,
  },
  smartSection: {
    marginBottom: 4,
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
    paddingBottom: 8,
  },
  availDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: P.success,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: P.ink,
  },
  resultCount: {
    fontSize: 13,
    color: P.inkFaint,
  },
  card: {
    marginHorizontal: 20,
    marginBottom: 16,
    backgroundColor: P.surface,
    borderRadius: 20,
    overflow: 'hidden',
    elevation: 3,
    shadowColor: P.ink,
    shadowOpacity: 0.07,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
  },
  imageContainer: {
    height: 190,
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  cardImagePlaceholder: {
    backgroundColor: P.surface2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(255,255,255,0.9)',
    borderRadius: 20,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ratingBadge: {
    position: 'absolute',
    bottom: 10,
    left: 12,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  ratingText: {
    color: P.onAccent,
    fontSize: 12,
    fontWeight: '700',
  },
  cardBody: {
    padding: 16,
  },
  cardRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  salonName: {
    fontSize: 17,
    fontWeight: '700',
    color: P.ink,
    flex: 1,
    marginRight: 8,
  },
  waitBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 5,
  },
  waitDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  waitText: {
    fontSize: 12,
    fontWeight: '700',
  },
  tagsText: {
    fontSize: 13,
    color: P.inkFaint,
    marginTop: 4,
  },
  distText: {
    fontSize: 13,
    color: P.inkFaint,
  },
  queueInfo: {
    fontSize: 12,
    color: P.inkFaint,
  },
  viewBtn: {
    marginTop: 14,
    backgroundColor: P.accentFill,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  viewBtnText: {
    color: P.onAccent,
    fontWeight: '700',
    fontSize: 15,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 12,
  },
  emptyIcon: {
    fontSize: 48,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: P.ink,
  },
  emptyBody: {
    fontSize: 14,
    color: P.inkFaint,
  },
  retryBtn: {
    marginTop: 8,
    backgroundColor: P.accentFill,
    borderRadius: 20,
    paddingHorizontal: 28,
    paddingVertical: 12,
  },
  retryText: {
    color: P.onAccent,
    fontWeight: '700',
    fontSize: 15,
  },
});
