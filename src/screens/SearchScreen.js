import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, TextInput, Dimensions,
  Image, ActivityIndicator,
} from 'react-native';
import { supabase } from '../lib/supabase';
import { track } from '../lib/analytics';

const { width } = Dimensions.get('window');
const CARD_W = (width - 52) / 2;

const BREEDS = ['Golden Retriever', 'Labrador', 'French Bulldog', 'German Shepherd', 'Shih Tzu', 'Maine Coon', 'Persian Cat', 'Ragdoll'];
const FALLBACK_CITIES = ['Pune', 'Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai'];
const FALLBACK_EMOJI = { dog: '🐕', cat: '🐈' };

export default function SearchScreen({ navigate }) {
  const [listings,  setListings]  = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState('');
  const [query,     setQuery]     = useState('');
  const [typeFilter,setTypeFilter]= useState('all');
  const [sortBy,    setSortBy]    = useState('newest');
  const [searched,  setSearched]  = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data, error } = await supabase
          .from('listings')
          .select(`
            id, name, breed, type, gender, price, description,
            status, is_new, dob, photos, created_at,
            breeders (
              id, name, verified, city, city_lat, city_lng,
              member_since, user_id,
              users ( phone )
            )
          `)
          .eq('status', 'available')
          .order('created_at', { ascending: false });
        if (error) throw error;
        if (!cancelled) setListings(data || []);
      } catch (e) {
        if (!cancelled) setError('Could not load listings. Please try again.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  // Cities that actually have listings (fall back to the popular list)
  const cities = [...new Set(listings.map(l => l.breeders?.city).filter(Boolean))];
  const cityPills = cities.length > 0 ? cities : FALLBACK_CITIES;

  const results = listings.filter(l => {
    if (typeFilter === 'dogs' && l.type !== 'dog') return false;
    if (typeFilter === 'cats' && l.type !== 'cat') return false;
    if (query) {
      const q = query.toLowerCase();
      const matches =
        l.breed?.toLowerCase().includes(q) ||
        l.name?.toLowerCase().includes(q) ||
        l.breeders?.city?.toLowerCase().includes(q);
      if (!matches) return false;
    }
    return true;
  }).sort((a, b) => {
    if (sortBy === 'price_asc')  return (a.price || 0) - (b.price || 0);
    if (sortBy === 'price_desc') return (b.price || 0) - (a.price || 0);
    if (sortBy === 'verified')   return (b.breeders?.verified ? 1 : 0) - (a.breeders?.verified ? 1 : 0);
    return new Date(b.created_at) - new Date(a.created_at); // newest
  });

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor="#080a09" />

      <View style={s.header}>
        <Text style={s.title}>Search</Text>
      </View>

      {/* Search box */}
      <View style={s.searchWrap}>
        <View style={s.searchBar}>
          <Text style={s.searchIcon}>🔍</Text>
          <TextInput
            style={s.searchInput}
            placeholder="Breed, name, city..."
            placeholderTextColor="#7a8a7a"
            value={query}
            onChangeText={t => { setQuery(t); setSearched(true); }}
            onSubmitEditing={() => { if (query.trim()) track('search', { query: query.trim(), results: results.length }); }}
            returnKeyType="search"
            autoFocus={false}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => { setQuery(''); setSearched(false); }}>
              <Text style={{ color: '#7a8a7a', fontSize: 16 }}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filters */}
      <View style={s.filtersRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {[
            { key: 'all',  label: '🐾 All'   },
            { key: 'dogs', label: '🐕 Dogs'  },
            { key: 'cats', label: '🐈 Cats'  },
          ].map(f => (
            <TouchableOpacity
              key={f.key}
              style={[s.filterPill, typeFilter === f.key && s.filterPillActive]}
              onPress={() => { setTypeFilter(f.key); setSearched(true); }}
            >
              <Text style={[s.filterTxt, typeFilter === f.key && s.filterTxtActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}

          <View style={s.filterDivider} />

          {[
            { key: 'newest',     label: '✨ Newest'   },
            { key: 'price_asc',  label: '₹ Low→High' },
            { key: 'price_desc', label: '₹ High→Low' },
            { key: 'verified',   label: '✓ Verified'  },
          ].map(f => (
            <TouchableOpacity
              key={f.key}
              style={[s.filterPill, sortBy === f.key && s.filterPillActive]}
              onPress={() => setSortBy(f.key)}
            >
              <Text style={[s.filterTxt, sortBy === f.key && s.filterTxtActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>

        {/* Loading / error */}
        {loading && (
          <View style={s.centerBox}>
            <ActivityIndicator color="#72e85c" />
          </View>
        )}
        {error ? (
          <View style={s.centerBox}>
            <Text style={s.errorTxt}>{error}</Text>
          </View>
        ) : null}

        {/* Popular breeds (when not searching) */}
        {!loading && !searched && (
          <View style={s.section}>
            <Text style={s.secLabel}>POPULAR BREEDS</Text>
            <View style={s.breedWrap}>
              {BREEDS.map(b => (
                <TouchableOpacity key={b} style={s.breedPill} onPress={() => { setQuery(b); setSearched(true); }}>
                  <Text style={s.breedTxt}>{b}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={[s.secLabel, { marginTop: 20 }]}>BROWSE BY CITY</Text>
            <View style={s.cityWrap}>
              {cityPills.map(c => (
                <TouchableOpacity key={c} style={s.cityPill} onPress={() => { setQuery(c); setSearched(true); }}>
                  <Text style={s.cityTxt}>📍 {c}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Results */}
        {!loading && searched && (
          <View style={s.section}>
            <Text style={s.resultCount}>{results.length} results {query ? `for "${query}"` : ''}</Text>
            <View style={s.grid}>
              {results.map(item => {
                const photoUrl = item.photos?.[0] || null;
                const emoji    = FALLBACK_EMOJI[item.type] || '🐾';
                return (
                  <TouchableOpacity
                    key={item.id}
                    style={s.card}
                    onPress={() => navigate('listingDetail', { listing: item })}
                    activeOpacity={0.85}
                  >
                    <View style={s.cardImg}>
                      {photoUrl ? (
                        <Image source={{ uri: photoUrl }} style={s.cardPhoto} resizeMode="cover" />
                      ) : (
                        <Text style={s.cardEmoji}>{emoji}</Text>
                      )}
                      {item.breeders?.verified && (
                        <View style={s.verBadge}><Text style={s.verTxt}>✓</Text></View>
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
              })}
            </View>
            {results.length === 0 && (
              <View style={s.noResults}>
                <Text style={{ fontSize: 36, marginBottom: 12 }}>🔍</Text>
                <Text style={s.noResultsTxt}>No results found</Text>
                <Text style={s.noResultsSub}>Try a different breed or city</Text>
              </View>
            )}
          </View>
        )}

        <View style={{ height: 32 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:           { flex: 1, backgroundColor: '#080a09' },
  header:         { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 10 },
  title:          { color: '#eef2ee', fontSize: 22, fontWeight: '700' },
  searchWrap:     { paddingHorizontal: 16, marginBottom: 10 },
  searchBar:      { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: '#1d221d', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', paddingHorizontal: 14, paddingVertical: 12 },
  searchIcon:     { fontSize: 16 },
  searchInput:    { flex: 1, fontSize: 14, color: '#eef2ee' },
  filtersRow:     { marginBottom: 10 },
  filterPill:     { paddingHorizontal: 13, paddingVertical: 7, borderRadius: 100, backgroundColor: '#1d221d', borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  filterPillActive:{ backgroundColor: 'rgba(114,232,92,0.10)', borderColor: 'rgba(114,232,92,0.3)' },
  filterTxt:      { fontSize: 12, fontWeight: '500', color: '#7a8a7a' },
  filterTxtActive:{ color: '#72e85c' },
  filterDivider:  { width: 1, backgroundColor: 'rgba(255,255,255,0.1)', marginVertical: 4 },
  centerBox:      { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
  errorTxt:       { color: '#e24b4b', fontSize: 13, textAlign: 'center' },
  section:        { paddingHorizontal: 16, paddingTop: 6 },
  secLabel:       { color: '#7a8a7a', fontSize: 10, fontWeight: '700', letterSpacing: 1.5, marginBottom: 10 },
  breedWrap:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  breedPill:      { backgroundColor: '#1d221d', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  breedTxt:       { color: '#eef2ee', fontSize: 13 },
  cityWrap:       { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cityPill:       { backgroundColor: '#1d221d', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)' },
  cityTxt:        { color: '#eef2ee', fontSize: 13 },
  resultCount:    { color: '#7a8a7a', fontSize: 13, marginBottom: 14 },
  grid:           { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  card:           { width: CARD_W, backgroundColor: '#0f1210', borderRadius: 18, borderWidth: 1, borderColor: 'rgba(255,255,255,0.07)', overflow: 'hidden' },
  cardImg:        { height: 130, backgroundColor: '#1d221d', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  cardPhoto:      { width: '100%', height: '100%', position: 'absolute', top: 0, left: 0 },
  cardEmoji:      { fontSize: 54 },
  verBadge:       { position: 'absolute', top: 8, right: 8, backgroundColor: 'rgba(8,10,9,0.75)', borderRadius: 100, paddingHorizontal: 6, paddingVertical: 2 },
  verTxt:         { fontSize: 10, color: '#72e85c', fontWeight: '700' },
  cardInfo:       { padding: 10 },
  cardBreed:      { fontSize: 11, color: '#7a8a7a', marginBottom: 2 },
  cardName:       { fontSize: 14, fontWeight: '600', color: '#eef2ee', marginBottom: 5 },
  cardFoot:       { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardPrice:      { fontSize: 13, fontWeight: '600', color: '#72e85c' },
  cardDist:       { fontSize: 11, color: '#7a8a7a' },
  noResults:      { alignItems: 'center', paddingTop: 40 },
  noResultsTxt:   { color: '#eef2ee', fontSize: 17, fontWeight: '600', marginBottom: 6 },
  noResultsSub:   { color: '#7a8a7a', fontSize: 13 },
});
