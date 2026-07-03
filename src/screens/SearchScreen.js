import React, { useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity,
  StyleSheet, SafeAreaView, StatusBar, TextInput, Dimensions,
} from 'react-native';
import { LISTINGS } from '../data/mockListings';

const { width } = Dimensions.get('window');
const CARD_W = (width - 52) / 2;

const BREEDS = ['Golden Retriever', 'Labrador', 'French Bulldog', 'German Shepherd', 'Shih Tzu', 'Maine Coon', 'Persian Cat', 'Ragdoll'];
const CITIES  = ['Pune', 'Mumbai', 'Delhi', 'Bengaluru', 'Hyderabad', 'Chennai'];

export default function SearchScreen({ navigate }) {
  const [query,     setQuery]     = useState('');
  const [typeFilter,setTypeFilter]= useState('all');
  const [sortBy,    setSortBy]    = useState('dist');
  const [searched,  setSearched]  = useState(false);

  const results = LISTINGS.filter(l => {
    if (typeFilter === 'dogs' && l.type !== 'dog') return false;
    if (typeFilter === 'cats' && l.type !== 'cat') return false;
    if (query && !l.breed.toLowerCase().includes(query.toLowerCase()) &&
                 !l.name.toLowerCase().includes(query.toLowerCase()) &&
                 !l.city.toLowerCase().includes(query.toLowerCase())) return false;
    return true;
  }).sort((a, b) => {
    if (sortBy === 'price_asc')  return a.price - b.price;
    if (sortBy === 'price_desc') return b.price - a.price;
    if (sortBy === 'rating')     return b.rating - a.rating;
    return parseFloat(a.dist) - parseFloat(b.dist);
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
              onPress={() => setTypeFilter(f.key)}
            >
              <Text style={[s.filterTxt, typeFilter === f.key && s.filterTxtActive]}>{f.label}</Text>
            </TouchableOpacity>
          ))}

          <View style={s.filterDivider} />

          {[
            { key: 'dist',       label: '📍 Nearest' },
            { key: 'price_asc',  label: '₹ Low→High' },
            { key: 'price_desc', label: '₹ High→Low' },
            { key: 'rating',     label: '⭐ Rating'   },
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

        {/* Popular breeds (when not searching) */}
        {!searched && (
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
              {CITIES.map(c => (
                <TouchableOpacity key={c} style={s.cityPill} onPress={() => { setQuery(c); setSearched(true); }}>
                  <Text style={s.cityTxt}>📍 {c}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}

        {/* Results */}
        {searched && (
          <View style={s.section}>
            <Text style={s.resultCount}>{results.length} results {query ? `for "${query}"` : ''}</Text>
            <View style={s.grid}>
              {results.map(item => (
                <TouchableOpacity
                  key={item.id}
                  style={s.card}
                  onPress={() => navigate('listingDetail', { listing: item })}
                  activeOpacity={0.85}
                >
                  <View style={s.cardImg}>
                    <Text style={s.cardEmoji}>{item.emoji}</Text>
                    {item.verified && (
                      <View style={s.verBadge}><Text style={s.verTxt}>✓</Text></View>
                    )}
                  </View>
                  <View style={s.cardInfo}>
                    <Text style={s.cardBreed}>{item.breed}</Text>
                    <Text style={s.cardName}>{item.name}</Text>
                    <View style={s.cardFoot}>
                      <Text style={s.cardPrice}>₹{item.price.toLocaleString()}</Text>
                      <Text style={s.cardDist}>{item.dist}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              ))}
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
