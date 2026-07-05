import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, TextInput, Dimensions,
  RefreshControl, Image, ActivityIndicator,
} from 'react-native';
import { supabase } from '../lib/supabase';

const { width } = Dimensions.get('window');
const CARD_W = (width - 52) / 2;

const FALLBACK_EMOJI = { dog: '🐕', cat: '🐈' };

function PetCard({ item, onPress }) {
  const photoUrl  = item.photos?.[0] || null;
  const emoji     = FALLBACK_EMOJI[item.type] || '🐾';

  return (
    <TouchableOpacity style={s.card} onPress={onPress} activeOpacity={0.85}>
      <View style={s.cardImg}>
        {photoUrl ? (
          <Image
            source={{ uri: photoUrl }}
            style={s.cardPhoto}
            resizeMode="cover"
          />
        ) : (
          <Text style={s.cardEmoji}>{emoji}</Text>
        )}
        {item.is_new && (
          <View style={s.newBadge}><Text style={s.newTxt}>NEW</Text></View>
        )}
        {item.breeders?.verified && (
          <View style={s.verBadge}><Text style={s.verTxt}>✓ Verified</Text></View>
        )}
      </View>
      <View style={s.cardInfo}>
        <Text style={s.cardBreed} numberOfLines={1}>{item.breed}</Text>
        <Text style={s.cardName}>{item.name}</Text>
        <View style={s.cardFoot}>
          <Text style={s.cardPrice}>₹{(item.price || 0).toLocaleString()}</Text>
          <Text style={s.cardDist}>{item.breeders?.city || ''}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

function SkeletonCard() {
  return (
    <View style={[s.card, { opacity: 0.35 }]}>
      <View style={[s.cardImg, { backgroundColor: '#1d221d' }]} />
      <View style={s.cardInfo}>
        <View style={{ height: 10, backgroundColor: '#1d221d', borderRadius: 4, marginBottom: 6, width: '60%' }} />
        <View style={{ height: 13, backgroundColor: '#1d221d', borderRadius: 4, marginBottom: 8, width: '80%' }} />
        <View style={{ height: 10, backgroundColor: '#1d221d', borderRadius: 4, width: '50%' }} />
      </View>
    </View>
  );
}

const PAGE = 20;

export default function HomeScreen({ navigate, user }) {
  const [listings,   setListings]   = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore,setLoadingMore]= useState(false);
  const [hasMore,    setHasMore]    = useState(false);
  const [activeType, setActiveType] = useState('all');
  const [searchTxt,  setSearchTxt]  = useState('');
  const [error,      setError]      = useState('');

  const avatarLetter = user?.name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || 'U';

  const fetchListings = useCallback(async (reset = true) => {
    if (reset) setError('');
    else setLoadingMore(true);
    try {
      const from = reset ? 0 : listings.length;
      let query = supabase
        .from('listings')
        .select(`
          id, name, breed, type, gender, price, description,
          status, is_new, dob, photos, created_at,
          breeders (
            id, name, verified, city, city_lat, city_lng,
            member_since, user_id
          )
        `)
        .eq('status', 'available')
        .order('created_at', { ascending: false })
        .range(from, from + PAGE - 1);

      if (activeType === 'dogs') query = query.eq('type', 'dog');
      if (activeType === 'cats') query = query.eq('type', 'cat');

      const { data, error } = await query;
      if (error) throw error;
      const rows = data || [];
      setListings(prev => (reset ? rows : [...prev, ...rows]));
      setHasMore(rows.length === PAGE);
    } catch (err) {
      if (reset) setError('Could not load listings. Pull down to retry.');
    } finally {
      setLoading(false);
      setRefreshing(false);
      setLoadingMore(false);
    }
  }, [activeType, listings.length]);

  useEffect(() => {
    setLoading(true);
    fetchListings(true);
  }, [activeType]);

  const onRefresh = () => { setRefreshing(true); fetchListings(true); };

  const filtered = listings.filter(l => {
    if (!searchTxt) return true;
    const q = searchTxt.toLowerCase();
    return (
      l.name?.toLowerCase().includes(q) ||
      l.breed?.toLowerCase().includes(q) ||
      l.breeders?.city?.toLowerCase().includes(q)
    );
  });

  const newArrivals = filtered.filter(l => l.is_new);
  const rest        = filtered.filter(l => !l.is_new);

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#72e85c" colors={['#72e85c']} />
        }
      >
        {/* Header */}
        <View style={s.header}>
          <View>
            <Text style={s.greet}>Good morning 👋</Text>
            <Text style={s.title}>
              Find your <Text style={s.titleGreen}>family</Text>{'\n'}member
            </Text>
          </View>
          <TouchableOpacity style={s.avatar} onPress={() => navigate('profile')}>
            <Text style={s.avatarTxt}>{avatarLetter}</Text>
          </TouchableOpacity>
        </View>

        {/* Search */}
        <View style={s.searchBar}>
          <Text style={s.searchIcon}>🔍</Text>
          <TextInput
            style={s.searchInput}
            placeholder="Search breed, city..."
            placeholderTextColor="#7a8a7a"
            value={searchTxt}
            onChangeText={setSearchTxt}
          />
          {searchTxt.length > 0 && (
            <TouchableOpacity onPress={() => setSearchTxt('')}>
              <Text style={{ color: '#7a8a7a', fontSize: 16 }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Category pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={s.catScroll}
          contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
        >
          {[
            { key: 'all',  label: '🐾 All'  },
            { key: 'dogs', label: '🐕 Dogs' },
            { key: 'cats', label: '🐈 Cats' },
          ].map(cat => (
            <TouchableOpacity
              key={cat.key}
              style={[s.catPill, activeType === cat.key && s.catPillActive]}
              onPress={() => setActiveType(cat.key)}
            >
              <Text style={[s.catTxt, activeType === cat.key && s.catTxtActive]}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Error */}
        {error ? (
          <View style={s.errorBox}>
            <Text style={s.errorTxt}>{error}</Text>
          </View>
        ) : null}

        {/* Loading skeletons */}
        {loading && (
          <>
            <View style={s.secHeader}>
              <Text style={s.secTitle}>Loading...</Text>
            </View>
            <View style={s.grid}>
              {[1,2,3,4].map(i => <SkeletonCard key={i} />)}
            </View>
          </>
        )}

        {/* New Arrivals */}
        {!loading && newArrivals.length > 0 && (
          <>
            <View style={s.secHeader}>
              <Text style={s.secTitle}>New Arrivals ✨</Text>
            </View>
            <View style={s.grid}>
              {newArrivals.map(item => (
                <PetCard
                  key={item.id}
                  item={item}
                  onPress={() => navigate('listingDetail', { listing: item })}
                />
              ))}
            </View>
          </>
        )}

        {/* All Listings */}
        {!loading && rest.length > 0 && (
          <>
            <View style={[s.secHeader, { marginTop: 20 }]}>
              <Text style={s.secTitle}>All Listings</Text>
            </View>
            <View style={s.grid}>
              {rest.map(item => (
                <PetCard
                  key={item.id}
                  item={item}
                  onPress={() => navigate('listingDetail', { listing: item })}
                />
              ))}
            </View>
          </>
        )}

        {/* Empty state */}
        {!loading && filtered.length === 0 && !error && (
          <View style={s.empty}>
            <Text style={{ fontSize: 40, marginBottom: 12 }}>🐾</Text>
            <Text style={s.emptyTitle}>No listings found</Text>
            <Text style={s.emptySub}>Try a different filter or pull down to refresh</Text>
          </View>
        )}

        {/* Load more (only while browsing, not while searching) */}
        {!loading && hasMore && !searchTxt && (
          <TouchableOpacity style={s.loadMoreBtn} onPress={() => fetchListings(false)} disabled={loadingMore}>
            {loadingMore
              ? <ActivityIndicator color="#72e85c" />
              : <Text style={s.loadMoreTxt}>Load more</Text>}
          </TouchableOpacity>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:        { flex: 1, backgroundColor: '#080a09' },
  header:      { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', padding: 20, paddingTop: 16 },
  greet:       { fontSize: 13, color: '#7a8a7a', marginBottom: 2 },
  title:       { fontSize: 26, fontWeight: '700', color: '#eef2ee', letterSpacing: -0.5, lineHeight: 32 },
  titleGreen:  { color: '#72e85c' },
  avatar:      { width: 42, height: 42, borderRadius: 21, backgroundColor: '#72e85c', alignItems: 'center', justifyContent: 'center' },
  avatarTxt:   { fontSize: 16, fontWeight: '700', color: '#080a09' },
  searchBar:   { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#1d221d', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', paddingHorizontal: 14, paddingVertical: 11, marginHorizontal: 20, marginBottom: 16 },
  searchIcon:  { fontSize: 17 },
  searchInput: { flex: 1, fontSize: 14, color: '#eef2ee' },
  catScroll:   { marginBottom: 16 },
  catPill:     { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 100, backgroundColor: '#1d221d', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  catPillActive:  { backgroundColor: 'rgba(114,232,92,0.10)', borderColor: 'rgba(114,232,92,0.3)' },
  catTxt:      { fontSize: 13, fontWeight: '500', color: '#7a8a7a' },
  catTxtActive:{ color: '#72e85c' },
  secHeader:   { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, marginTop: 20, marginBottom: 12 },
  secTitle:    { fontSize: 16, fontWeight: '600', color: '#eef2ee' },
  grid:        { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20, gap: 12 },
  card:        { width: CARD_W, backgroundColor: '#0f1210', borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', overflow: 'hidden' },
  cardImg:     { height: 140, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  cardPhoto:   { width: '100%', height: '100%', position: 'absolute', top: 0, left: 0 },
  cardEmoji:   { fontSize: 58 },
  newBadge:    { position: 'absolute', top: 8, left: 8, backgroundColor: '#c8a84a', borderRadius: 100, paddingHorizontal: 8, paddingVertical: 2 },
  newTxt:      { fontSize: 10, fontWeight: '700', color: '#080a09' },
  verBadge:    { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(8,10,9,0.75)', borderRadius: 100, paddingHorizontal: 7, paddingVertical: 3 },
  verTxt:      { fontSize: 10, color: '#72e85c', fontWeight: '600' },
  cardInfo:    { padding: 10 },
  cardBreed:   { fontSize: 12, color: '#7a8a7a', marginBottom: 2 },
  cardName:    { fontSize: 15, fontWeight: '600', color: '#eef2ee', marginBottom: 6 },
  cardFoot:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardPrice:   { fontSize: 14, fontWeight: '600', color: '#72e85c' },
  cardDist:    { fontSize: 11, color: '#7a8a7a' },
  errorBox:    { marginHorizontal: 20, marginTop: 10, backgroundColor: 'rgba(226,75,75,0.08)', borderRadius: 10, padding: 12, borderWidth: 1, borderColor: 'rgba(226,75,75,0.2)' },
  errorTxt:    { color: '#e24b4b', fontSize: 13, textAlign: 'center' },
  empty:       { alignItems: 'center', paddingTop: 60, paddingHorizontal: 40 },
  emptyTitle:  { color: '#eef2ee', fontSize: 18, fontWeight: '600', marginBottom: 8 },
  emptySub:    { color: '#7a8a7a', fontSize: 14, textAlign: 'center', lineHeight: 20 },
  loadMoreBtn: { alignSelf: 'center', marginTop: 20, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(114,232,92,0.3)', backgroundColor: 'rgba(114,232,92,0.06)' },
  loadMoreTxt: { color: '#72e85c', fontSize: 14, fontWeight: '600' },
});